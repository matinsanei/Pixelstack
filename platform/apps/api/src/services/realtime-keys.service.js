/**
 * Shared realtime cache keys — BFF ↔ Rust contract.
 *
 * Rust caches proto-JSON under `rt:*`; the BFF caches its own camelCase
 * DTOs under `social:*` (zero DTO coupling, see thread_invalidate_both in
 * store.rs which drops BOTH families). These builders MUST stay
 * byte-identical to `crates/realtime/src/store.rs` — the Rust unit test
 * `keys_match_bff_contract` and the vitest twin below assert the same
 * vectors on both sides.
 *
 * Key space:
 *   rt:outbox:{id}        per-user recent inbound (Rust-owned, 200 cap, 24h)
 *   rt:online:{id}        global online flag (SETEX 40s, any instance)
 *   social:typing:{x}:{y} typing presence — SAME key the BFF has always
 *                         used (sorted pair, SETEX 5s, value = typer id).
 *                         Rust writes it too: WS typing lights up REST polls.
 *   rt:thread:{x}:{y}     Rust first-page cache (proto-JSON, 15s)
 *   social:thread:{x}:{y}:l{n}  BFF first-page cache (DTO, 15s)
 *   rt:inbox:{id}         Rust inbox (unused yet — reserved)
 *   social:inbox:{id}     BFF conversations cache (15s)
 */
import { redisClient } from "./cache.service.js";

export const RT_THREAD_TTL_S = 15;
export const RT_INBOX_TTL_S = 15;

const ordered = (a, b) => {
  const [x, y] = [String(a), String(b)].sort();
  return [x, y];
};

export const rtOutboxKey = (id) => `rt:outbox:${id}`;
export const rtOnlineKey = (id) => `rt:online:${id}`;
export const rtThreadKey = (a, b) => {
  const [x, y] = ordered(a, b);
  return `rt:thread:${x}:${y}`;
};
export const rtInboxKey = (id) => `rt:inbox:${id}`;
export const socialThreadKey = (a, b, limit) => {
  const [x, y] = ordered(a, b);
  return `social:thread:${x}:${y}:l${limit}`;
};
export const socialInboxKey = (id) => `social:inbox:${id}`;

/** Pair typing key — identical to the historic typingKey() in social.routes. */
export const typingKey = (a, b) => {
  const [x, y] = ordered(a, b);
  return `social:typing:${x}:${y}`;
};

/** Room thread keys — the room IS the key ("g:slug" | "c:slug"), no pair
 * ordering. Mirrors thread_invalidate_room() in store.rs: both the Rust
 * proto-JSON slots (`rt:room:{room}`) and BFF DTO slots share the prefix.
 */
export const socialRoomKey = (room, limit) => `social:room:${room}:l${limit}`;
export const rtRoomKey = (room) => `rt:room:${room}`;

/** Drop every cached view of a room after a write (BFF or Rust). */
export async function invalidateRoomCaches(room) {
  try {
    await redisClient.del(rtRoomKey(room), ...[20, 50, 100].map((l) => socialRoomKey(room, l)));
  } catch {
    /* cache is advisory */
  }
}

/**
 * Drop every cached view of a pair after a send or mark-read, from EITHER
 * writer (Rust realtime OR BFF REST). Best-effort — a failed DEL only costs
 * ≤15s of staleness, never correctness of delivery (outbox/DB are source).
 */
export async function invalidateThreadCaches(a, b) {
  const [x, y] = ordered(a, b);
  const keys = [
    rtThreadKey(a, b),
    rtInboxKey(a),
    rtInboxKey(b),
    // BFF first-page keys exist per-limit; drop the common windows.
    ...[20, 50, 100].map((l) => `social:thread:${x}:${y}:l${l}`),
    `social:inbox:${a}`,
    `social:inbox:${b}`,
  ];
  try {
    await redisClient.del(...keys);
  } catch {
    /* cache is advisory */
  }
}
