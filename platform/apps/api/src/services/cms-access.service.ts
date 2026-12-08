// src/services/cms-access.service.ts
//
// Per-shop CMS login on PAYLOAD (multi-tenant plugin) — Strapi is out.
//
// Model: one Payload TENANT per shop (slug, domain, plan, ownerInfo,
// saleorConfig.channelSlug) + one Payload USER (the applicant's email,
// role tenant-admin, tenants[] membership). Login is Payload-native
// (email + password at cms.artemify.cloud/admin) — NO Authelia in front
// of /admin anymore, NO LDAP in this path. Tenant isolation is enforced
// by the plugin + access rules (a tenant-admin only ever sees their own
// tenant's documents).
//
// Provisioning uses the SERVICE ACCOUNT (PAYLOAD_SERVICE_EMAIL/PASSWORD —
// must be role super-admin, server env) over REST. Passwords live in TWO
// places only: Payload (bcrypt) and the shop vault (CMS_ADMIN_PASSWORD,
// AES-256-GCM) for panel reveal. Plaintext is returned ONCE and never
// logged.

import axios from "axios";
import crypto from "crypto";
import { setSecret } from "./shop-secrets.service.js";
import { logger } from "../utils/logger.js";

export const CMS_PASSWORD_KEY = "CMS_ADMIN_PASSWORD";

const PAYLOAD_URL = process.env.PAYLOAD_CMS_URL || "http://payload-cms:3000";

let cachedToken: string | null = null;
let tokenExpiresAt = 0;

async function serviceToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) return cachedToken;
  const email = process.env.PAYLOAD_SERVICE_EMAIL || "";
  const password = process.env.PAYLOAD_SERVICE_PASSWORD || "";
  if (!email || !password) {
    throw new Error(
      "PAYLOAD_SERVICE_EMAIL/PASSWORD not configured — CMS provisioning unavailable. " +
        "Create a super-admin service user in Payload and set both envs.",
    );
  }
  const res = await axios.post(
    `${PAYLOAD_URL}/api/users/login`,
    { email, password },
    { timeout: 10_000 },
  );
  const token = res.data?.token;
  if (!token) throw new Error("Payload service login returned no token (is the account super-admin?).");
  cachedToken = token;
  tokenExpiresAt = (res.data?.exp || 0) * 1000 || Date.now() + 30 * 60_000;
  return token;
}

async function api<T>(method: "get" | "post" | "patch", path: string, data?: unknown, params?: unknown): Promise<T> {
  const doCall = async (token: string) =>
    axios.request<T>({
      method,
      url: `${PAYLOAD_URL}${path}`,
      data,
      params,
      timeout: 15_000,
      headers: { Authorization: `JWT ${token}` },
    }).then((r) => r.data);
  try {
    return await doCall(await serviceToken());
  } catch (error: any) {
    if (error?.response?.status === 401) {
      cachedToken = null;
      return doCall(await serviceToken());
    }
    const detail = error?.response?.data?.errors?.[0]?.message || error?.message || "Payload request failed";
    throw new Error(`Payload ${method.toUpperCase()} ${path}: ${detail}`);
  }
}

/** Hub plan slug → Payload tenant plan value. */
export function payloadPlanFor(hubPlan: string | null | undefined): string {
  switch ((hubPlan || "").toLowerCase()) {
    case "free": return "free";
    case "growth": return "pro";
    case "business": return "enterprise";
    case "starter":
    default: return "startup";
  }
}

/** POST /api/tenants body (pure — unit-tested). */
export function tenantPayload(input: {
  slug: string;
  name: string;
  domain?: string | null;
  plan?: string | null;
  email?: string | null;
  phone?: string | null;
}): Record<string, unknown> {
  return {
    name: input.name,
    slug: input.slug,
    ...(input.domain ? { domain: input.domain } : {}),
    plan: payloadPlanFor(input.plan),
    isActive: true,
    ownerInfo: {
      companyName: input.name,
      ...(input.phone ? { phone: input.phone } : {}),
      ...(input.email ? { email: input.email } : {}),
    },
    saleorConfig: { channelSlug: `${input.slug}-channel` },
  };
}

/** POST /api/users body for a tenant-admin (pure — unit-tested). */
export function tenantAdminPayload(email: string, password: string, tenantId: string | number): Record<string, unknown> {
  return {
    email: email.toLowerCase(),
    password,
    role: "tenant-admin",
    tenants: [{ tenant: tenantId }],
  };
}

function randomPassword(): string {
  return crypto.randomBytes(16).toString("hex");
}

async function findTenantBySlug(slug: string): Promise<any | null> {
  const data = await api<any>("get", "/api/tenants", undefined, {
    "where[slug][equals]": slug,
    limit: 1,
  });
  return data?.docs?.[0] || null;
}

/** Does a Payload login exist for this email (no password touch)? */
export async function payloadUserExists(email: string): Promise<boolean> {
  return (await findUserByEmail(email)) !== null;
}

async function findUserByEmail(email: string): Promise<any | null> {
  const data = await api<any>("get", "/api/users", undefined, {
    "where[email][equals]": email.toLowerCase(),
    limit: 1,
  });
  return data?.docs?.[0] || null;
}

export interface CmsLogin {
  /** Payload login email (= applicant email). */
  username: string;
  tenantId: string | number;
  /** Present ONLY on create/rotate — copy once, then reveal via vault. */
  password?: string;
  created: boolean;
}

/**
 * Ensure tenant + tenant-admin user. Idempotent: existing tenant is reused
 * (domain/plan refreshed), existing users keep their password unless
 * rotate=true. Throws with actionable messages (service creds, 403s).
 */
export async function ensureCmsLogin(
  slug: string,
  email: string,
  displayName?: string,
  rotate = false,
  opts: { domain?: string | null; plan?: string | null; phone?: string | null } = {},
): Promise<CmsLogin> {
  const clean = String(slug || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{3,40}$/.test(clean)) throw new Error(`Invalid shop slug '${slug}'.`);
  const loginEmail = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(loginEmail)) throw new Error("Invalid owner email.");

  let tenant = await findTenantBySlug(clean);
  if (!tenant) {
    tenant = await api<any>("post", "/api/tenants", tenantPayload({
      slug: clean,
      name: displayName || clean,
      domain: opts.domain,
      plan: opts.plan,
      email: loginEmail,
      phone: opts.phone,
    }));
    logger.info(`[CMS] Tenant created for '${clean}' (id=${tenant.id})`);
  } else {
    await api("patch", `/api/tenants/${tenant.id}`, {
      name: displayName || tenant.name,
      ...(opts.domain !== undefined ? { domain: opts.domain } : {}),
      ...(opts.plan ? { plan: payloadPlanFor(opts.plan) } : {}),
    }).catch(() => {});
  }

  const existing = await findUserByEmail(loginEmail);
  if (existing && !rotate) {
    // Ensure membership (user may predate the tenant).
    const ids: Array<string | number> = Array.isArray(existing.tenants)
      ? existing.tenants.map((m: any) => (typeof m?.tenant === "object" ? m.tenant?.id : m?.tenant)).filter(Boolean)
      : [];
    if (!ids.includes(tenant.id)) {
      await api("patch", `/api/users/${existing.id}`, {
        tenants: [...existing.tenants, { tenant: tenant.id }],
      }).catch(() => {});
    }
    logger.info(`[CMS] Login exists for '${clean}' (${loginEmail}) — membership ensured, password untouched`);
    return { username: loginEmail, tenantId: tenant.id, created: false };
  }

  const password = randomPassword();
  if (!existing) {
    await api("post", "/api/users", tenantAdminPayload(loginEmail, password, tenant.id));
  } else {
    await api("patch", `/api/users/${existing.id}`, { password });
  }
  // Vault mirror (owner reveals from the panel; actor=null = system).
  await setSecret(clean, CMS_PASSWORD_KEY, password, null);
  logger.info(`[CMS] Login ${existing ? "rotated" : "created"} for '${clean}' (${loginEmail})`);
  return { username: loginEmail, tenantId: tenant.id, password, created: !existing };
}

/**
 * Owner-chosen password (panel "change password"). The slug pins WHICH
 * shop's vault mirrors it (one email may own many shops — first-tenant
 * guessing would sync the wrong vault). Membership is verified first.
 */
export async function setCmsPassword(
  slug: string,
  email: string,
  newPassword: string,
): Promise<{ username: string }> {
  const clean = String(slug || "").trim().toLowerCase();
  const loginEmail = String(email || "").trim().toLowerCase();
  if (typeof newPassword !== "string" || newPassword.length < 10 || newPassword.length > 200) {
    throw new Error("Password must be 10-200 characters.");
  }
  // One-click UX: missing tenant/user are provisioned on demand with the
  // CHOSEN password (instead of forcing create-first-then-change).
  let tenant = await findTenantBySlug(clean);
  if (!tenant) {
    tenant = await api<any>("post", "/api/tenants", tenantPayload({
      slug: clean,
      name: clean,
      email: loginEmail,
    }));
    logger.info(`[CMS] Tenant auto-created for '${clean}' (id=${tenant.id})`);
  }
  const existing = await findUserByEmail(loginEmail);
  if (!existing) {
    await api("post", "/api/users", tenantAdminPayload(loginEmail, newPassword, tenant.id));
    const { setSecret } = await import("./shop-secrets.service.js");
    await setSecret(clean, CMS_PASSWORD_KEY, newPassword, null);
    logger.info(`[CMS] Login auto-created for '${clean}' (${loginEmail})`);
    return { username: loginEmail };
  }
  const ids: Array<string | number> = Array.isArray(existing.tenants)
    ? existing.tenants.map((m: any) => (typeof m?.tenant === "object" ? m.tenant?.id : m?.tenant)).filter(Boolean)
    : [];
  if (!ids.includes(tenant.id)) throw new Error("This login has no access to that shop.");
  await api("patch", `/api/users/${existing.id}`, { password: newPassword });
  const { setSecret } = await import("./shop-secrets.service.js");
  await setSecret(clean, CMS_PASSWORD_KEY, newPassword, null);
  logger.info(`[CMS] Password changed for '${loginEmail}' in '${clean}'`);
  return { username: loginEmail };
}
