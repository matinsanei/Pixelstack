/**
 * Offline-push relay: Rust realtime → BFF → web-push.
 *
 * The Rust service owns delivery to ONLINE sockets. When the recipient is
 * offline globally (no `rt:online` key on any instance) it publishes one
 * JSON envelope on `rt:push`:
 *
 *   {"to":"<profileId>","title":"..","body":"..","url":".."}
 *
 * This module subscribes and fans out to the existing web-push stack
 * (`pushToProfile` — VAPID, per-profile subscriptions, already batched).
 *
 * SINGLETON DISCIPLINE: exactly one subscriber per deployment, otherwise
 * every offline message buzzes N times. Started ONLY in the cluster master
 * (production) or the single process (dev / WORKERS=1) — see server.ts.
 * Best-effort throughout: push must never fail or slow a chat write.
 */
import { redisClient } from "./cache.service.js";
import { pushToProfile } from "./push.service.js";
import { logger } from "../utils/logger.js";

const CHANNEL = "rt:push";
let started = false;

export async function startRealtimePushRelay() {
  if (started) return;
  started = true;
  try {
    const sub = redisClient.duplicate();
    sub.on("error", (err) => {
      logger.warn(`[rt:push] subscriber error (best-effort): ${err?.message || err}`);
    });
    await sub.subscribe(CHANNEL);
    logger.info("[rt:push] offline-push relay subscribed");
    sub.on("message", (_channel, raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (!msg?.to) return;
      void pushToProfile(String(msg.to), {
        title: String(msg.title || "New message"),
        body: String(msg.body || "").slice(0, 140),
        url: String(msg.url || "/messages"),
      }).catch((err) => {
        logger.warn(`[rt:push] pushToProfile failed (best-effort): ${err?.message || err}`);
      });
    });
  } catch (err) {
    // Redis down at boot: push relay stays off, chat is unaffected.
    // (Master retries on next deploy; workers never run this.)
    logger.warn(`[rt:push] relay unavailable at boot (chat unaffected): ${err?.message || err}`);
  }
}
