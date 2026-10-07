// src/services/cms-access.service.ts
//
// Per-shop CMS login (Strapi admin sits behind Authelia → LDAP).
//
// Model: one LDAP user per shop (`shop-<slug>`), member of the `cms-editors`
// group. Authelia grants cms.artemify.cloud to that group (see the rule
// snippet in TENANT-OPS-RUNBOOK §10 — applied on the server, root-owned
// file). Passwords live in TWO places only: LLDAP (the authority) and the
// shop vault (CMS_ADMIN_PASSWORD, AES-256-GCM) so the owner can reveal it
// from the hub panel. Plaintext is returned ONCE at creation/rotation and
// never logged, never stored elsewhere.
//
// Honest limitation (documented, not hidden): Strapi itself is SHARED —
// every cms-editor sees all shops' content in the admin UI. True per-shop
// CMS isolation means a Strapi per shop (a bigger project). The group gate
// keeps platform internals (admin panel, minio, lldap, traefik…) closed:
// those stay `group:admins`.

import crypto from "crypto";
import {
  lldapAddUserToGroup,
  lldapCreateUser,
  lldapEnsureGroup,
  lldapGetUser,
  lldapSetPassword,
} from "./lldap-client.js";
import { setSecret } from "./shop-secrets.service.js";
import { logger } from "../utils/logger.js";

export const CMS_EDITORS_GROUP = "cms-editors";
export const CMS_PASSWORD_KEY = "CMS_ADMIN_PASSWORD";

export function cmsUsername(slug: string): string {
  return `shop-${String(slug || "").trim().toLowerCase()}`;
}

function randomPassword(): string {
  return crypto.randomBytes(16).toString("hex");
}

export interface CmsLogin {
  username: string;
  /** Present ONLY on create/rotate — copy once, then reveal via vault. */
  password?: string;
  created: boolean;
}

/**
 * Ensure the shop's CMS login exists and is grouped. Idempotent: existing
 * users keep their password (returns no plaintext); pass rotate=true to
 * force a new one. Throws when LLDAP is unreachable — callers decide
 * fatal vs degraded.
 */
export async function ensureCmsLogin(
  slug: string,
  email: string,
  displayName?: string,
  rotate = false,
): Promise<CmsLogin> {
  const clean = String(slug || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{3,40}$/.test(clean)) throw new Error(`Invalid shop slug '${slug}'.`);
  const username = cmsUsername(clean);

  const group = await lldapEnsureGroup(CMS_EDITORS_GROUP);
  const existing = await lldapGetUser(username).catch(() => null);

  if (existing && !rotate) {
    await lldapAddUserToGroup(username, group.id).catch(() => {});
    logger.info(`[CMS] Login exists for '${clean}' (${username}) — grouped, password untouched`);
    return { username, created: false };
  }

  const password = randomPassword();
  if (!existing) {
    await lldapCreateUser({
      id: username,
      email: String(email || "").toLowerCase() || undefined,
      displayName: displayName || clean,
    });
  }
  await lldapSetPassword(username, password);
  await lldapAddUserToGroup(username, group.id).catch(() => {});
  // Vault mirror (owner reveals from the panel; actor=null = system).
  await setSecret(clean, CMS_PASSWORD_KEY, password, null);
  logger.info(`[CMS] Login ${existing ? "rotated" : "created"} for '${clean}' (${username})`);
  return { username, password, created: !existing };
}

/** Owner-chosen password (panel "change password"). Syncs LDAP + vault. */
export async function setCmsPassword(slug: string, newPassword: string): Promise<{ username: string }> {
  const clean = String(slug || "").trim().toLowerCase();
  if (typeof newPassword !== "string" || newPassword.length < 10 || newPassword.length > 200) {
    throw new Error("Password must be 10-200 characters.");
  }
  const username = cmsUsername(clean);
  const existing = await lldapGetUser(username).catch(() => null);
  if (!existing) throw new Error("CMS login does not exist yet — create it first.");
  await lldapSetPassword(username, newPassword);
  await setSecret(clean, CMS_PASSWORD_KEY, newPassword, null);
  logger.info(`[CMS] Password changed for '${clean}' (${username})`);
  return { username };
}
