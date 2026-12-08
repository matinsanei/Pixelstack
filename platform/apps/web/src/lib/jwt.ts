// platform/apps/web/src/lib/jwt.ts
// Client-safe JWT expiry check (no secret needed - only exp claim)

/**
 * Returns true if token is expired or invalid.
 * `skewSeconds` adds grace period (default 30s) to avoid edge race at expiry.
 */
export function isJwtExpired(token: string | null | undefined, skewSeconds = 30): boolean {
  if (!token) return true;
  try {
    const payload = token.split('.')[1];
    if (!payload) return true;
    // base64url -> base64
    const b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const json = atob(padded);
    const data = JSON.parse(json) as { exp?: number };
    if (!data.exp || typeof data.exp !== 'number') return true;
    const now = Math.floor(Date.now() / 1000);
    return data.exp <= now + skewSeconds;
  } catch {
    return true;
  }
}

export function getJwtExpMs(token: string | null | undefined): number | null {
  try {
    if (!token) return null;
    const p = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = p + '='.repeat((4 - (p.length % 4)) % 4);
    const data = JSON.parse(atob(padded)) as { exp?: number };
    return data.exp ? data.exp * 1000 : null;
  } catch {
    return null;
  }
}
