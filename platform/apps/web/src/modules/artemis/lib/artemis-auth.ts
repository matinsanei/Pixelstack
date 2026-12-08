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

export function ownerAssertionHeaders(session: ServerSession | null): Record<string, string> {
  const email = sessionEmail(session);
  const secret = process.env.HUB_SSO_SECRET;
  if (!email || !secret) return {};
  const sig = createHmac('sha256', secret).update(email).digest('hex');
  return { 'x-assert-owner': `${email}.${sig}` };
}
