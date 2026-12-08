/**
 * TURN credentials (coturn `static-auth-secret` / TURN REST API).
 *
 * WebRTC media is P2P; behind Iranian NATs it needs TURN relay. coturn
 * derives the password itself from the shared secret, so the BFF mints
 * time-boxed credentials with zero per-user state:
 *
 *   username = "{expiryUnix}:{profileId}"
 *   password = base64(HMAC_SHA1(TURN_STATIC_SECRET, username))
 *
 * TTL 12h (voice sessions are long; refresh on reconnect). The secret MUST
 * match coturn's `static-auth-secret` (same .env). Fail closed when unset.
 */
import crypto from "node:crypto";

export const TURN_TTL_SECS = 12 * 60 * 60;

export function mintTurnCreds(profileId) {
  const secret = process.env.TURN_STATIC_SECRET;
  if (!secret) {
    throw new Error(
      "TURN_STATIC_SECRET is not configured — refusing to mint TURN credentials.",
    );
  }
  const expiry = Math.floor(Date.now() / 1000) + TURN_TTL_SECS;
  const username = `${expiry}:${profileId}`;
  const password = crypto
    .createHmac("sha1", secret)
    .update(username, "utf8")
    .digest("base64");
  const domain = process.env.TURN_DOMAIN || process.env.DOMAIN_NAME || "";
  const host = domain ? `turn.${domain}` : "";
  return {
    username,
    password,
    ttl: TURN_TTL_SECS,
    expiresAt: new Date(expiry * 1000).toISOString(),
    urls: host
      ? [
          `stun:${host}:3478`,
          `turn:${host}:3478?transport=udp`,
          `turn:${host}:3478?transport=tcp`,
          `turns:${host}:5349?transport=tcp`,
        ]
      : [],
  };
}
