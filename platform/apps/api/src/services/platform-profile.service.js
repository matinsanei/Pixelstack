// src/services/platform-profile.service.js
//
// Platform-wide social identity (Phase 0). Usernames are GLOBAL (one human,
// one handle) — unlike users rows which are per-shop (migration 0027).
//
// Rules: 3-40 chars, [a-z0-9._-], must start AND end alphanumeric, stored
// lowercase. The DB CHECK in migration 0037 mirrors USERNAME_RE exactly —
// keep them in sync.

import { eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { platformProfiles } from "../db/schema.js";

export const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{1,38}[a-z0-9]$/;

// Path/route collisions on the apex social surface + impersonation shields.
// Compared AFTER lowercasing.
const RESERVED = new Set(
  [
    "admin", "administrator", "support", "help", "api", "auth", "login",
    "signup", "register", "logout", "dashboard", "explore", "search",
    "messages", "message", "chat", "feed", "post", "posts", "shop", "shops",
    "store", "stores", "product", "products", "cart", "checkout", "payment",
    "blog", "faq", "about", "terms", "privacy", "support", "contact",
    "settings", "profile", "profiles", "account", "accounts", "user",
    "users", "me", "you", "official", "verified", "pixelstack", "artemis",
    "artemify", "finaco", "ghaem", "system", "null", "undefined", "root",
    "webmaster", "security", "abuse", "legal", "privacy", "terms",
  ].map((s) => s.toLowerCase()),
);

/** Normalize raw input → lowercase handle, or throw with a user-safe reason. */
export function normalizeUsername(raw) {
  const username = String(raw || "").trim().toLowerCase();
  if (!USERNAME_RE.test(username)) {
    throw new Error(
      "Username must be 3-40 characters: letters, numbers, dot, underscore or dash — starting and ending with a letter or number.",
    );
  }
  if (RESERVED.has(username)) {
    throw new Error("This username is reserved. Pick another one.");
  }
  return username;
}

export function isReservedUsername(raw) {
  return RESERVED.has(String(raw || "").trim().toLowerCase());
}

function toPublic(row) {
  if (!row) return null;
  return {
    username: row.username,
    displayName: row.displayName || row.username,
    avatarUrl: row.avatarUrl || null,
    bio: row.bio || null,
    // Public card carries the derived age only — never the raw birth date.
    age: calcAge(row.birthDate ?? null),
  };
}

/**
 * Whole-years age from a DATE/DATETIME-ish birth value (YYYY-MM-DD string,
 * Date, or null). Null in → null out. Pure — unit-tested.
 */
export function calcAge(birth, now = new Date()) {
  if (!birth) return null;
  const b = birth instanceof Date ? birth : new Date(String(birth));
  if (Number.isNaN(b.getTime())) return null;
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age -= 1;
  return age < 0 || age > 150 ? null : age;
}

/** Handle-change cooldown: 30 days between changes (anti-squatting). */
export const USERNAME_CHANGE_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Pure cooldown check. `changedAt` is the stored username_changed_at
 * (Date|string|null — null = never changed → allowed). Returns
 * { allowed } or { allowed:false, retryAfterDays }.
 */
export function usernameChangeStatus(changedAt, now = new Date()) {
  if (!changedAt) return { allowed: true };
  const last = changedAt instanceof Date ? changedAt : new Date(changedAt);
  if (Number.isNaN(last.getTime())) return { allowed: true };
  const elapsed = now.getTime() - last.getTime();
  if (elapsed >= USERNAME_CHANGE_COOLDOWN_MS) return { allowed: true };
  const retryAfterDays = Math.max(
    1,
    Math.ceil((USERNAME_CHANGE_COOLDOWN_MS - elapsed) / (24 * 60 * 60 * 1000)),
  );
  return { allowed: false, retryAfterDays };
}

/** Own profile (includes userId for the owner). */
export async function getOwnProfile(userId) {
  const rows = await db
    .select()
    .from(platformProfiles)
    .where(eq(platformProfiles.userId, userId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return { ...toPublic(row), userId: row.userId };
}

/** Public profile card by handle. Null when unknown. */
export async function getPublicProfile(username) {
  const clean = String(username || "").trim().toLowerCase();
  if (!clean) return null;
  const rows = await db
    .select()
    .from(platformProfiles)
    .where(eq(platformProfiles.username, clean))
    .limit(1);
  return toPublic(rows[0]);
}

/**
 * Claim a handle for a hub user. One profile per user (second claim throws
 * 409). Race-safe: callers must translate unique violations to 409 —
 * claimProfile does that itself and returns { profile, created }.
 */
export async function claimProfile(userId, rawUsername, { displayName } = {}) {
  const username = normalizeUsername(rawUsername);
  const existing = await getOwnProfile(userId);
  if (existing) {
    const err = new Error("You already have a username. Contact support to change it.");
    err.code = "ALREADY_CLAIMED";
    throw err;
  }
  try {
    const rows = await db
      .insert(platformProfiles)
      .values({
        userId,
        username,
        displayName: (displayName || "").trim().slice(0, 120) || null,
      })
      .returning();
    return { profile: { ...toPublic(rows[0]), userId }, created: true };
  } catch (err) {
    // Lost the race on the UNIQUE index (same handle, concurrent claims).
    if (err?.code === "23505") {
      const taken = new Error("This username is taken. Try another one.");
      taken.code = "TAKEN";
      throw taken;
    }
    throw err;
  }
}

/**
 * Change the handle of a user that ALREADY has one (settings flow — the
 * claim flow stays one-shot via claimProfile). Same atomic guard as claim:
 * the UNIQUE index decides under race (23505 → TAKEN). Enforces the 30-day
 * cooldown (429 COOLDOWN with retryAfterDays); changing to the current
 * handle is a 400 SAME_USERNAME no-op.
 */
export async function changeUsername(userId, rawUsername, now = new Date()) {
  const username = normalizeUsername(rawUsername);
  const existing = await getOwnProfile(userId);
  if (!existing) {
    const err = new Error("Claim a username first.");
    err.code = "NO_PROFILE";
    throw err;
  }
  if (existing.username === username) {
    const err = new Error("This is already your username.");
    err.code = "SAME_USERNAME";
    throw err;
  }
  const rows = await db
    .select({ usernameChangedAt: platformProfiles.usernameChangedAt })
    .from(platformProfiles)
    .where(eq(platformProfiles.userId, userId))
    .limit(1);
  const status = usernameChangeStatus(rows[0]?.usernameChangedAt ?? null, now);
  if (!status.allowed) {
    const err = new Error(
      `You can change your username again in ${status.retryAfterDays} day(s).`,
    );
    err.code = "COOLDOWN";
    err.retryAfterDays = status.retryAfterDays;
    throw err;
  }
  try {
    const updated = await db
      .update(platformProfiles)
      .set({ username, usernameChangedAt: now })
      .where(eq(platformProfiles.userId, userId))
      .returning();
    return { profile: { ...toPublic(updated[0]), userId }, changed: true };
  } catch (err) {
    if (err?.code === "23505") {
      const taken = new Error("This username is taken. Try another one.");
      taken.code = "TAKEN";
      throw taken;
    }
    throw err;
  }
}

/**
 * Best-effort cleanup of a raw string into a valid handle. Returns the
 * handle or null when nothing usable remains (too short, reserved, empty).
 * Never throws — used for automatic derivation, not user input.
 */
export function sanitizeHandleCandidate(raw) {
  let s = String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
  s = s
    .replace(/^[._-]+/, "")
    .replace(/[._-]+$/, "")
    .slice(0, 40);
  if (s.length < 3) return null;
  if (!USERNAME_RE.test(s)) return null;
  if (RESERVED.has(s)) return null;
  return s;
}

/**
 * Handle-claim gate helper: READ-ONLY by design.
 *
 * Previously this lazily auto-provisioned a derived handle (email prefix or
 * `user-<rand>`) on first sight. That silently bypassed the mandatory
 * username-selection flow — a Gmail user opening the feed would own a random
 * handle without ever choosing one. Since handles are user-visible identity,
 * auto-assignment is wrong: this now returns the existing profile or null,
 * and callers route null → the /complete-profile claim UI.
 *
 * Race-safety lives in claimProfile (UNIQUE indexes), not here.
 */
export async function ensurePlatformProfile(userId) {
  if (!userId) return null;
  return getOwnProfile(userId);
}

// NOTE: the lazy auto-provisioning implementation was intentionally removed
// (mandatory handle selection). sanitizeHandleCandidate above is kept for
// future suggestion features — it is pure and creates nothing.
