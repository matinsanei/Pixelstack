// src/services/realtime-bus.service.js
//
// Live fan-out for REST-sent DMs. The Rust realtime-server owns delivery to
// ONLINE sockets, but it only sees frames that cross its own socket or the
// `rt:bus` Redis channel. REST sends (text/photo/audio below) write Postgres
// directly, so without this module the recipient learns about them on the
// next poll (the 8s delay of Oct 2026). Every REST send therefore publishes:
//
//   rt:bus → {"to":"<recipientProfileId>","frame":{"kind":{"Msg":{…}}}}
//           (BusFrame shape in realtime/src/main.rs — prost serde: the
//           struct has a `kind` field wrapping the externally-tagged oneof,
//           whose tags are the RUST variant names (PascalCase: "Msg", not
//           "msg"). A wrong tag is undecodable and Rust drops it silently.)
//
// …and mirrors the message into the recipient's resume outbox
// (`rt:outbox:{id}`, same LPUSH/LTRIM/EXPIRE as Rust outbox_push) so a
// reconnect with after_id replays REST-sent messages too.
//
// Also gates web-push on live presence: an online recipient gets the WS
// frame instantly — buzzing their pocket as well would be a bug, not a
// feature. All paths best-effort: realtime must never fail or slow a send.
import { redisClient } from "./cache.service.js";
import { pushToProfile } from "./push.service.js";
import { logger } from "../utils/logger.js";

const BUS_FRAMES = "rt:bus";
const OUTBOX_CAP = 200;
const OUTBOX_TTL_SECS = 24 * 3600;

/**
 * Pure Msg-frame builder (unit-tested). Keys mirror proto Msg exactly —
 * prost serde derives without renames, so snake_case here must match
 * realtime.proto field names byte-for-byte.
 */
export function buildDmMsg({
  id,
  fromUsername,
  toUsername,
  body = "",
  url = "",
  thumbUrl = "",
  spoiler = false,
  edited = false,
  createdAtMs = 0,
  clientId = "",
  durationMs = 0,
}) {
  return {
    id: String(id),
    from: String(fromUsername || ""),
    to: String(toUsername || ""),
    body: String(body || ""),
    url: String(url || ""),
    thumb_url: String(thumbUrl || ""),
    spoiler: !!spoiler,
    edited: !!edited,
    created_at_ms: Number(createdAtMs) || 0,
    client_id: String(clientId || ""),
    duration_ms: Number(durationMs) || 0,
    reactions: [],
  };
}

/** ms epoch from a Drizzle timestamptz (Date) or ISO string. */
export function createdAtMsOf(createdAt) {
  const t = createdAt instanceof Date ? createdAt.getTime() : new Date(createdAt).getTime();
  return Number.isNaN(t) ? Date.now() : t;
}

/** True when the recipient holds any live realtime socket (any instance). */
export async function isProfileOnline(profileId) {
  try {
    return !!(await redisClient.get(`rt:online:${profileId}`));
  } catch {
    return false;
  }
}

/** Outbox mirror + live fan-out for one REST-sent DM. Best-effort. */
/**
 * @returns {{ok: boolean, ms: number, receivers: number}} — `receivers` is
 * the Redis PUBSUB count: 0 means NO realtime instance is subscribed
 * (wrong Redis / Rust bus loop down) and the frame went nowhere.
 */
export async function publishDmToRecipient({ recipientProfileId, msg }) {
  const t0 = Date.now();
  try {
    const msgJson = JSON.stringify(msg);
    const outbox = `rt:outbox:${recipientProfileId}`;
    await redisClient.lpush(outbox, msgJson);
    await redisClient.ltrim(outbox, 0, OUTBOX_CAP - 1);
    await redisClient.expire(outbox, OUTBOX_TTL_SECS);
    const receivers = await redisClient.publish(BUS_FRAMES, JSON.stringify({ to: String(recipientProfileId), frame: { kind: { Msg: msg } } }));
    return { ok: true, ms: Date.now() - t0, receivers: Number(receivers) || 0 };
  } catch (err) {
    logger.warn(`[rt:bus] publish failed (poll fallback covers it): ${err?.message || err}`);
    return { ok: false, ms: Date.now() - t0, receivers: 0 };
  }
}

/** Web-push, skipped when the recipient is live on a socket. Best-effort. */
export async function pushDmUnlessOnline(targetId, payload) {
  try {
    if (await isProfileOnline(targetId)) return;
    await pushToProfile(targetId, payload);
  } catch (err) {
    logger.warn(`[rt:push] gated push failed (best-effort): ${err?.message || err}`);
  }
}

// ── Room threads (group chat / channel broadcast) ──────────────────────

/**
 * Room Msg-frame builder. `to` stays "" — the ROOM is the thread (DM
 * pairing does not apply); the room id rides inside the frame (field 13)
 * so every client routes it without a lookup.
 */
export function buildRoomMsg({
  id,
  fromUsername,
  room,
  body = "",
  url = "",
  thumbUrl = "",
  spoiler = false,
  edited = false,
  createdAtMs = 0,
  clientId = "",
  durationMs = 0,
}) {
  return {
    id: String(id),
    from: String(fromUsername || ""),
    to: "",
    body: String(body || ""),
    url: String(url || ""),
    thumb_url: String(thumbUrl || ""),
    spoiler: !!spoiler,
    edited: !!edited,
    created_at_ms: Number(createdAtMs) || 0,
    client_id: String(clientId || ""),
    duration_ms: Number(durationMs) || 0,
    reactions: [],
    room: String(room || ""),
  };
}

/**
 * Fan one room frame to every member: live bus delivery + resume outbox
 * mirror per member (same LPUSH/LTRIM/EXPIRE as DM). Best-effort: REST
 * polling stays the fallback, so a failed publish only delays, never drops.
 */
export async function fanRoomFrame({ memberIds, msg, kind = "Msg" }) {
  let ok = 0;
  for (const memberId of memberIds) {
    try {
      const busFrame = JSON.stringify({ to: String(memberId), frame: { kind: { [kind]: msg } } });
      if (kind === "Msg" && !msg.body?.startsWith("[CinemaSync:")) {
        const outbox = `rt:outbox:${memberId}`;
        await redisClient.lpush(outbox, JSON.stringify(msg));
        await redisClient.ltrim(outbox, 0, OUTBOX_CAP - 1);
        await redisClient.expire(outbox, OUTBOX_TTL_SECS);
      }
      await redisClient.publish(BUS_FRAMES, busFrame);
      ok += 1;
    } catch (err) {
      logger.warn(`[rt:bus] room fan failed for ${memberId}: ${err?.message || err}`);
    }
  }
  return { ok, total: memberIds.length };
}
