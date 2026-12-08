/**
 * @fileoverview Owner identity + roles for Artemis multitenancy.
 * @module middleware/identity
 *
 * Source of truth for WHO is calling:
 *  - production: Authelia forward-auth headers (Remote-User / Remote-Groups /
 *    Remote-Email), trusted only from private/loopback peers (Traefik).
 *  - dev / service keys: fall back to legacy behavior.
 *
 * Owner id is the STABLE, cross-service identifier: the user's email
 * (lowercased). Authelia's users_filter accepts uid OR mail, and hub users
 * log in with their hub email — Remote-User may carry the LLDAP uid
 * (sanitized), so prefer Remote-Email when present.
 *
 * Roles come from LLDAP groups: `admins`/`lldap_admin` → admin (sees the
 * admin dashboard, manages grants/keys for others), `clients` → user.
 * The two populations must stay disjoint (never add clients to admins).
 */

import { createHmac, timingSafeEqual } from 'crypto';
import type { Request, Response, NextFunction } from 'express';

export type OwnerRole = 'admin' | 'user';

export interface OwnerIdentity {
  /** Stable owner id (email, lowercased) — used as DB owner everywhere. */
  id: string;
  email: string;
  user: string;
  groups: string[];
  role: OwnerRole;
  via: 'dev' | 'api-key' | 'authelia' | 'sso' | 'legacy';
}

declare global {
  namespace Express {
    interface Request {
      owner?: OwnerIdentity;
    }
  }
}

const ADMIN_GROUPS = new Set(['admins', 'lldap_admin']);

export function roleOf(groups: string[]): OwnerRole {
  return groups.some((g) => ADMIN_GROUPS.has(g)) ? 'admin' : 'user';
}

function cleanEmail(v: unknown): string {
  const s = String(v || '').trim().toLowerCase();
  return s.includes('@') ? s : '';
}

/**
 * Parse identity from Authelia edge headers. Returns null when absent.
 * Peer-trust is enforced by the caller (aiAccess / routes), not here.
 */
export function parseEdgeIdentity(req: Request): OwnerIdentity | null {
  const user = (req.headers['remote-user'] || '').toString().trim();
  if (!user) return null;
  const groups = (req.headers['remote-groups'] || '')
    .toString()
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean);
  const email = cleanEmail(req.headers['remote-email']) || (user.includes('@') ? user.toLowerCase() : `${user}@local`);
  return { id: email, email, user, groups, role: roleOf(groups), via: 'authelia' };
}

/**
 * Owner for scoping DB rows. Strict contexts (AI, admin, chats) guarantee
 * identity via aiAccess first; open contexts (plugin registry reads) fall
 * back to the legacy shared owner so server-side/unauthenticated flows
 * keep working exactly as before.
 */
export function ownerOf(req: Request): string {
  if (req.owner) return req.owner.id;
  const edge = parseEdgeIdentity(req);
  if (edge) return edge.id;
  return 'admin';
}

// ---------------- Owner assertion (service BFF → real user identity) ----------------
// The web BFF authenticates with the shared service key but must act ON
// BEHALF of a concrete storefront user. It sends `x-assert-owner` =
// `${email}.${hmacSHA256(email, HUB_SSO_SECRET)}` — the same shared secret
// that protects the hub SSO ticket hop (see ai.routes.ts for the contract).
// HMAC defeats header spoofing behind the edge; asserted identities are
// ALWAYS scoped as plain 'user' so they can never touch admin surfaces.
export function parseOwnerAssertion(req: Request): string | null {
  const secret = process.env.HUB_SSO_SECRET;
  if (!secret) return null;
  const raw = String(req.headers['x-assert-owner'] || '');
  const dot = raw.lastIndexOf('.');
  if (dot <= 0) return null;
  const email = raw.slice(0, dot).toLowerCase().trim();
  const sig = raw.slice(dot + 1);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !/^[0-9a-f]{64}$/.test(sig)) return null;
  const expected = createHmac('sha256', secret).update(email).digest('hex');
  if (expected.length !== sig.length) return null;
  // Constant-time compare (timing-safe).
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return null;
  return email;
}

/**
 * Owner resolution for routes reachable with a service key (no SSO cookie,
 * e.g. the web BFF calling AI session routes). Asserted identity wins and
 * is materialized onto req.owner; otherwise the plain ownerOf order applies.
 */
export function ownerOfAsserted(req: Request): string {
  const asserted = parseOwnerAssertion(req);
  if (asserted) {
    req.owner = { id: asserted, email: asserted, user: asserted, groups: [], role: 'user', via: 'api-key' };
    return asserted;
  }
  return ownerOf(req);
}

export function isAdmin(req: Request): boolean {
  if (req.owner) return req.owner.role === 'admin';
  if (req.aiIdentity) {
    const g = req.aiIdentity.groups || [];
    if (req.aiIdentity.via === 'dev') return true;
    return g.some((x) => ADMIN_GROUPS.has(x));
  }
  const edge = parseEdgeIdentity(req);
  return edge?.role === 'admin';
}

/** Admin-only gate (after aiAccess or standalone). */
export function requireRoleAdmin(req: Request, res: Response, next: NextFunction) {
  if (isAdmin(req)) {
    if (!req.owner) {
      const edge = parseEdgeIdentity(req);
      req.owner = edge ?? { id: 'admin', email: 'admin@local', user: 'admin', groups: ['admins'], role: 'admin', via: 'legacy' };
    }
    return next();
  }
  res.status(403).json({ error: 'Admin role required.', code: 'AI_FORBIDDEN' });
}
