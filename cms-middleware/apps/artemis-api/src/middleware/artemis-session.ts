/**
 * @fileoverview Artemis browser sessions (Authelia replacement).
 * @module middleware/artemis-session
 *
 * Zero-friction SSO: the hub mints a short-lived HMAC ticket, the browser
 * presents it once at GET /auth/sso, and walks away with a signed session
 * cookie. No login screens, no passwords on this side.
 *
 * - Ticket: base64url(payload).base64url(HMAC_SHA256, HUB_SSO_SECRET),
 *   payload {v, app:'artemis', email, role, iat, exp(+120s), jti}.
 *   Single-use enforced with an in-memory nonce cache (single instance).
 * - Session cookie `artemis_session`: base64url(payload).sig signed with
 *   ARTEMIS_SESSION_SECRET, 24h expiry. Host-only, HttpOnly, Secure, Lax.
 * - Roles come from the hub (platform admins stay admins). LLDAP is out
 *   of this path entirely.
 */

import type { Request, Response, NextFunction } from 'express';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import type { OwnerRole } from './identity.js';

export interface ArtemisSession {
  email: string;
  role: OwnerRole;
  exp: number;
}

declare global {
  namespace Express {
    interface Request {
      artemisSession?: ArtemisSession;
    }
  }
}

const COOKIE = 'artemis_session';
const SESSION_TTL_S = 24 * 3600;

function ssoSecret(): string {
  const s = (process.env.HUB_SSO_SECRET || '').trim();
  if (!s) throw new Error('HUB_SSO_SECRET not configured');
  return s;
}

function sessionSecret(): string {
  const s = (process.env.ARTEMIS_SESSION_SECRET || '').trim();
  if (!s) throw new Error('ARTEMIS_SESSION_SECRET not configured');
  return s;
}

function b64uDecode(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

/** Minimal cookie parsing (no extra dep — splits the Cookie header). */
function getCookie(req: Request, name: string): string {
  const direct = (req as any).cookies?.[name];
  if (direct) return String(direct);
  const header = (req.headers.cookie || '').toString();
  if (!header) return '';
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return '';
}

// Nonce replay cache (jti → exp). Swept opportunistically.
const seenNonces = new Map<string, number>();
function rememberNonce(jti: string, exp: number): boolean {
  const now = Math.floor(Date.now() / 1000);
  if (seenNonces.size > 5000) {
    for (const [k, e] of seenNonces) if (e < now) seenNonces.delete(k);
  }
  if (seenNonces.has(jti)) return false;
  seenNonces.set(jti, exp);
  return true;
}

export interface SsoTicket {
  v: number;
  app: string;
  email: string;
  role: OwnerRole;
  iat: number;
  exp: number;
  jti: string;
}

/** Verify a hub ticket. Returns payload or null (expired/replayed/forged). */
export function verifyTicket(ticket: string): SsoTicket | null {
  try {
    const parts = String(ticket || '').split('.');
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const expect = createHmac('sha256', ssoSecret()).update(body).digest();
    const got = b64uDecode(sig);
    if (expect.length !== got.length || !timingSafeEqual(expect, got)) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SsoTicket;
    if (payload.v !== 1 || payload.app !== 'artemis') return null;
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now || !payload.iat || payload.iat > now + 30) return null;
    if (!payload.email?.includes('@') || !payload.jti) return null;
    if (!rememberNonce(`t:${payload.jti}`, payload.exp)) return null;
    return { ...payload, email: payload.email.toLowerCase(), role: payload.role === 'admin' ? 'admin' : 'user' };
  } catch {
    return null;
  }
}

export function mintSession(email: string, role: OwnerRole): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_S;
  const body = Buffer.from(JSON.stringify({ email: email.toLowerCase(), role, exp })).toString('base64url');
  const sig = createHmac('sha256', sessionSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function readSession(req: Request): ArtemisSession | null {
  try {
    const raw = getCookie(req, COOKIE);
    const parts = String(raw).split('.');
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const expect = createHmac('sha256', sessionSecret()).update(body).digest();
    const got = b64uDecode(sig);
    if (expect.length !== got.length || !timingSafeEqual(expect, got)) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now) return null;
    if (!payload.email?.includes('@')) return null;
    return { email: payload.email.toLowerCase(), role: payload.role === 'admin' ? 'admin' : 'user', exp: payload.exp };
  } catch {
    return null;
  }
}

export function sessionCookieHeader(value: string): string {
  // Host-only (no Domain): scoped to artemis.artemify.cloud. Expires with payload.
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL_S}`;
}

export function clearSessionHeader(): string {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

/**
 * Gate for /api/*. Passes with: valid session, x-api-key (service), or dev.
 * MCP keeps its own bearer-token auth (skipped here, enforced in mcp.routes).
 * Everything else → 401 AUTH_REQUIRED (frontend bounces to hub SSO).
 */
export function requireArtemisSession(req: Request, res: Response, next: NextFunction) {
  if (process.env.DEV_MODE === 'true' || process.env.SKIP_AUTH_IN_DEV === 'true') {
    req.artemisSession = { email: 'dev@local', role: 'admin', exp: 0 };
    return next();
  }
  if (req.headers['x-api-key']) return next(); // service keys verified downstream (authenticateApiKey)
  const session = readSession(req);
  if (session) {
    req.artemisSession = session;
    // Bridge to the owner/role model used by AI/admin/plugin routes.
    req.owner = { id: session.email, email: session.email, user: session.email, groups: [], role: session.role, via: 'sso' };
    return next();
  }
  res.status(401).json({ error: 'Artemis session required.', code: 'AUTH_REQUIRED' });
}

/** Random nonce for login URLs / CSRF-ish flows. */
export function newNonce(): string {
  return randomBytes(12).toString('hex');
}
