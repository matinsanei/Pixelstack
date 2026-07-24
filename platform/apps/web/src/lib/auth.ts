// apps/web/src/lib/auth.ts

import 'server-only';
import { headers } from 'next/headers';
import type { User } from '@/shared/types';
import { logger } from './logger';

export interface ServerSession {
  user: User;
  accessToken: string;
  isCurrent: boolean;
  authMethod: string;
}

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

const REQUEST_TIMEOUT = 1500;
const MAX_RETRIES = 0;

// Short-lived cache to avoid calling /api/auth/refresh on every server render
// during the same request cycle. TTL 60 seconds for auth pages.
const sessionCache = new Map<string, { session: ServerSession | null; ts: number }>();
const CACHE_TTL_MS = 60_000;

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
      sessionCache.set(cacheKey, { session: null, ts: Date.now() });
      return null;
    }

    const userData = await userResponse.json().catch(() => null);

    if (!userData?.user) {
      sessionCache.set(cacheKey, { session: null, ts: Date.now() });
      return null;
    }

    const session: ServerSession = {
      user: userData.user,
      accessToken: sessionToken,
      isCurrent: true,
      authMethod: 'token'
    };

    sessionCache.set(cacheKey, { session, ts: Date.now() });
    return session;

  } catch (error) {
    logger.error('auth.session.error', { error });
    return null;
  }
};
