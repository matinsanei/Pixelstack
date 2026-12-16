/**
 * @fileoverview Owner-assertion bridge for the web BFF → Artemis AI gateway.
 *
 * The Artemis AI routes authenticate the caller via the shared service key
 * (x-api-key). Storefront routes must still act ON BEHALF of the logged-in
 * PixelStack user, so the BFF adds `x-assert-owner: <email>.<hmac>` where
 * hmac = HMAC-SHA256(email, HUB_SSO_SECRET) — the SAME secret that protects
 * the hub SSO ticket hop, verified server-side in artemis (ai.routes.ts).
 *
 * Asserted identities are scoped as plain 'user' role on the artemis side:
 * they can store/read THEIR OWN BYOK keys and custom models, nothing else.
 */

import 'server-only';
import { createHmac } from 'crypto';
import { getServerSession, type ServerSession } from '@/lib/auth';

export function sessionEmail(session: ServerSession | null): string | null {
  const u = session?.user;
  if (!u) return null;
  const email =
    (u as any)?.authMethods?.email?.email ||
    (u as any)?.authMethods?.google?.email ||
    (u as any)?.external?.saleorEmail ||
    null;
  return email ? String(email).toLowerCase() : null;
}

export async function getArtemisSession(): Promise<ServerSession | null> {
  try {
    return await getServerSession();
  } catch {
    return null;
  }
}

/** The session bearer and the owner assertion must not travel in clear text
 * outside the compose network. Container hostnames (no dot), localhost and
 * loopback stay allowed over http; anything else must be https unless the
 * operator opts in with ARTEMIS_ALLOW_INSECURE_HOP=true. */
export function assertCredentialSafeArtemisUrl(rawUrl: string): string {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('ARTEMIS_API_URL is not a valid URL');
  }
  if (url.protocol === 'https:') return rawUrl;
  if (url.protocol !== 'http:') {
    throw new Error(`ARTEMIS_API_URL must use http or https, got ${url.protocol}`);
  }
  const host = url.hostname.toLowerCase();
  const isIpv6 = host.startsWith('[') || host.includes(':');
  const isLoopback =
    host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  const isSingleLabelHost = !isIpv6 && !host.includes('.') && !/^\d+$/.test(host);
  const isPrivateHop = isLoopback || isSingleLabelHost;
  if (isPrivateHop || process.env.ARTEMIS_ALLOW_INSECURE_HOP === 'true') return rawUrl;
  throw new Error(
    'ARTEMIS_API_URL must be https: the request carries the user session and the owner assertion',
  );
}

export function ownerAssertionHeaders(session: ServerSession | null): Record<string, string> {
  const email = sessionEmail(session);
  const secret = process.env.HUB_SSO_SECRET;
  if (!email || !secret) return {};
  const sig = createHmac('sha256', secret).update(email).digest('hex');
  return { 'x-assert-owner': `${email}.${sig}` };
}
