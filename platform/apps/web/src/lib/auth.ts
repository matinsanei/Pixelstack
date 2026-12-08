// apps/web/src/lib/auth.ts

import 'server-only';
import { headers } from 'next/headers';
import type { User } from '@/shared/types';
import { logger } from './logger';

// Inline expiry check (server-safe, no atob dependency on Buffer)
function isJwtExpiredServer(token: string, skewSeconds = 30): boolean {
  try {
    const payload = token.split('.')[1];
    if (!payload) return true;
    const b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const json = Buffer.from(padded, 'base64').toString('utf8');
    const data = JSON.parse(json) as { exp?: number };
    if (!data.exp) return true;
    return data.exp <= Math.floor(Date.now() / 1000) + skewSeconds;
  } catch {
    return true;
  }
}

export interface ServerSession {
  user: User;
  accessToken: string;
  isCurrent: boolean;
  authMethod: string;
}

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

const REQUEST_TIMEOUT = 1500;
const MAX_RETRIES = 0;

// Short-lived cache to avoid calling /api/auth/me on every server render.
// IMPORTANT: Only VALID sessions are cached. Null (unauthenticated) results are
// NEVER cached — this prevents the infinite redirect loop where a missed
// cookie request poisons the cache and blocks the user for 60 seconds.
const sessionCache = new Map<string, { session: ServerSession; ts: number }>();
const CACHE_TTL_MS = 30_000; // 30s is enough; avoids stale-session edge cases

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeout = REQUEST_TIMEOUT
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWithRetry(
  url: string,
  options: RequestInit
): Promise<Response> {
  let attempt = 0;

  while (true) {
    attempt++;

    try {
      const res = await fetchWithTimeout(url, options);

      if (!res.ok && [429, 502, 503, 504].includes(res.status) && attempt <= MAX_RETRIES) {
        await sleep(200 * attempt);
        continue;
      }

      return res;
    } catch (error) {
      if (attempt > MAX_RETRIES) throw error;
      await sleep(200 * attempt);
    }
  }
}

function generateRequestId() {
  return crypto.randomUUID();
}

export const getServerSession = async (): Promise<ServerSession | null> => {
  const requestId = generateRequestId();

  try {
    const cookieHeader = (await headers()).get('cookie');

    if (!cookieHeader) {
      return null;
    }

    // Extract session-token cookie (set by /api/auth/session on frontend domain)
    const sessionToken = cookieHeader
      .split(';')
      .map(c => c.trim())
      .find(c => c.startsWith('session-token='))
      ?.split('=')
      .slice(1)
      .join('=');

    if (!sessionToken) {
      return null;
    }

    // Mocked dev loop (`npm run dev:mocked`): the mock token resolves to
    // the demo account without touching custom-api or JWT validation.
    if (process.env.NEXT_PUBLIC_MOCKED === '1') {
      const { MOCK_TOKEN, mockUser } = await import('@/mocks/social-mock');
      if (sessionToken === MOCK_TOKEN) {
        return {
          user: mockUser,
          accessToken: sessionToken,
          isCurrent: true,
          authMethod: 'mock',
        } as ServerSession;
      }
    }

    // Fail fast if JWT is already expired locally — don't hit API and don't use cache.
    // Expired tokens are NOT cached: cache key is the token itself, so a new
    // valid token would be a different key anyway.
    if (isJwtExpiredServer(sessionToken)) {
      logger.warn('auth.session.expired_locally', { requestId });
      return null;
    }

    // Check cache
    const cacheKey = sessionToken;
    const cached = sessionCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return cached.session;
    }

    // Validate token by calling /api/auth/me
    const userResponse = await fetchWithRetry(
      `${API_BASE_URL}/api/auth/me`,
      {
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'x-request-id': requestId
        },
        cache: 'no-store'
      }
    );

    if (!userResponse.ok) {
      // Do NOT cache failures — the token may be valid on the next request
      // (e.g., right after login before the API warms up).
      logger.warn('auth.session.api_rejected', { status: userResponse.status, requestId });
      return null;
    }

    const userData = await userResponse.json().catch(() => null);

    if (!userData?.user) {
      // Do NOT cache missing-user responses for the same reason.
      return null;
    }

    const session: ServerSession = {
      user: userData.user,
      accessToken: sessionToken,
      isCurrent: true,
      authMethod: 'token'
    };

    // Only cache VALID sessions. Null results are never cached.
    sessionCache.set(cacheKey, { session, ts: Date.now() });
    logger.log('auth.session.cached', { userId: userData.user._id, requestId });
    return session;

  } catch (error) {
    logger.error('auth.session.error', { error });
    return null;
  }
};
