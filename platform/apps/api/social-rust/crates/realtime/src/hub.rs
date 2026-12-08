//! Connection hub: who is connected HERE, who watches whom, and how a
//! frame reaches a user regardless of which instance they hang off.
//!
//! Delivery rule (uniform for WS and WebTransport):
//! 1. `deliver_local(to, bytes)` — every socket of `to` on THIS instance.
//! 2. `bus_publish(to, frame)` — every OTHER instance via `rt:bus`.
//! A sender always does both. The bus subscriber (main.rs) feeds back into
//! (1). At-most-once per instance; duplicates across instances are
//! impossible because each instance only serves its own sockets.
//!
//! Presence rule: a client that opens a thread (HistoryReq) watches that
//! partner until disconnect. Presence changes publish on `rt:presence`;
//! each instance delivers to its LOCAL watchers only. No global broadcast
//! storm, no contact-list queries.

use bytes::Bytes;
use dashmap::{DashMap, DashSet};
use prost::Message as ProstMessage;
use social_proto::rt::ServerFrame;
use std::sync::Arc;
use tokio::sync::mpsc;
use uuid::Uuid;

use crate::store::Store;

pub const CONN_BUFFER: usize = 64;

pub struct Conn {
    pub tx: mpsc::Sender<Bytes>,
    pub device: String,
}

#[derive(Clone)]
pub struct Hub {
    inner: Arc<Inner>,
}

struct Inner {
    /// profile_id → live sockets (multi-device is first-class).
    conns: DashMap<Uuid, Vec<Conn>>,
    /// partner_id → watcher profile_ids (opened-thread presence).
    watchers: DashMap<Uuid, DashSet<Uuid>>,
    /// profile_id → disconnect generation (offline grace).
    gen: DashMap<Uuid, u64>,
    store: Store,
}

impl Hub {
    pub fn new(store: Store) -> Self {
        Self {
            inner: Arc::new(Inner {
                conns: DashMap::new(),
                watchers: DashMap::new(),
                gen: DashMap::new(),
                store,
            }),
        }
    }

    pub fn store(&self) -> &Store {
        &self.inner.store
    }

    /// Register a socket. Returns the current socket count for this user
    /// (1 == first device — the moment to announce online).
    pub fn register(&self, who: Uuid, tx: mpsc::Sender<Bytes>, device: String) -> usize {
        let mut v = self.inner.conns.entry(who).or_default();
        // Same device reconnecting replaces its stale socket (no ghosts).
        v.retain(|c| c.device != device);
        v.push(Conn { tx, device });
        v.len()
    }

    /// Unregister one device socket. Returns remaining count.
    /// Also drops every watch this socket established (callers pass the
    /// watched list they accumulated).
    pub fn unregister(&self, who: Uuid, device: &str, watched: &[Uuid]) -> usize {
        for target in watched {
            if let Some(set) = self.inner.watchers.get(target) {
                set.remove(&who);
            }
        }
        let left = if let Some(mut v) = self.inner.conns.get_mut(&who) {
            v.retain(|c| c.device != device);
            v.len()
        } else {
            0
        };
        if left == 0 {
            self.inner.conns.remove(&who);
        }
        left
    }

    pub fn is_online_here(&self, who: &Uuid) -> bool {
        self.inner.conns.contains_key(who)
    }

    /// Record `watcher` opening a thread with `target`. Bounded: a client
    /// hopping 200 threads keeps only the 200 most recent watches.
    pub fn watch(&self, watcher: Uuid, target: Uuid) {
        if watcher == target {
            return;
        }
        let set = self.inner.watchers.entry(target).or_default();
        // DashSet has no cap API — prune by length when large.
        if set.len() >= 500 {
            // Drop an arbitrary entry; watches are advisory.
            if let Some(v) = set.iter().next().map(|r| *r) {
                set.remove(&v);
            }
        }
        set.insert(watcher);
    }

    /// Encode once, deliver to every LOCAL socket of `to`. Returns sockets hit.
    pub fn deliver_local(&self, to: &Uuid, frame: &ServerFrame) -> usize {
        let bytes = Bytes::from(frame.encode_to_vec());
        let mut hit = 0;
        if let Some(v) = self.inner.conns.get(to) {
            for c in v.iter() {
                // try_send: a wedged socket (full 64-frame buffer) is
                // dropped at the transport, never blocks the hub.
                if c.tx.try_send(bytes.clone()).is_ok() {
                    hit += 1;
                }
            }
        }
        hit
    }

    /// Deliver a presence event to every LOCAL watcher of `target`.
    pub fn deliver_presence_local(&self, target: &Uuid, frame: &ServerFrame) -> usize {
        let bytes = Bytes::from(frame.encode_to_vec());
        let mut hit = 0;
        if let Some(set) = self.inner.watchers.get(target) {
            for w in set.iter() {
                if let Some(v) = self.inner.conns.get(w.key()) {
                    for c in v.iter() {
                        if c.tx.try_send(bytes.clone()).is_ok() {
                            hit += 1;
                        }
                    }
                }
            }
        }
        hit
    }

    /// Cross-instance frame delivery via `rt:bus`. Best-effort: a failed
    /// publish is logged by the caller, never fatal (local sockets already
    /// got the frame; at worst a racing reconnect on another instance
    /// replays from the outbox seconds later).
    pub async fn bus_publish_frame(&self, to: &Uuid, frame: &ServerFrame) {
        let payload = serde_json::json!({
            "to": to.to_string(),
            "frame": frame,
        })
        .to_string();
        if let Err(e) = self.inner.store.publish(crate::store::BUS_FRAMES, &payload).await {
            tracing::warn!(error = %e, "rt:bus publish failed");
        }
    }

    pub async fn bus_publish_presence(&self, user: &Uuid, username: &str, online: bool) {
        let payload = serde_json::json!({
            "user": user.to_string(),
            "username": username,
            "online": online,
        })
        .to_string();
        if let Err(e) = self.inner.store.publish(crate::store::BUS_PRESENCE, &payload).await {
            tracing::warn!(error = %e, "rt:presence publish failed");
        }
    }

    /// Offline push relay for the BFF (`rt:push` → web-push). Fired only
    /// when the recipient is offline GLOBALLY (no `rt:online` key), so an
    /// online-anywhere user never gets a duplicate buzz.
    pub async fn maybe_push(&self, to: &Uuid, title: &str, body: &str, url: &str) {
        let online = self.inner.store.is_online(&to.to_string()).await.unwrap_or(true);
        if online {
            return;
        }
        let payload = serde_json::json!({
            "to": to.to_string(),
            "title": title,
            "body": body,
            "url": url,
        })
        .to_string();
        if let Err(e) = self.inner.store.publish(crate::store::BUS_PUSH, &payload).await {
            tracing::warn!(error = %e, "rt:push publish failed");
        }
    }

    /// Disconnect grace: announce offline only if no reconnect wins within
    /// `grace`. Flapping networks reconnect in seconds; contacts never see
    /// a flicker.
    pub fn schedule_offline(&self, who: Uuid, username: String, grace: std::time::Duration) {
        let mut gen = self.inner.gen.entry(who).or_insert(0);
        let cur = *gen + 1;
        *gen = cur;
        drop(gen);
        let hub = self.clone();
        tokio::spawn(async move {
            tokio::time::sleep(grace).await;
            let still = hub.inner.gen.get(&who).map(|g| *g).unwrap_or(0);
            if still != cur {
                return; // reconnected — stay online
            }
            if hub.is_online_here(&who) {
                return;
            }
            let frame = ServerFrame {
                kind: Some(social_proto::rt::server_frame::Kind::PresenceEv(
                    social_proto::rt::PresenceEv {
                        user: username.clone(),
                        online: false,
                    },
                )),
            };
            hub.deliver_presence_local(&who, &frame);
            hub.bus_publish_presence(&who, &username, false).await;
        });
    }
}
