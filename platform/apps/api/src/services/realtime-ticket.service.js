/**
 * Realtime ticket minting — BFF side of the Rust realtime auth contract.
 *
 * The browser never holds a long-lived secret and the Rust service never
 * parses session JWTs. After the normal cookie session is verified
 * (`socialAuth`), we mint a 60s single-purpose ticket:
 *
 *   v1.{profileId}.{username}.{expUnix}.{sigHex}
 *   sig = hex(HMAC_SHA256(REALTIME_TICKET_SECRET, "v1.{profileId}.{username}.{expUnix}"))
 *
 * Rust verifies byte-identically (`crates/realtime/src/ticket.rs`).
 * `verifyRealtimeTicket` below is the SAME algorithm in JS — it exists so
 * the vitest suite locks the contract (mint↔verify round-trip, tamper,
 * expiry). It is NOT used in the prod path (Rust is the verifier).
 */
import crypto from "node:crypto";

export const TICKET_TTL_SECS = 60;
const FUTURE_SKEW_SECS = 30;

function hmacHex(secret, body) {
  return crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");
}

/**
 * @param {{id: string, username: string}} profile — own platform profile row
 * @returns {{ticket: string, expiresAt: string}}
 * @throws when REALTIME_TICKET_SECRET is not configured (never mint unsigned)
 */
export function mintRealtimeTicket(profile) {
  const secret = process.env.REALTIME_TICKET_SECRET;
  if (!secret) {
    throw new Error(
      "REALTIME_TICKET_SECRET is not configured — refusing to mint unsigned realtime tickets.",
    );
  }
  if (!profile?.id || !profile?.username) {
    throw new Error("mintRealtimeTicket requires profile {id, username}.");
  }
  const exp = Math.floor(Date.now() / 1000) + TICKET_TTL_SECS;
  const body = `v1.${profile.id}.${profile.username}.${exp}`;
  return {
    ticket: `${body}.${hmacHex(secret, body)}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

/** Test-only mirror of the Rust verifier. Returns claims or throws. */
export function verifyRealtimeTicket(secret, ticket, nowSec = Math.floor(Date.now() / 1000)) {
  const parts = String(ticket || "").split(".");
  if (parts.length !== 5 || parts[0] !== "v1") throw new Error("Malformed");
  const [, pid, username, expS, sigHex] = parts;
  if (!/^[0-9a-f-]{36}$/i.test(pid)) throw new Error("Malformed");
  if (!username || username.length > 64) throw new Error("Malformed");
  const exp = Number(expS);
  if (!Number.isInteger(exp)) throw new Error("Malformed");
  if (exp < nowSec - FUTURE_SKEW_SECS || exp > nowSec + TICKET_TTL_SECS + FUTURE_SKEW_SECS) {
    throw new Error("Expired");
  }
  const body = `v1.${pid}.${username}.${expS}`;
  const want = hmacHex(secret, body);
  const a = Buffer.from(want, "hex");
  const b = Buffer.from(sigHex, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new Error("BadSignature");
  }
  return { profileId: pid, username };
}
