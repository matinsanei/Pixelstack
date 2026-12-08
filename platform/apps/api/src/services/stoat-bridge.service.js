// src/services/stoat-bridge.service.js
//
// Stoat (Revolt-compatible) identity bridge — Phase 0 groundwork.
// One Stoat account per hub user. Passwords live ONLY in the encrypted
// vault (shop_id='hub', key STOAT_PW_<USERID>); the mapping table keeps
// ids + email for session login.
//
// Endpoint paths follow upstream Revolt API compat (/auth/account/create,
// /auth/session/login). Verified against the live stack in the UI phase —
// see chat smoke notes. All Stoat fetches carry the repo-mandated 10s
// AbortController timeout.

import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { platformProfiles, stoatIdentities } from "../db/schema.js";
import { revealSecret, setSecret } from "./shop-secrets.service.js";
import { logger } from "../utils/logger.js";

const VAULT_SHOP = "hub";
const FETCH_TIMEOUT_MS = 10_000;

export function stoatApiBase() {
  return (
    process.env.STOAT_API_URL || "http://stoat-api:14702"
  ).replace(/\/+$/, "");
}

/** Deterministic bridge email — same input always yields the same address. */
export function bridgeEmailFor(userId) {
  const hex = String(userId || "").replace(/-/g, "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) throw new Error("Invalid user id.");
  const domain = (process.env.CHAT_MAIL_DOMAIN || "users.artemify.cloud").trim().toLowerCase();
  return `u-${hex.slice(0, 12)}@${domain}`;
}

export function vaultKeyFor(userId) {
  const hex = String(userId || "").replace(/-/g, "").toUpperCase();
  if (!/^[0-9A-F]{32}$/.test(hex)) throw new Error("Invalid user id.");
  return `STOAT_PW_${hex}`;
}

async function stoatFetch(path, { method = "GET", body, token } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${stoatApiBase()}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "X-Session-Token": token } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

/** Existing mapping for a hub user (null when never linked). */
export async function getIdentity(userId) {
  const [row] = await db
    .select()
    .from(stoatIdentities)
    .where(eq(stoatIdentities.userId, userId))
    .limit(1);
  if (!row) return null;
  return {
    stoatUserId: row.stoatUserId,
    stoatUsername: row.stoatUsername || null,
  };
}

/**
 * Link a hub user to Stoat: reuse the mapping, or create a Stoat account
 * (bridge email + random password in the vault) and store the mapping.
 * Display username prefers the claimed platform handle (fallback: user_xxxx).
 */
export async function ensureIdentity(userId) {
  const existing = await getIdentity(userId);
  if (existing) return { ...existing, created: false };

  const [profile] = await db
    .select({ username: platformProfiles.username })
    .from(platformProfiles)
    .where(eq(platformProfiles.userId, userId))
    .limit(1);
  const username =
    profile?.username || `user_${String(userId).replace(/-/g, "").slice(0, 8)}`;
  const email = bridgeEmailFor(userId);
  const password = randomBytes(24).toString("base64url");

  const created = await stoatFetch("/auth/account/create", {
    method: "POST",
    body: { email, password },
  });
  if (!created.ok) {
    logger.warn("[Stoat] account create failed:", created.status, JSON.stringify(created.data).slice(0, 200));
    const err = new Error("Chat account creation failed. Try again later.");
    err.code = "STOAT_CREATE_FAILED";
    throw err;
  }
  // Upstream returns the user id at data.id (Revolt compat: result._id/id).
  const stoatUserId = created.data?.id || created.data?._id || created.data?.user?.id;
  if (!stoatUserId) {
    const err = new Error("Chat service answered unexpectedly. Try again later.");
    err.code = "STOAT_BAD_RESPONSE";
    throw err;
  }

  await setSecret(VAULT_SHOP, vaultKeyFor(userId), password, userId);
  const [row] = await db
    .insert(stoatIdentities)
    .values({ userId, stoatUserId: String(stoatUserId), stoatUsername: username, stoatEmail: email })
    .onConflictDoNothing({ target: [stoatIdentities.userId] })
    .returning();
  return {
    stoatUserId: row?.stoatUserId || String(stoatUserId),
    stoatUsername: username,
    created: true,
  };
}

/**
 * Fresh Stoat session for the linked user (token the web client uses
 * against /api + /ws). Throws NOT_LINKED when ensureIdentity ran never.
 */
export async function createSession(userId) {
  const [row] = await db
    .select()
    .from(stoatIdentities)
    .where(eq(stoatIdentities.userId, userId))
    .limit(1);
  if (!row) {
    const err = new Error("Chat account not linked yet.");
    err.code = "NOT_LINKED";
    throw err;
  }
  const password = await revealSecret(VAULT_SHOP, vaultKeyFor(userId), userId);
  const login = await stoatFetch("/auth/session/login", {
    method: "POST",
    body: { email: row.stoatEmail, password, friendly_name: "artemify-web" },
  });
  if (!login.ok) {
    logger.warn("[Stoat] session login failed:", login.status);
    const err = new Error("Chat login failed. Try again later.");
    err.code = "STOAT_LOGIN_FAILED";
    throw err;
  }
  return {
    token: login.data?.token,
    stoatUserId: row.stoatUserId,
  };
}
