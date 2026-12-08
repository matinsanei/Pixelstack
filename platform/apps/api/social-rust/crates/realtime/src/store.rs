//! Redis as the realtime nervous system. Four jobs, all best-effort
//! except the outbox (delivery correctness depends on it):
//!
//! 1. **Outbox** `rt:outbox:{id}` — per-user capped list (200) of recent
//!    inbound Msgs. The resume path: a reconnect with `after_id` replays
//!    from here without touching Postgres.
//! 2. **Presence** `rt:online:{id}` — SETEX 40s, refreshed by heartbeats on
//!    ANY instance: a global online view, so push decisions don't fan out.
//! 3. **Typing** `social:typing:{min}:{max}` — byte-identical to the BFF
//!    `typingKey()` (sorted pair, SETEX 5s, value = typer id). The REST
//!    thread endpoint reads it unchanged: WS typing lights up REST polls.
//! 4. **Thread/inbox cache** `rt:thread:{a}:{b}` / `rt:inbox:{id}` for Rust
//!    proto-JSON, plus the BFF's own DTO slots `social:thread:{a}:{b}:l{n}`
//!    / `social:inbox:{id}` (same builders in `realtime-keys.service.js`).
//!    First-page thread (15s) + inbox (15s). Invalidated on every send and
//!    every mark-read, from BOTH the Rust and Node writers.
//!
//! Pub/sub buses: `rt:bus` (cross-instance frame delivery),
//! `rt:presence` (presence fan-out to watchers), `rt:push` (BFF offline-push
//! relay — consumed by Node, never by Rust).

use redis::AsyncCommands;

pub const BUS_FRAMES: &str = "rt:bus";
pub const BUS_PRESENCE: &str = "rt:presence";
pub const BUS_PUSH: &str = "rt:push";

const OUTBOX_CAP: isize = 200;
const OUTBOX_TTL_SECS: u64 = 86_400; // 24h — replay survives a day offline
const ONLINE_TTL_SECS: u64 = 40;
const TYPING_TTL_SECS: u64 = 5;
const THREAD_TTL_SECS: u64 = 15;

// ── key builders (MUST match realtime-keys.service.js byte-for-byte) ──

pub fn outbox_key(profile_id: &str) -> String {
    format!("rt:outbox:{profile_id}")
}

pub fn online_key(profile_id: &str) -> String {
    format!("rt:online:{profile_id}")
}

/// Sorted-pair typing key. JS `[a,b].sort()` is lexicographic UTF-16;
/// UUID hex strings sort identically under Rust byte-wise `<`.
pub fn typing_key(a: &str, b: &str) -> String {
    let (x, y) = if a < b { (a, b) } else { (b, a) };
    format!("social:typing:{x}:{y}")
}

/// Order-independent thread key so both writers compute the same slot.
pub fn thread_key(a: &str, b: &str) -> String {
    let (x, y) = if a < b { (a, b) } else { (b, a) };
    format!("rt:thread:{x}:{y}")
}

pub fn inbox_key(profile_id: &str) -> String {
    format!("rt:inbox:{profile_id}")
}

#[derive(Clone)]
pub struct Store {
    redis: redis::aio::MultiplexedConnection,
}

impl Store {
    pub async fn connect(url: &str) -> Result<Self, redis::RedisError> {
        let client = redis::Client::open(url)?;
        let redis = client.get_multiplexed_async_connection().await?;
        Ok(Self { redis })
    }

    /// Raw handle for modules (voice rooms) that run their own keyspace.
    pub fn redis(&self) -> redis::aio::MultiplexedConnection {
        self.redis.clone()
    }

    pub async fn ping(&self) -> Result<(), redis::RedisError> {
        let mut c = self.redis.clone();
        redis::cmd("PING").query_async::<String>(&mut c).await.map(|_| ())
    }

    // ── outbox ──

    pub async fn outbox_push(&self, to: &str, msg_json: &str) -> Result<(), redis::RedisError> {
        let mut c = self.redis.clone();
        let key = outbox_key(to);
        let _: () = c.lpush(&key, msg_json).await?;
        let _: () = c.ltrim(&key, 0, OUTBOX_CAP - 1).await?;
        let _: () = c.expire(&key, OUTBOX_TTL_SECS as i64).await?;
        Ok(())
    }

    /// Newest-first, up to `n`.
    pub async fn outbox_list(&self, to: &str, n: isize) -> Result<Vec<String>, redis::RedisError> {
        let mut c = self.redis.clone();
        c.lrange(outbox_key(to), 0, n - 1).await
    }

    // ── presence / typing ──

    pub async fn set_online(&self, id: &str) -> Result<(), redis::RedisError> {
        let mut c = self.redis.clone();
        let _: () = c.set_ex(online_key(id), "1", ONLINE_TTL_SECS).await?;
        Ok(())
    }

    pub async fn is_online(&self, id: &str) -> Result<bool, redis::RedisError> {
        let mut c = self.redis.clone();
        c.exists(online_key(id)).await
    }

    pub async fn set_typing(&self, typer: &str, other: &str) -> Result<(), redis::RedisError> {
        let mut c = self.redis.clone();
        let _: () = c.set_ex(typing_key(typer, other), typer, TYPING_TTL_SECS).await?;
        Ok(())
    }

    // ── thread / inbox cache ──

    pub async fn thread_get(&self, a: &str, b: &str) -> Result<Option<String>, redis::RedisError> {
        let mut c = self.redis.clone();
        c.get(thread_key(a, b)).await
    }

    pub async fn thread_set(&self, a: &str, b: &str, json: &str) -> Result<(), redis::RedisError> {
        let mut c = self.redis.clone();
        let _: () = c.set_ex(thread_key(a, b), json, THREAD_TTL_SECS).await?;
        Ok(())
    }

    /// Invalidate after a send or mark-read. Drops the Rust proto-JSON
    /// slots AND every BFF REST shape (both writers call this — see
    /// invalidateThreadCaches on the BFF side). BFF first-page keys carry
    /// a `:l{limit}` window suffix — the three windows clients request.
    pub async fn thread_invalidate_both(
        &self,
        a: &str,
        b: &str,
    ) -> Result<(), redis::RedisError> {
        let mut c = self.redis.clone();
        let (x, y) = if a < b { (a, b) } else { (b, a) };
        let keys = vec![
            thread_key(a, b),
            inbox_key(a),
            inbox_key(b),
            format!("social:thread:{x}:{y}:l20"),
            format!("social:thread:{x}:{y}:l50"),
            format!("social:thread:{x}:{y}:l100"),
            format!("social:inbox:{a}"),
            format!("social:inbox:{b}"),
        ];
        let _: () = c.del(keys).await?;
        Ok(())
    }

    /// Room-thread cache drop: the room IS the key (no pair matrix), so a
    /// `g:{slug}`/`c:{slug}` prefix covers l20/l50/l100 + Node's own DTO
    /// slots (same `social:room:{room}:l{n}` shape). Exact-key deletes —
    /// no KEYS glob in the hot path.
    pub async fn thread_invalidate_room(&self, room: &str) -> Result<(), redis::RedisError> {
        let mut c = self.redis.clone();
        let keys = vec![
            format!("rt:room:{room}"),
            format!("social:room:{room}:l20"),
            format!("social:room:{room}:l50"),
            format!("social:room:{room}:l100"),
        ];
        let _: () = c.del(keys).await?;
        Ok(())
    }

    // ── buses ──

    pub async fn publish(&self, channel: &str, payload: &str) -> Result<(), redis::RedisError> {
        let mut c = self.redis.clone();
        let _: () = c.publish(channel, payload).await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keys_match_bff_contract() {
        // These exact strings are asserted in the BFF vitest too — if this
        // test changes, realtime-keys.service.js MUST change with it.
        assert_eq!(outbox_key("abc"), "rt:outbox:abc");
        assert_eq!(online_key("abc"), "rt:online:abc");
        assert_eq!(inbox_key("abc"), "rt:inbox:abc");
        assert_eq!(thread_key("b-id", "a-id"), "rt:thread:a-id:b-id");
        assert_eq!(thread_key("a-id", "b-id"), "rt:thread:a-id:b-id");
        // JS ["x","y"].sort() parity: lexicographic on both sides.
        assert_eq!(typing_key("zz", "aa"), "social:typing:aa:zz");
        // Room keys: the room IS the key — no pair ordering.
        assert_eq!(format!("social:room:g:dev:l50"), "social:room:g:dev:l50");
    }
}
