// src/services/shop-recovery.service.ts
//
// Shop account recovery (hub-managed):
//   1. FIRST USER — the applicant creates the shop-local account row from the
//      hub page (same email as their hub account) and sets its password.
//      Required because shop login resolves accounts PER SHOP: the hub row
//      (shop_id='hub') can never authenticate on the shop, even with an
//      owner membership. Without this step the owner grant is a dead key.
//   2. RECOVERY TOKEN — single-use, shown ONCE, stored as sha256. Redeeming
//      it with a new password resets the shop-local password (the "I lost
//      access to my shop admin" path). 7-day expiry, burn-on-use.

import crypto from "crypto";
import { and, eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { shopMembers, shopRecoveryTokens, users } from "../db/schema.js";
import { hashPassword } from "./auth-orchestrator/helpers.js";
import { logger } from "../utils/logger.js";

const TOKEN_BYTES = 32;
const RECOVERY_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function sha256(raw: string): string {
  return crypto.createHash("sha256").update(raw, "utf8").digest("hex");
}

function strongPassword(password: string): void {
  if (typeof password !== "string" || password.length < 10 || password.length > 200) {
    throw new Error("Password must be 10-200 characters.");
  }
}

export interface FirstUserResult {
  userId: string;
  created: boolean;
}

/**
 * Create (or adopt) the shop-local account for the applicant's email and set
 * its password. Caller MUST have verified: hub session email == email, and
 * the caller owns the application for `shopId`. Idempotent: re-running with
 * an existing row just resets the password (same role outcome).
 */
export async function createFirstUser(
  shopId: string,
  email: string,
  password: string,
): Promise<FirstUserResult> {
  const normalized = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized)) throw new Error("Invalid email.");
  strongPassword(password);

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, normalized), eq(users.shopId, shopId)))
    .limit(1);

  const passwordHash = await hashPassword(password);
  if (existing) {
    await db.update(users).set({ passwordHash }).where(eq(users.id, existing.id));
    await db
      .insert(shopMembers)
      .values({ userId: existing.id, shopId, role: "owner" })
      .onConflictDoNothing();
    logger.info(`[Recovery] First-user adopted existing row ${existing.id} as owner of '${shopId}'`);
    return { userId: existing.id, created: false };
  }

  const [row] = await db
    .insert(users)
    .values({
      email: normalized,
      passwordHash,
      isActive: true,
      isVerified: true,
      role: "customer",
      metadata: {},
      shopId,
    })
    .returning({ id: users.id });
  if (!row) throw new Error("Failed to create shop account.");
  await db
    .insert(shopMembers)
    .values({ userId: row.id, shopId, role: "owner" })
    .onConflictDoNothing();
  logger.info(`[Recovery] First-user created ${row.id} as owner of '${shopId}'`);
  return { userId: row.id, created: true };
}

/** Issue a single-use recovery token for a shop-local user. Returns PLAINTEXT ONCE. */
export async function issueRecoveryToken(
  shopId: string,
  userId: string,
): Promise<{ token: string; expiresAt: Date }> {
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.shopId, shopId)))
    .limit(1);
  if (!user) throw new Error("User not found in this shop.");
  const token = crypto.randomBytes(TOKEN_BYTES).toString("hex");
  const expiresAt = new Date(Date.now() + RECOVERY_TTL_MS);
  await db.insert(shopRecoveryTokens).values({
    shopId,
    userId: user.id,
    tokenHash: sha256(token),
    expiresAt,
  });
  logger.info(`[Recovery] Token issued for user ${user.id} in '${shopId}' (7d, single-use)`);
  return { token, expiresAt };
}

/** Redeem a recovery token + set a new password. Burns the token either way. */
export async function redeemRecoveryToken(
  shopId: string,
  token: string,
  newPassword: string,
): Promise<{ userId: string }> {
  strongPassword(newPassword);
  const hash = sha256(String(token || ""));
  const [row] = await db
    .select()
    .from(shopRecoveryTokens)
    .where(and(eq(shopRecoveryTokens.shopId, shopId), eq(shopRecoveryTokens.tokenHash, hash)))
    .limit(1);
  if (!row) throw new Error("Invalid recovery token.");
  // Burn first (no double-spend even if the update below fails).
  await db
    .update(shopRecoveryTokens)
    .set({ used: true })
    .where(eq(shopRecoveryTokens.id, row.id));
  if (row.used) throw new Error("Recovery token already used.");
  if (row.expiresAt.getTime() < Date.now()) throw new Error("Recovery token expired.");

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, row.userId), eq(users.shopId, shopId)))
    .limit(1);
  if (!user) throw new Error("User not found in this shop.");
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(newPassword) })
    .where(eq(users.id, user.id));
  logger.info(`[Recovery] Token redeemed for user ${user.id} in '${shopId}'`);
  return { userId: user.id };
}

/**
 * Grant OWNER of a shop to a hub account by email (best-effort, never
 * throws). Shared by the approve route and the auto-provision engine.
 */
export async function grantOwnerByEmail(slug: string, contactEmail: string): Promise<void> {
  try {
    const [hubUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, String(contactEmail || "").toLowerCase()), eq(users.shopId, "hub")))
      .limit(1);
    if (!hubUser) {
      logger.info(`[Hub] No hub account for ${contactEmail} — owner grant skipped (they can sign up, then be added).`);
      return;
    }
    await db
      .insert(shopMembers)
      .values({ userId: hubUser.id, shopId: slug, role: "owner" })
      .onConflictDoNothing();
    logger.info(`[Hub] Granted owner of '${slug}' to hub user ${hubUser.id}`);
  } catch (error: any) {
    logger.warn(`[Hub] Owner grant failed for '${slug}': ${error?.message || error}`);
  }
}

/**
 * Owner-or-admin gate for secret/token management (managers can operate the
 * shop but must never see keys). Platform admins bypass in routes.
 */
export async function isShopOwnerOrAdmin(userId: string, shopId: string): Promise<boolean> {
  const [m] = await db
    .select({ role: shopMembers.role })
    .from(shopMembers)
    .where(and(eq(shopMembers.userId, userId), eq(shopMembers.shopId, shopId)))
    .limit(1);
  return !!m && (m.role === "owner" || m.role === "admin");
}
