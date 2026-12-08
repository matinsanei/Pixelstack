//! Transport-agnostic realtime session. WS and WebTransport are thin
//! adapters over this state machine — identical auth, resume, validation,
//! rate limits and fan-out on every transport.
//!
//! Client dedup rule (protocol-level, REQUIRED): inbound `Msg` frames may
//! repeat across reconnect replay, multi-device echo and bus redelivery.
//! Clients MUST dedupe by `Msg.id`. Server ids are stable forever.

use async_trait::async_trait;
use bytes::Bytes;
use prost::Message as ProstMessage;
use social_db::{Db, MessageRow};
use social_proto::rt::{
    client_frame, server_frame, ClientFrame, Connected, HistoryReq, HistoryRes, LinkMode, MarkRead,
    Msg, Pong, PresenceEv, ReactionEv, ReadEv, RtError, SendAck, SendMsg, ServerFrame, SignalEv,
    SpeakingEv, TypingEv, VoiceEv, VoiceMember,
};
use std::time::Duration;
use tokio::sync::mpsc;
use tokio::time::timeout;
use uuid::Uuid;

use crate::hub::{Hub, CONN_BUFFER};
use crate::limits::Bucket;
use crate::store::Store;
use crate::ticket::{valid_client_id, valid_device_id, verify};
use crate::voice;

const FIRST_FRAME_TIMEOUT: Duration = Duration::from_secs(10);
const IDLE_TIMEOUT: Duration = Duration::from_secs(90);
const MAX_FRAME_BYTES: usize = 64 * 1024;
const OFFLINE_GRACE: Duration = Duration::from_secs(45);
const MAX_MISSED: usize = 100;
/// Weak-link contract (Connect.link == LITE): tiny replay + tiny pages.
const MAX_MISSED_LITE: usize = 20;
const HISTORY_LIMIT_LITE: i64 = 10;
const MAX_SIGNAL_BYTES: usize = 8 * 1024;

#[derive(Debug)]
pub enum Inbound {
    Binary(Vec<u8>),
    Text(String),
}

/// Transport adapter. `send` carries an already-encoded ServerFrame;
/// `prefer_unreliable` lets datagram-capable transports (WebTransport)
/// skip retransmit delay for presence-class frames. Others ignore it.
#[async_trait]
pub trait Transport: Send {
    async fn recv(&mut self) -> Option<Inbound>;
    async fn send(&mut self, bytes: Bytes, prefer_unreliable: bool) -> Result<(), String>;
}

pub struct Ctx {
    pub hub: Hub,
    pub db: Db,
    pub secret: Vec<u8>,
}

impl Ctx {
    pub fn store(&self) -> &Store {
        self.hub.store()
    }
}

fn err(code: i32, message: &str, retryable: bool, req_id: &str) -> ServerFrame {
    ServerFrame {
        kind: Some(server_frame::Kind::Error(RtError {
            code,
            message: message.to_string(),
            retryable,
            req_id: req_id.to_string(),
        })),
    }
}

fn msg_frame(row: &MessageRow) -> Msg {
    Msg {
        id: row.id.clone(),
        from: row.sender_username.clone(),
        to: row.recipient_username.clone(),
        body: row.body.clone(),
        url: row.url.clone().unwrap_or_default(),
        thumb_url: row.thumb_url.clone().unwrap_or_default(),
        spoiler: row.spoiler,
        edited: row.edited,
        created_at_ms: row.created_at.timestamp_millis(),
        client_id: row.client_id.clone().unwrap_or_default(),
        duration_ms: row.duration_ms,
        // Fresh sends carry zero reactions; live state arrives via
        // ReactionEv, persisted state via the next thread poll/open.
        reactions: Vec::new(),
        room: String::new(),
    }
}

fn decode_client(data: &[u8], is_text: bool) -> Option<ClientFrame> {
    if is_text {
        serde_json::from_slice::<ClientFrame>(data).ok()
    } else {
        ClientFrame::decode(data).ok()
    }
}

/// Run one connection to completion. Returns when the transport closes.
pub async fn run<T: Transport>(transport: &mut T, ctx: &Ctx) {
    let mut send_bucket = Bucket::per_min(15);
    let mut typing_bucket = Bucket::per_min(30);
    let mut history_bucket = Bucket::per_min(30);
    let mut voice_bucket = Bucket::per_min(60);
    let mut react_bucket = Bucket::per_min(60);

    // ── 1. first frame must be Connect ──
    let first = match timeout(FIRST_FRAME_TIMEOUT, transport.recv()).await {
        Ok(Some(Inbound::Binary(b))) if b.len() <= MAX_FRAME_BYTES => decode_client(&b, false),
        Ok(Some(Inbound::Text(s))) if s.len() <= MAX_FRAME_BYTES => decode_client(s.as_bytes(), true),
        _ => None,
    };
    let connect = match first.and_then(|f| f.kind) {
        Some(client_frame::Kind::Connect(c)) => c,
        _ => return, // silent close: no auth material, nothing to report to
    };
    if !valid_device_id(&connect.device_id) {
        return;
    }
    let claims = match verify(&ctx.secret, &connect.ticket) {
        Ok(c) => c,
        Err(_) => {
            let _ = transport
                .send(encode(&err(401, "bad or expired ticket", false, "")), false)
                .await;
            return;
        }
    };
    // Ticket is trusted for identity, but the profile must still exist.
    // (Deleted/banned between mint and connect → fail closed.)
    let me = match ctx.db.profile_id_by_username_opt(&claims.username).await {
        Ok(Some(id)) if id == claims.profile_id => id,
        _ => {
            let _ = transport
                .send(encode(&err(401, "unknown profile", false, "")), false)
                .await;
            return;
        }
    };
    let me_s = me.to_string();
    let username = claims.username.clone();
    let lite = matches!(
        LinkMode::try_from(connect.link).unwrap_or(LinkMode::LinkUnknown),
        LinkMode::LinkLite
    );
    let missed_cap = if lite { MAX_MISSED_LITE } else { MAX_MISSED };

    // ── 2. resume: outbox first, Postgres fallback ──
    let (missed, resumed) = replay(&ctx.db, ctx.store(), &me_s, &connect.after_id, missed_cap).await;
    let unread_total = ctx.db.unread_total(me).await.unwrap_or(0);
    let connected = ServerFrame {
        kind: Some(server_frame::Kind::Connected(Connected {
            server_time_ms: chrono::Utc::now().timestamp_millis(),
            missed,
            resumed,
            unread_total,
        })),
    };
    if transport.send(encode(&connected), false).await.is_err() {
        return;
    }

    // ── 3. register + presence ──
    let (tx, mut rx) = mpsc::channel::<Bytes>(CONN_BUFFER);
    let device = connect.device_id.clone();
    let first_device = ctx.hub.register(me, tx, device.clone()) == 1;
    let _ = ctx.store().set_online(&me_s).await;
    let _ = ctx.db.touch_last_seen(me).await;
    if first_device {
        let frame = ServerFrame {
            kind: Some(server_frame::Kind::PresenceEv(PresenceEv {
                user: username.clone(),
                online: true,
            })),
        };
        ctx.hub.deliver_presence_local(&me, &frame);
        ctx.hub.bus_publish_presence(&me, &username, true).await;
    }

    let mut watched: Vec<Uuid> = Vec::new();
    let mut voice_rooms: Vec<String> = Vec::new();

    // ── 4. frame loop ──
    loop {
        let inbound = tokio::select! {
            biased;
            out = rx.recv() => {
                match out {
                    Some(bytes) => {
                        // Hub fan-out. Unreliable-ok: live delivery already
                        // happened via replay/outbox on loss.
                        if transport.send(bytes, true).await.is_err() { break; }
                        continue;
                    }
                    None => break,
                }
            }
            msg = timeout(IDLE_TIMEOUT, transport.recv()) => {
                match msg {
                    Ok(Some(m)) => m,
                    _ => break, // idle timeout or transport close
                }
            }
        };
        let (data, is_text) = match inbound {
            Inbound::Binary(b) => {
                if b.len() > MAX_FRAME_BYTES {
                    let _ = transport
                        .send(encode(&err(400, "frame too large", false, "")), false)
                        .await;
                    continue;
                }
                (b, false)
            }
            Inbound::Text(s) => {
                if s.len() > MAX_FRAME_BYTES {
                    let _ = transport
                        .send(encode(&err(400, "frame too large", false, "")), false)
                        .await;
                    continue;
                }
                (s.into_bytes(), true)
            }
        };
        let frame = match decode_client(&data, is_text) {
            Some(f) => f,
            None => {
                let _ = transport
                    .send(encode(&err(400, "undecodable frame", false, "")), false)
                    .await;
                continue;
            }
        };
        let kind = match frame.kind {
            Some(k) => k,
            None => continue,
        };
        // A second Connect mid-stream is a client bug, not a re-auth.
        if matches!(kind, client_frame::Kind::Connect(_)) {
            continue;
        }
        handle(
            ctx,
            transport,
            &mut send_bucket,
            &mut typing_bucket,
            &mut history_bucket,
            &mut voice_bucket,
            &mut react_bucket,
            me,
            &me_s,
            &username,
            &mut watched,
            &mut voice_rooms,
            lite,
            kind,
        )
        .await;
    }

    // ── 5. disconnect: presence grace + voice part ──
    let left = ctx.hub.unregister(me, &device, &watched);
    if left == 0 {
        let _ = ctx.db.touch_last_seen(me).await;
        ctx.hub.schedule_offline(me, username, OFFLINE_GRACE);
    }
    // Part every voice room (last device out; other devices keep theirs).
    // Best-effort: a missed part self-heals via the 6h room TTL + empty delete.
    if left == 0 {
        let redis = ctx.store().redis();
        for room in voice_rooms {
            match voice::leave(&redis, &room, &me).await {
                Ok(members) => broadcast_voice(ctx, &room, members).await,
                Err(e) => tracing::debug!(%room, error = %e, "voice part on drop failed"),
            }
        }
    }
}

#[allow(clippy::too_many_arguments)]
async fn handle<T: Transport>(
    ctx: &Ctx,
    transport: &mut T,
    send_bucket: &mut Bucket,
    typing_bucket: &mut Bucket,
    history_bucket: &mut Bucket,
    voice_bucket: &mut Bucket,
    react_bucket: &mut Bucket,
    me: Uuid,
    me_s: &str,
    username: &str,
    watched: &mut Vec<Uuid>,
    voice_rooms: &mut Vec<String>,
    lite: bool,
    kind: client_frame::Kind,
) {
    match kind {
        client_frame::Kind::Connect(_) => {}
        client_frame::Kind::Heartbeat(_) => {
            let _ = ctx.store().set_online(me_s).await;
            let _ = ctx.db.touch_last_seen(me).await;
            let pong = ServerFrame {
                kind: Some(server_frame::Kind::Pong(Pong {
                    server_time_ms: chrono::Utc::now().timestamp_millis(),
                })),
            };
            let _ = transport.send(encode(&pong), true).await;
        }
        client_frame::Kind::Send(m) => {
            if !m.room.trim().is_empty() {
                room_send(ctx, transport, send_bucket, me, username, m).await;
            } else {
                send_msg(ctx, transport, send_bucket, me, username, m).await;
            }
        }
        client_frame::Kind::Typing(t) => {
            if !typing_bucket.take() {
                let _ = transport
                    .send(encode(&err(429, "too many typing pings", true, "")), true)
                    .await;
                return;
            }
            if !t.room.trim().is_empty() {
                room_typing(ctx, transport, me, username, t).await;
                return;
            }
            let target = match resolve_partner(ctx, transport, me, username, &t.to, "").await {
                Some(id) => id,
                None => return,
            };
            if ctx.store().set_typing(me_s, &target.to_string()).await.is_err() {
                let _ = transport
                    .send(encode(&err(503, "presence unavailable", true, "")), true)
                    .await;
                return;
            }
            let ev = ServerFrame {
                kind: Some(server_frame::Kind::TypingEv(TypingEv {
                    from: username.to_string(),
                    room: String::new(),
                    action: t.action,
                })),
            };
            ctx.hub.deliver_local(&target, &ev);
            ctx.hub.bus_publish_frame(&target, &ev).await;
        }
        client_frame::Kind::MarkRead(m) => {
            mark_read(ctx, transport, me, me_s, username, m).await;
        }
        client_frame::Kind::History(h) => {
            history(ctx, transport, history_bucket, me, me_s, username, watched, lite, h).await;
        }
        client_frame::Kind::VoiceJoin(v) => {
            voice_op(ctx, transport, voice_bucket, me, username, voice_rooms, &v.room, VoiceOp::Join)
                .await;
        }
        client_frame::Kind::VoiceLeave(v) => {
            voice_op(ctx, transport, voice_bucket, me, username, voice_rooms, &v.room, VoiceOp::Leave)
                .await;
        }
        client_frame::Kind::VoiceState(v) => {
            voice_op(
                ctx,
                transport,
                voice_bucket,
                me,
                username,
                voice_rooms,
                &v.room,
                VoiceOp::State {
                    muted: v.muted,
                    deaf: v.deaf,
                    video: v.video,
                    screenshare: v.screenshare,
                },
            )
            .await;
        }
        client_frame::Kind::Speaking(v) => {
            speaking(ctx, transport, voice_bucket, me, username, &v.room, v.speaking).await;
        }
        client_frame::Kind::Signal(v) => {
            signal(ctx, transport, voice_bucket, me, username, v).await;
        }
        client_frame::Kind::RaiseHand(v) => {
            voice_op(ctx, transport, voice_bucket, me, username, voice_rooms, &v.room, VoiceOp::Hand {
                raised: v.raised,
            })
            .await;
        }
        client_frame::Kind::SetRole(v) => {
            set_role(ctx, transport, voice_bucket, me, username, v).await;
        }
        client_frame::Kind::React(v) => {
            if !v.room.trim().is_empty() {
                room_react(ctx, transport, react_bucket, me, username, v).await;
            } else {
                react(ctx, transport, react_bucket, me, username, v).await;
            }
        }
    }
}

/// Resolve + validate a partner username. Sends the error frame itself;
/// `None` means "already answered".
async fn resolve_partner<T: Transport>(
    ctx: &Ctx,
    transport: &mut T,
    me: Uuid,
    username: &str,
    to: &str,
    req_id: &str,
) -> Option<Uuid> {
    if to.is_empty() || to.len() > 64 {
        let _ = transport
            .send(encode(&err(400, "bad target", false, req_id)), false)
            .await;
        return None;
    }
    if to == username {
        let _ = transport
            .send(encode(&err(400, "invalid target", false, req_id)), false)
            .await;
        return None;
    }
    match ctx.db.dm_profile_id(to).await {
        Ok(id) => {
            if id == me {
                let _ = transport
                    .send(encode(&err(400, "invalid target", false, req_id)), false)
                    .await;
                None
            } else {
                Some(id)
            }
        }
        Err(_) => {
            let _ = transport
                .send(encode(&err(404, "no such user", false, req_id)), false)
                .await;
            None
        }
    }
}

async fn send_msg<T: Transport>(
    ctx: &Ctx,
    transport: &mut T,
    bucket: &mut Bucket,
    me: Uuid,
    username: &str,
    m: SendMsg,
) {
    if !bucket.take() {
        let _ = transport
            .send(encode(&err(429, "sending too fast", true, &m.req_id)), false)
            .await;
        return;
    }
    let body = m.body.trim();
    let chars = body.chars().count();
    if chars == 0 || chars > 2000 {
        let _ = transport
            .send(encode(&err(400, "body 1-2000 chars required", false, &m.req_id)), false)
            .await;
        return;
    }
    if !m.client_id.is_empty() && !valid_client_id(&m.client_id) {
        let _ = transport
            .send(encode(&err(400, "bad client_id", false, &m.req_id)), false)
            .await;
        return;
    }
    let target = match resolve_partner(ctx, transport, me, username, &m.to, &m.req_id).await {
        Some(id) => id,
        None => return,
    };
    let client_id = if m.client_id.is_empty() {
        None
    } else {
        Some(m.client_id.as_str())
    };
    let (row, deduped) = match ctx
        .db
        .send_message(me, target, body, client_id, m.duration_ms)
        .await
    {
        Ok(r) => r,
        Err(e) => {
            tracing::warn!(error = %e, "send_message failed");
            let _ = transport
                .send(encode(&err(503, "temporarily unavailable", true, &m.req_id)), false)
                .await;
            return;
        }
    };

    let msg = msg_frame(&row);
    let msg_json = serde_json::to_string(&msg).unwrap_or_default();
    let target_s = target.to_string();
    let me_s = me.to_string();

    // Outbox both sides (sender's other devices catch up via replay).
    // Best-effort: persistence already succeeded; delivery retries via replay.
    let _ = ctx.store().outbox_push(&target_s, &msg_json).await;
    let _ = ctx.store().outbox_push(&me_s, &msg_json).await;

    let frame = ServerFrame {
        kind: Some(server_frame::Kind::Msg(msg)),
    };
    // Live fan-out: recipient everywhere, sender's other devices too
    // (originating conn dedups by id; see protocol rule).
    ctx.hub.deliver_local(&target, &frame);
    ctx.hub.bus_publish_frame(&target, &frame).await;
    ctx.hub.deliver_local(&me, &frame);
    ctx.hub.bus_publish_frame(&me, &frame).await;

    let ack = ServerFrame {
        kind: Some(server_frame::Kind::SendAck(SendAck {
            req_id: m.req_id.clone(),
            client_id: m.client_id.clone(),
            msg: match &frame.kind {
                Some(server_frame::Kind::Msg(x)) => Some(x.clone()),
                _ => None,
            },
            deduped,
        })),
    };
    let _ = transport.send(encode(&ack), false).await;

    // Shared caches drop on both writers' paths (Rust AND BFF REST).
    let _ = ctx.store().thread_invalidate_both(&me_s, &target_s).await;

    // Offline buzz only when the recipient is offline GLOBALLY.
    let preview: String = body.chars().take(140).collect();
    ctx.hub
        .maybe_push(
            &target,
            &format!("New message from {username}"),
            &preview,
            &format!("/messages/{username}"),
        )
        .await;
}

// ── Room threads (group chat / channel broadcast) ──────────────────────

/// Room room-send. Authorization: membership (channel post: owner/admin).
/// One Msg frame fans to EVERY member: live sockets + bus + outbox, then
/// the room's shared thread cache is dropped.
async fn room_send<T: Transport>(
    ctx: &Ctx,
    transport: &mut T,
    bucket: &mut Bucket,
    me: Uuid,
    username: &str,
    m: SendMsg,
) {
    if !bucket.take() {
        let _ = transport
            .send(encode(&err(429, "sending too fast", true, &m.req_id)), false)
            .await;
        return;
    }
    let room = m.room.trim().to_string();
    let body = m.body.trim();
    let chars = body.chars().count();
    if chars == 0 || chars > 2000 {
        let _ = transport
            .send(encode(&err(400, "body 1-2000 chars required", false, &m.req_id)), false)
            .await;
        return;
    }
    if !m.client_id.is_empty() && !valid_client_id(&m.client_id) {
        let _ = transport
            .send(encode(&err(400, "bad client_id", false, &m.req_id)), false)
            .await;
        return;
    }
    let info = match ctx.db.room_resolve(&room, me, true).await {
        Ok(i) if !i.members.is_empty() => i,
        Ok(_) => {
            let _ = transport
                .send(encode(&err(404, "no such room", false, &m.req_id)), false)
                .await;
            return;
        }
        Err(social_db::DbError::InvalidId(_)) => {
            // Membership denial (group) / broadcast gate (channel).
            let _ = transport
                .send(encode(&err(403, "not allowed to post here", false, &m.req_id)), false)
                .await;
            return;
        }
        Err(social_db::DbError::NotFound(_)) => {
            let _ = transport
                .send(encode(&err(404, "no such room", false, &m.req_id)), false)
                .await;
            return;
        }
        Err(e) => {
            tracing::warn!(error = %e, "room_resolve failed");
            let _ = transport
                .send(encode(&err(503, "temporarily unavailable", true, &m.req_id)), false)
                .await;
            return;
        }
    };
    let client_id = if m.client_id.is_empty() {
        None
    } else {
        Some(m.client_id.as_str())
    };
    let (row, deduped) = match ctx.db.send_room_message(me, &room, body, client_id, m.duration_ms).await
    {
        Ok(r) => r,
        Err(e) => {
            tracing::warn!(error = %e, "send_room_message failed");
            let _ = transport
                .send(encode(&err(503, "temporarily unavailable", true, &m.req_id)), false)
                .await;
            return;
        }
    };
    let msg = room_msg_frame(&row);
    let msg_json = serde_json::to_string(&msg).unwrap_or_default();

    // Outbox EVERY member (resume catch-up across sockets) + own devices.
    // Best-effort always — delivery retries via replay, never fails a send.
    for member in &info.members {
        if *member == me {
            continue;
        }
        let _ = ctx.store().outbox_push(&member.to_string(), &msg_json).await;
    }
    let _ = ctx.store().outbox_push(&me.to_string(), &msg_json).await;

    let frame = ServerFrame {
        kind: Some(server_frame::Kind::Msg(msg)),
    };
    // Live fan-out: every member everywhere (own lines dedupe in the client
    // via id/client_id — the origin socket gets its own echo too).
    for member in &info.members {
        ctx.hub.deliver_local(member, &frame);
        ctx.hub.bus_publish_frame(member, &frame).await;
    }

    let ack = ServerFrame {
        kind: Some(server_frame::Kind::SendAck(SendAck {
            req_id: m.req_id.clone(),
            client_id: m.client_id.clone(),
            msg: match &frame.kind {
                Some(server_frame::Kind::Msg(x)) => Some(x.clone()),
                _ => None,
            },
            deduped,
        })),
    };
    let _ = transport.send(encode(&ack), false).await;

    // Shared caches drop (Rust AND BFF REST slot shapes).
    let _ = ctx.store().thread_invalidate_room(&room).await;

    // Offline buzz per member, gated on global presence by the hub.
    let preview: String = body.chars().take(140).collect();
    for member in &info.members {
        if *member == me {
            continue;
        }
        ctx.hub
            .maybe_push(member, username, &preview, &format!("/messages/{room}"))
            .await;
    }
}

/// Room-message → wire Msg (to stays "" — the room is the thread).
fn room_msg_frame(row: &social_db::RoomMessageRow) -> Msg {
    Msg {
        id: row.id.clone(),
        from: row.sender_username.clone(),
        to: String::new(),
        body: row.body.clone(),
        url: row.url.clone().unwrap_or_default(),
        thumb_url: row.thumb_url.clone().unwrap_or_default(),
        spoiler: row.spoiler,
        edited: row.edited,
        created_at_ms: row.created_at.timestamp_millis(),
        client_id: row.client_id.clone().unwrap_or_default(),
        duration_ms: row.duration_ms,
        reactions: Vec::new(),
        room: row.room.clone(),
    }
}

/// Room typing: no Redis SETEX state (BFF room polls don't check typing);
/// the TypingEv fan to members carries the room id so clients know the
/// thread without a pair lookup.
async fn room_typing<T: Transport>(
    ctx: &Ctx,
    transport: &mut T,
    me: Uuid,
    username: &str,
    t: social_proto::rt::Typing,
) {
    let room = t.room.trim().to_string();
    match ctx.db.room_resolve(&room, me, false).await {
        Ok(info) if !info.members.is_empty() => {
            let ev = ServerFrame {
                kind: Some(server_frame::Kind::TypingEv(TypingEv {
                    from: username.to_string(),
                    room: room.clone(),
                    action: t.action,
                })),
            };
            for member in &info.members {
                if *member == me {
                    continue;
                }
                ctx.hub.deliver_local(member, &ev);
                ctx.hub.bus_publish_frame(member, &ev).await;
            }
        }
        Ok(_) => {
            let _ = transport
                .send(encode(&err(404, "no such room", false, "")), true)
                .await;
        }
        Err(social_db::DbError::InvalidId(_)) | Err(social_db::DbError::NotFound(_)) => {
            let _ = transport
                .send(encode(&err(403, "not allowed here", false, "")), true)
                .await;
        }
        Err(e) => {
            tracing::warn!(error = %e, "room typing resolve failed");
            let _ = transport
                .send(encode(&err(503, "temporarily unavailable", true, "")), true)
                .await;
        }
    }
}

/// Room reaction: scope-checked toggle + ReactionEv fan with PER-MEMBER
/// `chosen` summaries (bounded: above ROOM_FAN_SUMMARY members the fresh
/// thread refetch is the source of truth instead).
async fn room_react<T: Transport>(
    ctx: &Ctx,
    transport: &mut T,
    bucket: &mut Bucket,
    me: Uuid,
    username: &str,
    v: social_proto::rt::React,
) {
    const ROOM_FAN_SUMMARY: usize = 24;
    if !bucket.take() {
        let _ = transport
            .send(encode(&err(429, "too many reactions", true, &v.req_id)), false)
            .await;
        return;
    }
    if !social_db::valid_reaction_emoji(&v.emoji) {
        let _ = transport
            .send(encode(&err(400, "bad emoji", false, &v.req_id)), false)
            .await;
        return;
    }
    let msg_id = match Uuid::parse_str(&v.message_id) {
        Ok(id) => id,
        Err(_) => {
            let _ = transport
                .send(encode(&err(400, "bad message id", false, &v.req_id)), false)
                .await;
            return;
        }
    };
    let room = v.room.trim().to_string();
    let info = match ctx.db.room_resolve(&room, me, false).await {
        Ok(i) if !i.members.is_empty() => i,
        Ok(_) => {
            let _ = transport
                .send(encode(&err(404, "no such room", false, &v.req_id)), false)
                .await;
            return;
        }
        Err(social_db::DbError::InvalidId(_)) | Err(social_db::DbError::NotFound(_)) => {
            let _ = transport
                .send(encode(&err(403, "not allowed here", false, &v.req_id)), false)
                .await;
            return;
        }
        Err(e) => {
            tracing::warn!(error = %e, "room react resolve failed");
            let _ = transport
                .send(encode(&err(503, "temporarily unavailable", true, &v.req_id)), false)
                .await;
            return;
        }
    };
    match ctx.db.room_react_toggle(me, &room, msg_id, v.emoji.trim()).await {
        Ok((_summary_me, _reacted)) => {
            if info.members.len() <= ROOM_FAN_SUMMARY {
                // `chosen` is viewer-relative: one indexed point-aggregate
                // per member (cheap at chat scale; tiny rows).
                for member in &info.members {
                    let summary = ctx
                        .db
                        .room_reaction_summary(msg_id, *member)
                        .await
                        .unwrap_or_default();
                    let ev = ServerFrame {
                        kind: Some(server_frame::Kind::ReactionEv(ReactionEv {
                            message_id: msg_id.to_string(),
                            from: username.to_string(),
                            reactions: to_proto_reactions(&summary),
                            room: room.clone(),
                        })),
                    };
                    ctx.hub.deliver_local(member, &ev);
                    ctx.hub.bus_publish_frame(member, &ev).await;
                }
            } else {
                let ev = ServerFrame {
                    kind: Some(server_frame::Kind::ReactionEv(ReactionEv {
                        message_id: msg_id.to_string(),
                        from: username.to_string(),
                        reactions: Vec::new(),
                        room: room.clone(),
                    })),
                };
                for member in &info.members {
                    ctx.hub.deliver_local(member, &ev);
                    ctx.hub.bus_publish_frame(member, &ev).await;
                }
            }
        }
        Err(social_db::DbError::NotFound(_)) => {
            let _ = transport
                .send(encode(&err(404, "no such message", false, &v.req_id)), false)
                .await;
        }
        Err(e) => {
            tracing::warn!(error = %e, "room react failed");
            let _ = transport
                .send(encode(&err(503, "temporarily unavailable", true, &v.req_id)), false)
                .await;
        }
    }
}

async fn mark_read<T: Transport>(
    ctx: &Ctx,
    transport: &mut T,
    me: Uuid,
    me_s: &str,
    username: &str,
    m: MarkRead,
) {
    let partner = match resolve_partner(ctx, transport, me, username, &m.with_user, "").await {
        Some(id) => id,
        None => return,
    };
    match ctx.db.mark_thread_read(partner, me).await {
        Ok(Some(up_to)) => {
            let ev = ServerFrame {
                kind: Some(server_frame::Kind::ReadEv(ReadEv {
                    by: username.to_string(),
                    up_to_id: up_to.to_string(),
                })),
            };
            ctx.hub.deliver_local(&partner, &ev);
            ctx.hub.bus_publish_frame(&partner, &ev).await;
            let _ = ctx
                .store()
                .thread_invalidate_both(me_s, &partner.to_string())
                .await;
        }
        Ok(None) => {}
        Err(e) => {
            tracing::warn!(error = %e, "mark_thread_read failed");
        }
    }
}

async fn history<T: Transport>(
    ctx: &Ctx,
    transport: &mut T,
    bucket: &mut Bucket,
    me: Uuid,
    me_s: &str,
    username: &str,
    watched: &mut Vec<Uuid>,
    lite: bool,
    h: HistoryReq,
) {
    if !bucket.take() {
        let _ = transport
            .send(encode(&err(429, "too many history requests", true, &h.req_id)), false)
            .await;
        return;
    }
    let partner =
        match resolve_partner(ctx, transport, me, username, &h.with_user, &h.req_id).await {
            Some(id) => id,
            None => return,
        };
    // Opening a thread subscribes to that partner's presence.
    ctx.hub.watch(me, partner);
    if watched.len() < 200 && !watched.contains(&partner) {
        watched.push(partner);
    }

    let mut limit = h.limit.clamp(1, 100) as i64;
    // Weak-link contract: tiny pages, truthful has_more (client pages on).
    if lite {
        limit = limit.min(HISTORY_LIMIT_LITE);
    }
    let partner_s = partner.to_string();

    // First page: shared cache (Rust proto-JSON under rt:, BFF shape under
    // social: — see thread_invalidate_both). Older pages are cold: DB direct.
    if h.before_id.is_empty() {
        if let Ok(Some(cached)) = ctx.store().thread_get(me_s, &partner_s).await {
            if let Ok(shape) = serde_json::from_str::<CachedThread>(&cached) {
                let res = ServerFrame {
                    kind: Some(server_frame::Kind::HistoryRes(HistoryRes {
                        req_id: h.req_id.clone(),
                        messages: shape.messages,
                        has_more: shape.has_more,
                    })),
                };
                let _ = transport.send(encode(&res), false).await;
                return;
            }
        }
    }

    let before = if h.before_id.is_empty() {
        None
    } else {
        match Uuid::parse_str(&h.before_id) {
            Ok(id) => Some(id),
            Err(_) => {
                let _ = transport
                    .send(encode(&err(400, "bad before_id", false, &h.req_id)), false)
                    .await;
                return;
            }
        }
    };
    match ctx.db.thread_page_before(me, partner, before, limit).await {
        Ok((rows, has_more)) => {
            let messages: Vec<Msg> = rows.iter().map(msg_frame).collect();
            if before.is_none() {
                let shape = CachedThread {
                    messages: messages.clone(),
                    has_more,
                };
                if let Ok(json) = serde_json::to_string(&shape) {
                    let _ = ctx.store().thread_set(me_s, &partner_s, &json).await;
                }
            }
            let res = ServerFrame {
                kind: Some(server_frame::Kind::HistoryRes(HistoryRes {
                    req_id: h.req_id.clone(),
                    messages,
                    has_more,
                })),
            };
            let _ = transport.send(encode(&res), false).await;
        }
        Err(e) => {
            tracing::warn!(error = %e, "thread_page_before failed");
            let _ = transport
                .send(encode(&err(503, "temporarily unavailable", true, &h.req_id)), false)
                .await;
        }
    }
}

/// Cached first-page shape. `{messages, has_more}` — the BFF reads the same
/// slot for its own DTO; field names are the contract (see protocol doc).
#[derive(serde::Serialize, serde::Deserialize)]
struct CachedThread {
    messages: Vec<Msg>,
    has_more: bool,
}

/// Replay after a reconnect. Outbox hit (common) → zero Postgres.
/// Fallback: recipient-wide `inbox_after` when `after_id` aged out of the
/// 200-entry outbox. Returns (missed oldest-first, resumed?).
async fn replay(
    db: &Db,
    store: &Store,
    me_s: &str,
    after_id: &str,
    cap: usize,
) -> (Vec<Msg>, bool) {
    if after_id.is_empty() {
        return (Vec::new(), false);
    }
    // Fast path: find after_id in the outbox, replay everything newer.
    if let Ok(entries) = store.outbox_list(me_s, 200).await {
        let mut newer: Vec<Msg> = Vec::new();
        let mut found = false;
        for e in entries.iter() {
            if let Ok(msg) = serde_json::from_str::<Msg>(e) {
                if msg.id == after_id {
                    found = true;
                    break;
                }
                newer.push(msg);
            }
        }
        if found {
            newer.truncate(cap);
            newer.reverse(); // newest-first list → oldest-first replay
            return (newer, true);
        }
    }
    // Slow path: after_id unknown (outbox rotated / other writer) → DB.
    match Uuid::parse_str(after_id) {
        Ok(after) => match db.inbox_after(me_uuid(me_s), after, cap as i64).await {
            Ok(rows) => (rows.iter().map(msg_frame).collect(), true),
            Err(e) => {
                tracing::warn!(error = %e, "inbox_after failed");
                (Vec::new(), false)
            }
        },
        Err(_) => (Vec::new(), false),
    }
}

fn me_uuid(me_s: &str) -> Uuid {
    // me_s always came from a verified ticket; parse failure is unreachable,
    // but never panic on it — fall back to nil (empty replay).
    Uuid::parse_str(me_s).unwrap_or(Uuid::nil())
}

// ── reactions ────────────────────────────────────────────────────────
// Live toggle: same DB contract as the REST toggle (pair-scoped, PK
// toggle, GROUP BY summary). Each side receives its OWN chosen flags.

fn to_proto_reactions(summary: &[social_db::MsgReaction]) -> Vec<social_proto::rt::Reaction> {
    summary
        .iter()
        .map(|r| social_proto::rt::Reaction {
            emoji: r.emoji.clone(),
            count: r.count,
            chosen: r.chosen,
        })
        .collect()
}

async fn react<T: Transport>(
    ctx: &Ctx,
    transport: &mut T,
    bucket: &mut Bucket,
    me: Uuid,
    username: &str,
    v: social_proto::rt::React,
) {
    if !bucket.take() {
        let _ = transport
            .send(encode(&err(429, "too many reactions", true, &v.req_id)), false)
            .await;
        return;
    }
    if !social_db::valid_reaction_emoji(&v.emoji) {
        let _ = transport
            .send(encode(&err(400, "bad emoji", false, &v.req_id)), false)
            .await;
        return;
    }
    let msg_id = match Uuid::parse_str(&v.message_id) {
        Ok(id) => id,
        Err(_) => {
            let _ = transport
                .send(encode(&err(400, "bad message id", false, &v.req_id)), false)
                .await;
            return;
        }
    };
    let partner = match resolve_partner(ctx, transport, me, username, &v.to, &v.req_id).await {
        Some(id) => id,
        None => return,
    };
    match ctx.db.react_toggle(me, partner, msg_id, v.emoji.trim()).await {
        Ok((summary_me, _reacted)) => {
            // `chosen` is viewer-relative: each side gets its OWN summary
            // (two indexed point-aggregates — cheap, and the partner never
            // sees your chosen flags as theirs).
            let summary_them = ctx
                .db
                .reaction_summary(msg_id, partner)
                .await
                .unwrap_or_default();
            let ev_me = ServerFrame {
                kind: Some(server_frame::Kind::ReactionEv(ReactionEv {
                    message_id: msg_id.to_string(),
                    from: username.to_string(),
                    reactions: to_proto_reactions(&summary_me),
                    room: String::new(),
                })),
            };
            let ev_them = ServerFrame {
                kind: Some(server_frame::Kind::ReactionEv(ReactionEv {
                    message_id: msg_id.to_string(),
                    from: username.to_string(),
                    reactions: to_proto_reactions(&summary_them),
                    room: String::new(),
                })),
            };
            ctx.hub.deliver_local(&partner, &ev_them);
            ctx.hub.bus_publish_frame(&partner, &ev_them).await;
            ctx.hub.deliver_local(&me, &ev_me);
            ctx.hub.bus_publish_frame(&me, &ev_me).await;
        }
        Err(social_db::DbError::NotFound(_)) => {
            let _ = transport
                .send(encode(&err(404, "message not found", false, &v.req_id)), false)
                .await;
        }
        Err(social_db::DbError::InvalidId(_)) => {
            let _ = transport
                .send(encode(&err(400, "bad emoji", false, &v.req_id)), false)
                .await;
        }
        Err(e) => {
            tracing::warn!(error = %e, "react_toggle failed");
            let _ = transport
                .send(encode(&err(503, "temporarily unavailable", true, &v.req_id)), false)
                .await;
        }
    }
}

// ── voice / stage ─────────────────────────────────────────────────────
enum VoiceOp {
    Join,
    Leave,
    State {
        muted: bool,
        deaf: bool,
        video: bool,
        screenshare: bool,
    },
    Hand {
        raised: bool,
    },
}

/// Full-state broadcast: every mutation re-syncs the whole tray to every
/// member (Discord parity — clients render, never merge).
async fn broadcast_voice(ctx: &Ctx, room: &str, members: Vec<(Uuid, voice::Member)>) {
    let proto_members: Vec<VoiceMember> = members
        .iter()
        .map(|(_, m)| VoiceMember {
            user: m.u.clone(),
            muted: m.muted,
            deaf: m.deaf,
            video: m.video,
            screenshare: m.screen,
            role: m.role,
            hand_raised: m.hand,
            speaking: false,
        })
        .collect();
    let frame = ServerFrame {
        kind: Some(server_frame::Kind::VoiceEv(VoiceEv {
            room: room.to_string(),
            members: proto_members,
        })),
    };
    for (id, _) in members {
        ctx.hub.deliver_local(&id, &frame);
        ctx.hub.bus_publish_frame(&id, &frame).await;
    }
}

#[allow(clippy::too_many_arguments)]
async fn voice_op<T: Transport>(
    ctx: &Ctx,
    transport: &mut T,
    bucket: &mut Bucket,
    me: Uuid,
    username: &str,
    voice_rooms: &mut Vec<String>,
    room: &str,
    op: VoiceOp,
) {
    if !bucket.take() {
        let _ = transport
            .send(encode(&err(429, "voice rate limit", true, "")), true)
            .await;
        return;
    }
    if !voice::valid_room(room) {
        let _ = transport
            .send(encode(&err(400, "bad room", false, "")), false)
            .await;
        return;
    }
    let redis = ctx.store().redis();
    let res = match op {
        VoiceOp::Join => voice::join(&redis, room, &me, username).await,
        VoiceOp::Leave => voice::leave(&redis, room, &me).await,
        VoiceOp::State { muted, deaf, video, screenshare } => {
            voice::set_state(&redis, room, &me, muted, deaf, video, screenshare).await
        }
        VoiceOp::Hand { raised } => voice::raise_hand(&redis, room, &me, raised).await,
    };
    match res {
        Ok(members) => {
            let joined = members.iter().any(|(id, _)| id == &me);
            if matches!(op, VoiceOp::Join) && joined && !voice_rooms.contains(&room.to_string()) {
                voice_rooms.push(room.to_string());
            }
            if matches!(op, VoiceOp::Leave) {
                voice_rooms.retain(|r| r != room);
            }
            broadcast_voice(ctx, room, members).await;
        }
        Err(e) => {
            use voice::VoiceError::*;
            let (code, msg) = match e {
                BadRoom => (400, "bad room"),
                ListenerMuted => (400, "listeners cannot unmute — raise a hand"),
                NotMod => (403, "moderator only"),
                OwnerLocked => (403, "cannot demote the owner"),
                NotMember => (404, "not in room — join first"),
                Backend => (503, "temporarily unavailable"),
            };
            let _ = transport
                .send(encode(&err(code, msg, code == 503, "")), false)
                .await;
        }
    }
}

async fn speaking<T: Transport>(
    ctx: &Ctx,
    transport: &mut T,
    bucket: &mut Bucket,
    me: Uuid,
    username: &str,
    room: &str,
    speaking: bool,
) {
    if !bucket.take() {
        return; // speaking is fire-and-forget: drop, never error
    }
    if !voice::valid_room(room) {
        return;
    }
    let redis = ctx.store().redis();
    let members = match voice::list(&redis, room).await {
        Ok(m) => m,
        Err(_) => return,
    };
    if !members.iter().any(|(id, _)| id == &me) {
        return; // not a member — silent drop (no oracle)
    }
    let ev = ServerFrame {
        kind: Some(server_frame::Kind::SpeakingEv(SpeakingEv {
            room: room.to_string(),
            user: username.to_string(),
            speaking,
        })),
    };
    for (id, _) in members {
        if id == me {
            continue;
        }
        ctx.hub.deliver_local(&id, &ev);
        ctx.hub.bus_publish_frame(&id, &ev).await;
    }
    // Datagram-first: speaking rides the unreliable path when possible.
    let _ = transport.send(encode(&ev), true).await;
}

async fn signal<T: Transport>(
    ctx: &Ctx,
    transport: &mut T,
    bucket: &mut Bucket,
    me: Uuid,
    username: &str,
    v: social_proto::rt::Signal,
) {
    if !bucket.take() {
        let _ = transport
            .send(encode(&err(429, "voice rate limit", true, &v.req_id)), false)
            .await;
        return;
    }
    if !voice::valid_room(&v.room) || v.payload.len() > MAX_SIGNAL_BYTES {
        let _ = transport
            .send(encode(&err(400, "bad signal", false, &v.req_id)), false)
            .await;
        return;
    }
    if !matches!(v.kind.as_str(), "offer" | "answer" | "ice") {
        let _ = transport
            .send(encode(&err(400, "bad signal kind", false, &v.req_id)), false)
            .await;
        return;
    }
    let target = match resolve_partner(ctx, transport, me, username, &v.to, &v.req_id).await {
        Some(id) => id,
        None => return,
    };
    // Both sides must share the room — otherwise signaling is a DM oracle.
    let redis = ctx.store().redis();
    let members = match voice::list(&redis, &v.room).await {
        Ok(m) => m,
        Err(_) => {
            let _ = transport
                .send(encode(&err(503, "temporarily unavailable", true, &v.req_id)), false)
                .await;
            return;
        }
    };
    let ids: Vec<&Uuid> = members.iter().map(|(id, _)| id).collect();
    if !ids.contains(&&me) || !ids.contains(&&target) {
        let _ = transport
            .send(encode(&err(404, "not in shared room", false, &v.req_id)), false)
            .await;
        return;
    }
    let ev = ServerFrame {
        kind: Some(server_frame::Kind::SignalEv(SignalEv {
            from: username.to_string(),
            room: v.room.clone(),
            kind: v.kind.clone(),
            payload: v.payload.clone(),
        })),
    };
    ctx.hub.deliver_local(&target, &ev);
    ctx.hub.bus_publish_frame(&target, &ev).await;
}

async fn set_role<T: Transport>(
    ctx: &Ctx,
    transport: &mut T,
    bucket: &mut Bucket,
    me: Uuid,
    username: &str,
    v: social_proto::rt::SetRole,
) {
    if !bucket.take() {
        let _ = transport
            .send(encode(&err(429, "voice rate limit", true, "")), false)
            .await;
        return;
    }
    if !voice::valid_room(&v.room) {
        let _ = transport
            .send(encode(&err(400, "bad room", false, "")), false)
            .await;
        return;
    }
    let target = match resolve_partner(ctx, transport, me, username, &v.user, "").await {
        Some(id) => id,
        None => return,
    };
    let redis = ctx.store().redis();
    match voice::set_role(&redis, &v.room, &me, &target, v.role).await {
        Ok(members) => broadcast_voice(ctx, &v.room, members).await,
        Err(e) => {
            use voice::VoiceError::*;
            let (code, msg) = match e {
                NotMod => (403, "moderator only"),
                OwnerLocked => (403, "cannot demote the owner"),
                NotMember => (404, "not in room"),
                Backend => (503, "temporarily unavailable"),
                _ => (400, "bad request"),
            };
            let _ = transport
                .send(encode(&err(code, msg, code == 503, "")), false)
                .await;
        }
    }
}

fn encode(frame: &ServerFrame) -> Bytes {
    Bytes::from(frame.encode_to_vec())
}
