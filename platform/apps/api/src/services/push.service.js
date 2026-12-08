import webpush from "web-push";
import { and, eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { pushSubscriptions } from "../db/schema.js";
import { logger } from "../utils/logger.js";

// ── Web Push sender (P0-2b) ─────────────────────────────────────────────
// VAPID keys come from env (server .env, never git). Without keys the whole
// subsystem degrades to a logged no-op — product flows never depend on it.

let configured = false;
let misconfigLogged = false;

function ensureConfigured() {
  if (configured) return true;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject =
    process.env.VAPID_SUBJECT || "mailto:admin@artemify.cloud";
  if (!publicKey || !privateKey) {
    if (!misconfigLogged) {
      logger.warn(
        "[Push] VAPID keys missing — push disabled (set VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY to enable)",
      );
      misconfigLogged = true;
    }
    return false;
  }
  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    configured = true;
    return true;
  } catch (error) {
    logger.error(`[Push] Invalid VAPID configuration: ${error.message}`);
    return false;
  }
}

export function pushEnabled() {
  return ensureConfigured();
}

export function vapidPublicKey() {
  return process.env.VAPID_PUBLIC_KEY || null;
}

/**
 * Send a push to every subscription of a profile. Fire-and-forget:
 * resolves after all attempts, never throws. 410/404 endpoints are
 * pruned lazily (dead browsers clean themselves up).
 */
export async function pushToProfile(profileId, { title, body, url }) {
  if (!ensureConfigured()) return { sent: 0, pruned: 0 };
  let subs;
  try {
    subs = await db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.profileId, profileId));
  } catch (error) {
    logger.warn(`[Push] Subscription lookup failed: ${error.message}`);
    return { sent: 0, pruned: 0 };
  }
  if (!subs.length) return { sent: 0, pruned: 0 };

  const payload = JSON.stringify({ title, body, url });
  let sent = 0;
  let pruned = 0;
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload,
        );
        sent += 1;
      } catch (error) {
        const code = error?.statusCode;
        if (code === 404 || code === 410) {
          // Dead subscription — prune so the table never fills with ghosts.
          try {
            await db
              .delete(pushSubscriptions)
              .where(
                and(
                  eq(pushSubscriptions.profileId, profileId),
                  eq(pushSubscriptions.endpoint, sub.endpoint),
                ),
              );
            pruned += 1;
          } catch {
            /* prune best-effort */
          }
        } else {
          logger.warn(`[Push] Send failed (${code ?? "?"}): ${error?.message}`);
        }
      }
    }),
  );
  return { sent, pruned };
}
