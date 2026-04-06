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

const REQUEST_TIMEOUT = 8000;
const MAX_RETRIES = 2;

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
    return await fetch(url, {
      ...options,
      signal: controller.signal
    });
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
      logger.info('auth.session.no_cookie', { requestId });
      return null;
    }

    logger.info('auth.session.refresh_attempt', { requestId });

    const refreshResponse = await fetchWithRetry(
      `${API_BASE_URL}/api/auth/refresh`,
      {
        method: 'POST',
        headers: {
          Cookie: cookieHeader,
          'x-request-id': requestId
        },
        cache: 'no-store'
      }
    );

    if (!refreshResponse.ok) {
      logger.warn('auth.session.refresh_failed', {
        requestId,
        status: refreshResponse.status
      });
      return null;
    }

    const refreshData = await refreshResponse.json().catch(() => null);

    if (!refreshData?.accessToken) {
      logger.warn('auth.session.no_access_token', { requestId });
      return null;
    }

    const accessToken = refreshData.accessToken;

    const userResponse = await fetchWithRetry(
      `${API_BASE_URL}/api/auth/me`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'x-request-id': requestId
        },
        cache: 'no-store'
      }
    );

    if (!userResponse.ok) {
      logger.warn('auth.session.me_failed', {
        requestId,
        status: userResponse.status
      });
      return null;
    }

    const userData = await userResponse.json().catch(() => null);

    if (!userData?.user) {
      logger.warn('auth.session.user_missing', { requestId });
      return null;
    }

    const session: ServerSession = {
      user: userData.user,
      accessToken,
      isCurrent: true,
      authMethod: 'token'
    };

    logger.info('auth.session.success', {
      requestId,
      userId: session.user._id
    });

    return session;

  } catch (error) {

    logger.error('auth.session.error', {
      error
    });

    return null;
  }
};