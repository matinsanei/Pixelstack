/**
 * Space invite codes — stateless (no table, nothing to GC).
 *
 *   si.{kind}.{slug}.{expUnix}.{sigHex}
 *   kind = "g" (group) | "c" (channel)
 *   sig  = hex(HMAC_SHA256(INVITE_SECRET, "si.{kind}.{slug}.{expUnix}"))
 *
 * Minted by owner/admin via POST /{groups,channels}/:slug/invites (TTL
 * configurable, default 7d, max 30d). Redeemed via POST /{groups,channels}/
 * join-by-code — the join itself is the same ownership-checked tx as the
 * direct join routes. Revocation = rotate INVITE_SECRET (documented op,
 * kills ALL outstanding codes at once) or delete the space.
 *
 * verifySpaceInvite is the prod path (used by join-by-code AND the vitest
 * twin below, which locks the format on this side).
 */
import crypto from "node:crypto";

export const INVITE_DEFAULT_TTL_SECS = 7 * 24 * 3600;
export const INVITE_MAX_TTL_SECS = 30 * 24 * 3600;

function secret() {
  // Prefer a dedicated secret; fall back to the realtime ticket secret so
  // stock .env files work (both are server-only HMAC keys).
  const s = process.env.SPACE_INVITE_SECRET || process.env.REALTIME_TICKET_SECRET;
  if (!s) {
    throw new Error(
      "SPACE_INVITE_SECRET (or REALTIME_TICKET_SECRET fallback) is not configured.",
    );
  }
  return s;
}

function hmacHex(key, body) {
  return crypto.createHmac("sha256", key).update(body, "utf8").digest("hex");
}

function checkKindSlug(kind, slug) {
  if (kind !== "g" && kind !== "c") throw new Error("Malformed");
  if (!/^[a-z0-9-]{1,60}$/.test(String(slug || ""))) throw new Error("Malformed");
}

/**
 * @param {string} kind "g" | "c" (validated at runtime — boundary input)
 * @param {string} slug
 * @param {number} [ttlSecs] default 7d, clamped to [1h, 30d]
 */
export function mintSpaceInvite(kind, slug, ttlSecs) {
  checkKindSlug(kind, slug);
  const ttl = Math.max(
    3600,
    Math.min(INVITE_MAX_TTL_SECS, Number(ttlSecs) || INVITE_DEFAULT_TTL_SECS),
  );
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const body = `si.${kind}.${slug}.${exp}`;
  return {
    code: `${body}.${hmacHex(secret(), body)}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

/** @returns {{kind: "g"|"c", slug: string}} or throws (Malformed/Expired/BadSignature). */
export function verifySpaceInvite(code, nowSec = Math.floor(Date.now() / 1000)) {
  const parts = String(code || "").split(".");
  if (parts.length !== 5 || parts[0] !== "si") throw new Error("Malformed");
  const [, kind, slug, expS, sigHex] = parts;
  checkKindSlug(kind, slug);
  const exp = Number(expS);
  if (!Number.isInteger(exp)) throw new Error("Malformed");
  if (exp < nowSec) throw new Error("Expired");
  if (exp > nowSec + INVITE_MAX_TTL_SECS + 60) throw new Error("Malformed");
  const body = `si.${kind}.${slug}.${expS}`;
  const want = hmacHex(secret(), body);
  const a = Buffer.from(want, "hex");
  const b = Buffer.from(String(sigHex), "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new Error("BadSignature");
  }
  return { kind, slug };
}
