// apps/api/src/services/auth-ticket.service.ts
//
// One-time hand-off ticket for OAuth done in an EXTERNAL browser (Android). The browser never shares cookies with the app, so the callback
// parks the freshly minted token pair in Redis under a random, single-use id
// and redirects to the app's custom scheme (`artemify://auth?ticket=…`). The
// app then POSTs the id to /auth/mobile/exchange, which consumes it and sets
// the normal httpOnly cookies on the app's own connection.
//
// Security: 256-bit random id, 2-minute TTL, consumed atomically (GET+DEL) —
// replaying the redirect URL cannot mint a second session.

import crypto from "crypto";
import { redisClient } from "../config/redis-sentinel.js";
import { logger } from "../utils/logger.js";

const PREFIX = "auth:ticket:";
const TTL_SECONDS = 120;

export interface AuthTicketPayload {
  accessToken: string;
  refreshToken: string;
  userId: string;
  method: string;
  /** Client nonce the Android app generated before opening the browser. */
  nonce: string;
}

export async function createAuthTicket(payload: AuthTicketPayload): Promise<string> {
  const id = crypto.randomBytes(32).toString("hex");
  await redisClient.set(`${PREFIX}${id}`, JSON.stringify(payload), "EX", TTL_SECONDS);
  return id;
}

/** Single-use consume: returns the payload once, then the key is gone. */
export async function consumeAuthTicket(id: string): Promise<AuthTicketPayload | null> {
  if (!/^[a-f0-9]{64}$/.test(String(id || ""))) return null;
  const key = `${PREFIX}${id}`;
  try {
    const [[, raw]] = (await redisClient.multi().get(key).del(key).exec()) as any;
    if (!raw) return null;
    return JSON.parse(raw) as AuthTicketPayload;
  } catch (error) {
    logger.error("[AuthTicket] consume failed:", error);
    return null;
  }
}
