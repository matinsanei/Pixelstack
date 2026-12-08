//! Ephemeral voice/stage rooms. Signaling + presence only — media NEVER
//! touches this server (WebRTC P2P/mesh with TURN creds from the BFF).
//!
//! State model (Redis, 6h sliding TTL, deleted when empty):
//! - `rt:voice:{room}` HASH: `owner` → profile id of creator,
//!   `m:{profile_id}` → member JSON `{u,muted,deaf,video,screen,role,hand,ts}`.
//! - Speaking is NEVER stored (datagram relay only).
//! - Stage rule: rooms ending in `:stage` join as LISTENER; a LISTENER
//!   cannot unmute (server rejects). Only owner/MOD change roles; the
//!   owner cannot be demoted.
//!
//! Roles mirror the proto enum values (LISTENER=1, SPEAKER=2, MOD=3).

use redis::AsyncCommands;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

const ROOM_TTL_SECS: u64 = 6 * 3600;

pub const ROLE_LISTENER: i32 = 1;
pub const ROLE_SPEAKER: i32 = 2;
pub const ROLE_MOD: i32 = 3;

pub fn room_key(room: &str) -> String {
    format!("rt:voice:{room}")
}

/// Room ids are namespaced (`g:slug`, `c:slug`, `dm:…`) so presence never
/// collides across spaces. Strict charset: no path tricks, no spaces.
pub fn valid_room(room: &str) -> bool {
    let len = room.len();
    if len < 3 || len > 80 || !room.contains(':') {
        return false;
    }
    let ns_ok = room.starts_with("g:")
        || room.starts_with("c:")
        || room.starts_with("dm:")
        || room.starts_with("r:");
    ns_ok
        && room
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b":_-.".contains(&b))
}

pub fn is_stage(room: &str) -> bool {
    room.ends_with(":stage")
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Member {
    pub u: String,
    pub muted: bool,
    pub deaf: bool,
    pub video: bool,
    pub screen: bool,
    pub role: i32,
    pub hand: bool,
    pub ts: i64,
}

#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum VoiceError {
    #[error("bad room")]
    BadRoom,
    #[error("listeners cannot unmute")]
    ListenerMuted,
    #[error("not a moderator")]
    NotMod,
    #[error("cannot demote the owner")]
    OwnerLocked,
    #[error("not a member")]
    NotMember,
    #[error("backend unavailable")]
    Backend,
}

fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

/// Join (or rejoin) a room. First joiner becomes owner. Returns members.
pub async fn join(
    redis: &redis::aio::MultiplexedConnection,
    room: &str,
    me: &Uuid,
    username: &str,
) -> Result<Vec<(Uuid, Member)>, VoiceError> {
    if !valid_room(room) {
        return Err(VoiceError::BadRoom);
    }
    let mut c = redis.clone();
    let key = room_key(room);
    let is_new: bool = c.exists(&key).await.map_err(|_| VoiceError::Backend)?;
    let me_s = me.to_string();
    let role = if is_stage(room) { ROLE_LISTENER } else { ROLE_SPEAKER };
    // Preserve existing state on rejoin (mute/deaf survive a flap), but a
    // LISTENER rejoining a stage stays LISTENER.
    let existing: Option<String> = c.hget(&key, format!("m:{me_s}")).await.map_err(|_| VoiceError::Backend)?;
    let member = if let Some(raw) = existing {
        match serde_json::from_str::<Member>(&raw) {
            Ok(mut m) => {
                m.u = username.to_string();
                m.ts = now_ms();
                if is_stage(room) && m.role != ROLE_MOD {
                    m.role = ROLE_LISTENER;
                    m.muted = true;
                }
                m
            }
            Err(_) => fresh_member(username, role),
        }
    } else {
        fresh_member(username, role)
    };
    let raw = serde_json::to_string(&member).map_err(|_| VoiceError::Backend)?;
    let _: () = c.hset(&key, format!("m:{me_s}"), raw).await.map_err(|_| VoiceError::Backend)?;
    if is_new {
        let _: () = c.hset_nx(&key, "owner", me_s).await.map_err(|_| VoiceError::Backend)?;
    }
    let _: () = c.expire(&key, ROOM_TTL_SECS as i64).await.map_err(|_| VoiceError::Backend)?;
    list(redis, room).await
}

fn fresh_member(username: &str, role: i32) -> Member {
    Member {
        u: username.to_string(),
        muted: role == ROLE_LISTENER,
        deaf: false,
        video: false,
        screen: false,
        role,
        hand: false,
        ts: now_ms(),
    }
}

/// Leave. Deletes the room when the last member parts. Returns members left.
pub async fn leave(
    redis: &redis::aio::MultiplexedConnection,
    room: &str,
    me: &Uuid,
) -> Result<Vec<(Uuid, Member)>, VoiceError> {
    if !valid_room(room) {
        return Err(VoiceError::BadRoom);
    }
    let mut c = redis.clone();
    let key = room_key(room);
    let _: () = c.hdel(&key, format!("m:{me}")).await.map_err(|_| VoiceError::Backend)?;
    let left = list(redis, room).await?;
    if left.is_empty() {
        let _: () = c.del(&key).await.map_err(|_| VoiceError::Backend)?;
    } else {
        let _: () = c.expire(&key, ROOM_TTL_SECS as i64).await.map_err(|_| VoiceError::Backend)?;
    }
    Ok(left)
}

/// Publish mic/cam/screen flags. `deaf=true` forces `muted=true` (Discord
/// parity). LISTENER unmute is rejected — raise a hand instead.
pub async fn set_state(
    redis: &redis::aio::MultiplexedConnection,
    room: &str,
    me: &Uuid,
    muted: bool,
    deaf: bool,
    video: bool,
    screen: bool,
) -> Result<Vec<(Uuid, Member)>, VoiceError> {
    let mut members = list(redis, room).await?;
    let (_, m) = members.iter_mut().find(|(id, _)| id == me).ok_or(VoiceError::NotMember)?;
    if m.role == ROLE_LISTENER && !muted {
        return Err(VoiceError::ListenerMuted);
    }
    m.muted = muted || deaf;
    m.deaf = deaf;
    m.video = video;
    m.screen = screen;
    m.ts = now_ms();
    persist(redis, room, me, m).await?;
    list(redis, room).await
}

pub async fn raise_hand(
    redis: &redis::aio::MultiplexedConnection,
    room: &str,
    me: &Uuid,
    raised: bool,
) -> Result<Vec<(Uuid, Member)>, VoiceError> {
    let mut members = list(redis, room).await?;
    let (_, m) = members.iter_mut().find(|(id, _)| id == me).ok_or(VoiceError::NotMember)?;
    m.hand = raised;
    persist(redis, room, me, m).await?;
    list(redis, room).await
}

/// Move someone between roles. Caller must be owner or MOD; the owner row
/// itself is locked (ownership transfer is a future op, not a footgun).
pub async fn set_role(
    redis: &redis::aio::MultiplexedConnection,
    room: &str,
    caller: &Uuid,
    target: &Uuid,
    role: i32,
) -> Result<Vec<(Uuid, Member)>, VoiceError> {
    if !matches!(role, ROLE_LISTENER | ROLE_SPEAKER | ROLE_MOD) {
        return Err(VoiceError::BadRoom);
    }
    let mut c = redis.clone();
    let key = room_key(room);
    let owner: Option<String> = c.hget(&key, "owner").await.map_err(|_| VoiceError::Backend)?;
    let members = list(redis, room).await?;
    let caller_role = members
        .iter()
        .find(|(id, _)| id == caller)
        .map(|(_, m)| m.role)
        .unwrap_or(0);
    let is_owner = owner.as_deref() == Some(&caller.to_string());
    if !is_owner && caller_role != ROLE_MOD {
        return Err(VoiceError::NotMod);
    }
    if owner.as_deref() == Some(&target.to_string()) {
        return Err(VoiceError::OwnerLocked);
    }
    if role == ROLE_MOD && !is_owner {
        return Err(VoiceError::NotMod); // only the owner mints mods
    }
    let mut members = members;
    let (_, m) = members.iter_mut().find(|(id, _)| id == target).ok_or(VoiceError::NotMember)?;
    m.role = role;
    if role == ROLE_LISTENER {
        m.muted = true;
        m.hand = false;
    }
    persist(redis, room, target, m).await?;
    list(redis, room).await
}

/// Members sorted by join ts (stable tray order).
pub async fn list(
    redis: &redis::aio::MultiplexedConnection,
    room: &str,
) -> Result<Vec<(Uuid, Member)>, VoiceError> {
    let mut c = redis.clone();
    let raw: std::collections::HashMap<String, String> =
        c.hgetall(room_key(room)).await.map_err(|_| VoiceError::Backend)?;
    let mut out = Vec::new();
    for (k, v) in raw {
        let Some(pid) = k.strip_prefix("m:") else { continue };
        let Ok(id) = pid.parse::<Uuid>() else { continue };
        let Ok(m) = serde_json::from_str::<Member>(&v) else { continue };
        out.push((id, m));
    }
    out.sort_by_key(|(_, m)| m.ts);
    Ok(out)
}

async fn persist(
    redis: &redis::aio::MultiplexedConnection,
    room: &str,
    who: &Uuid,
    m: &Member,
) -> Result<(), VoiceError> {
    let mut c = redis.clone();
    let raw = serde_json::to_string(m).map_err(|_| VoiceError::Backend)?;
    let _: () = c
        .hset(room_key(room), format!("m:{who}"), raw)
        .await
        .map_err(|_| VoiceError::Backend)?;
    let _: () = c
        .expire(room_key(room), ROOM_TTL_SECS as i64)
        .await
        .map_err(|_| VoiceError::Backend)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn room_id_rule() {
        assert!(valid_room("g:backend"));
        assert!(valid_room("c:ann:stage"));
        assert!(valid_room("dm:a1-b2"));
        assert!(!valid_room(""));
        assert!(!valid_room("no-namespace"));
        assert!(!valid_room("G:upper"));
        assert!(!valid_room("g:has space"));
        assert!(!valid_room("g:../escape"));
        assert!(!valid_room(&("g:".to_string() + &"x".repeat(80))));
        assert!(is_stage("g:x:stage"));
        assert!(!is_stage("g:x"));
    }
}
