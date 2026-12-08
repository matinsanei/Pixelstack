import axios, { AxiosError, AxiosInstance, AxiosResponse } from 'axios';
import { logger } from '@/lib/logger';
import { PUBLIC_API_URL, INTERNAL_API_URL, resolveApiBaseUrl, publicApiUrl } from '@/config/domains';

/**
 * ======================================================================
 *  PixelStack Enterprise Platform
 *  HTTP Client Configuration (Production Grade)
 *  Axios Instance + Rate Limiting + Token Refresh + Error Handling
 * ======================================================================
 */

/* ---------------------------------------------------------------------
 * Runtime Context Detection (Server vs Browser)
 * ------------------------------------------------------------------- */

const IS_SERVER = typeof window === 'undefined';

/**
 * Public API domain routed through the edge proxy (Traefik).
 * Browser requests must NEVER hit the internal Docker network.
 */
const PUBLIC_DOMAIN_API = PUBLIC_API_URL;

let resolvedBaseUrl = '';

if (IS_SERVER) {
  /**
   * Server-side (SSR/Node.js)
   * Priority:
   *  1. API_BASE_URL         – private server-only env
   *  2. NEXT_PUBLIC_API_URL  – public env (if explicitly set)
   *  3. Internal Docker hostname (fallback)
   */
  resolvedBaseUrl =
    process.env.API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    INTERNAL_API_URL;

  logger.log(`[API:SERVER] Using base URL: ${resolvedBaseUrl}`);
} else {
  /**
   * Client-side (Browser)
   * Must always use the public domain. Never expose internal service names.
   * publicApiUrl() rewrites a loopback host (dev:mocked → localhost) to the
   * page hostname, so phones on LAN hit the dev server instead of itself.
   */
  resolvedBaseUrl = publicApiUrl() || PUBLIC_DOMAIN_API;

  logger.log(`[API:CLIENT] Using base URL: ${resolvedBaseUrl}`);
}

/* Normalize URL (remove trailing slash) */
const API_BASE_URL =
  resolvedBaseUrl.replace(/\/$/, '') || resolveApiBaseUrl() || PUBLIC_DOMAIN_API;

const REQUEST_TIMEOUT = 10_000;
const LOGOUT_IN_PROGRESS_KEY = 'pixelstack:logout-in-progress';

logger.log(
  `[API Config] Environment: ${IS_SERVER ? 'SERVER' : 'CLIENT'} | BaseURL: ${API_BASE_URL}`
);

export const markLogoutInProgress = () => {
  if (!IS_SERVER) {
    window.sessionStorage.setItem(LOGOUT_IN_PROGRESS_KEY, 'true');
  }
};

export const clearLogoutInProgress = () => {
  if (!IS_SERVER) {
    window.sessionStorage.removeItem(LOGOUT_IN_PROGRESS_KEY);
  }
};

const isLogoutInProgress = () =>
  !IS_SERVER && window.sessionStorage.getItem(LOGOUT_IN_PROGRESS_KEY) === 'true';

/* ---------------------------------------------------------------------
 * Enterprise Rate Limiter (Endpoint-Level)
 * Prevents accidental request storms and protects API stability.
 * ------------------------------------------------------------------- */

interface RateLimitRecord {
  count: number;
  lastReset: number;
}

class RateLimiter {
  private static instance: RateLimiter;
  private attempts = new Map<string, RateLimitRecord>();
  // Default: 10 per 10s — protects auth/search from storms
  private readonly DEFAULT_MAX = 10;
  // Browsing endpoints (products listing) are hit on every scroll page (20 items/page)
  // 5 pages = 100 products already hit the old 5/10s limit. Allow burst for smooth infinite scroll.
  private readonly BROWSING_MAX = 30;
  private readonly WINDOW_MS = 10_000;
  private readonly BROWSING_ENDPOINTS = [
    '/api/products',
    '/products',
    '/api/filters',
    '/filters',
    '/api/search',
    '/search',
    '/api/layout',
    '/layout',
  ];

  private constructor() {}

  static getInstance(): RateLimiter {
    if (!RateLimiter.instance) {
      RateLimiter.instance = new RateLimiter();
    }
    return RateLimiter.instance;
  }

  private maxFor(endpoint: string): number {
    if (endpoint === 'unknown') return this.BROWSING_MAX;
    return this.BROWSING_ENDPOINTS.some((p) => endpoint.includes(p))
      ? this.BROWSING_MAX
      : this.DEFAULT_MAX;
  }

  canAttempt(endpoint: string): boolean {
    const now = Date.now();
    const key = `api:${endpoint}`;
    const record =
      this.attempts.get(key) || { count: 0, lastReset: now };

    if (now - record.lastReset > this.WINDOW_MS) {
      this.attempts.set(key, { count: 0, lastReset: now });
    }

    const max = this.maxFor(endpoint);
    if (record.count >= max) {
      logger.error(
        `[RateLimiter] Rate limit exceeded for ${endpoint}: ${record.count}/${max}`
      );
      return false;
    }

    this.attempts.set(key, {
      count: record.count + 1,
      lastReset: record.lastReset,
    });

    logger.log(
      `[RateLimiter] Attempt ${record.count + 1}/${max} for ${endpoint}`
    );

    return true;
  }

  reset(): void {
    this.attempts.clear();
    logger.log('[RateLimiter] Rate limiter reset');
  }
}

/* ---------------------------------------------------------------------
 * API Error Handling (Strongly Typed)
 * ------------------------------------------------------------------- */

enum ApiErrorCode {
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  NETWORK_ERROR = 'NETWORK_ERROR',
  UNAUTHORIZED = 'UNAUTHORIZED',
  SERVER_ERROR = 'SERVER_ERROR',
  CLIENT_ERROR = 'CLIENT_ERROR',
}

class ApiError extends Error {
  constructor(
    public code: ApiErrorCode,
    message: string,
    public status?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/* ---------------------------------------------------------------------
 * Axios Client Initialization
 * ------------------------------------------------------------------- */

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: REQUEST_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

/* ---------------------------------------------------------------------
 * Auth Bootstrap (cold-start 401 killer)
 * -------------------------------------------------------------------
 * The Authorization default header only exists AFTER a successful login
 * or refresh — so on a hard reload, the FIRST authenticated request
 * (e.g. GET /api/hub/social/follows/following on /feed) carries no token,
 * gets a 401, and only then triggers the queued refresh (console noise +
 * a wasted roundtrip). Bootstrapping: the first API request in a page
 * awaits one silent cookie-based POST /api/auth/refresh which installs
 * the Authorization default up front. Anonymous surfaces are unaffected
 * (a failed refresh just means "no session"). Skipped for auth endpoints.
 */
/* ---------------------------------------------------------------------
 * Access-token cache (refresh-storm killer)
 * ------------------------------------------------------------------- */
/**
 * Access tokens live ~15 minutes, but every page load used to fire a
 * refresh POST (bootstrap) and every 401 cycle up to 3 more. A few reloads
 * burned through the server limiter (10/min per IP+user, 30/hour per user)
 * and everything started receiving 429 — which stretched every loader and
 * surfaced as the splash-flicker burst. The token is now cached (with its
 * JWT exp) so a page that reloads within the token's lifetime reuses it
 * without touching the refresh endpoint at all.
 */
const TOKEN_CACHE_KEY = 'ps_access_token_v1';

function installToken(token: string) {
  api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  try {
    // JWT payload is base64url — encode to standard base64 for atob.
    const b64 = token.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
    const exp = b64 ? (JSON.parse(atob(b64)) as { exp?: number }).exp : undefined;
    if (exp && exp > Date.now() / 1000) {
      sessionStorage.setItem(
        TOKEN_CACHE_KEY,
        JSON.stringify({ token, expMs: exp * 1000 - 60_000 }),
      );
    }
  } catch {
    // cache is best-effort only
  }
}

function cachedToken(): string | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_CACHE_KEY);
    if (!raw) return null;
    const { token, expMs } = JSON.parse(raw) as { token: string; expMs?: number };
    if (token && (!expMs || Date.now() < expMs)) return token;
    sessionStorage.removeItem(TOKEN_CACHE_KEY);
  } catch {
    sessionStorage.removeItem(TOKEN_CACHE_KEY);
  }
  return null;
}

let bootstrapDone = false;
let bootstrapPromise: Promise<string | null> | null = null;

function ensureAuthBootstrap(): Promise<string | null> {
  if (bootstrapDone || isLogoutInProgress()) return Promise.resolve(null);
  // 1. A still-fresh cached token? Install and skip the network entirely.
  const fresh = cachedToken();
  if (fresh) {
    installToken(fresh);
    bootstrapDone = true;
    return Promise.resolve(fresh);
  }
  // 2. AuthProvider (SSR initialSession) already installed a valid header —
  //    refresh would be a wasted POST burning the server limiter.
  const existing = (api.defaults.headers.common['Authorization'] as string) || '';
  if (existing.startsWith('Bearer ')) {
    bootstrapDone = true;
    installToken(existing.slice(7));
    return Promise.resolve(existing.slice(7));
  }
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        refreshPostStamps.push(Date.now());
        const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
        });
        clearTimeout(timer);
        const { accessToken } = await res.json().catch(() => ({}) as any);
        if (res.ok && typeof accessToken === 'string' && accessToken) {
          installToken(accessToken);
          return accessToken;
        }
        // Anonymous or dead session — nothing to install, stop retrying.
        bootstrapDone = true;
        return null;
      } catch {
        bootstrapDone = true; // network issue — don't block every request
        return null;
      } finally {
        bootstrapPromise = null;
      }
    })();
    // The token installs inside the promise; whenever it resolves the page
    // never needs the lazy 401 path for its first call again.
    bootstrapPromise.then(
      (t) => {
        if (t) bootstrapDone = true;
      },
      () => {
        bootstrapDone = true;
      },
    );
  }
  return bootstrapPromise;
}

/* ---------------------------------------------------------------------
 * Request Interceptor (Auth Bootstrap + Rate Limiting + Logging)
 * ------------------------------------------------------------------- */

// Auth-sensitive surfaces that should never trigger the bootstrap ping
// themselves (login/refresh/logout manage their own tokens).
function isAuthFlowEndpoint(endpoint: string): boolean {
  return (
    endpoint.includes('/auth/') ||
    endpoint.includes('/auth') ||
    endpoint.includes('/logout')
  );
}

api.interceptors.request.use(
  async (config) => {
    const endpoint = config.url || 'unknown';
    const limiter = RateLimiter.getInstance();

    if (!limiter.canAttempt(endpoint)) {
      throw new ApiError(
        ApiErrorCode.RATE_LIMIT_EXCEEDED,
        `Rate limit exceeded for ${endpoint}`
      );
    }

    // Cold-start bootstrap (401 killer): first request in a page awaits one
    // silent refresh that installs the Authorization default. Auth-flow
    // endpoints skip it. After the token lands, attach it to THIS request
    // explicitly — axios assembles headers before interceptors run.
    if (!isAuthFlowEndpoint(endpoint) && !config.headers?.['Authorization']) {
      const token = await ensureAuthBootstrap();
      if (token && !config.headers?.['Authorization']) {
        config.headers['Authorization'] = `Bearer ${token}`;
      }
    }

    logger.log(`[API Request] → ${endpoint}`);
    return config;
  },
  (error) => {
    logger.error(`[API Request Error] ${error?.message || error}`);
    return Promise.reject(error);
  }
);

/* ---------------------------------------------------------------------
 * Response Interceptor (JWT Auto-Refresh with Token Queueing)
 * ------------------------------------------------------------------- */

interface RetryConfig {
  _retry?: boolean;
}

let isRefreshing = false;
let refreshSubscribers: Array<(token: string) => void> = [];
// Rolling window of refresh POST timestamps (storm guard, see doRefresh).
let refreshPostStamps: number[] = [];

// Prevent infinite 401↔429 loop: only redirect once per page load
let hasRedirectedToLogin = false;

const subscribeTokenRefresh = (cb: (token: string) => void) =>
  refreshSubscribers.push(cb);

const onTokenRefreshed = (token: string) => {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
};

function clearStaleSessionAndRedirect(reason: string) {
  if (hasRedirectedToLogin || isLogoutInProgress()) return;
  hasRedirectedToLogin = true;
  markLogoutInProgress();
  // Drop the cached access token + default header so the dead session can't
  // be resurrected by a later bootstrap reading stale state.
  try {
    sessionStorage.removeItem(TOKEN_CACHE_KEY);
  } catch {}
  // Clear stale session-token cookie (fire-and-forget)
  fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
  delete api.defaults.headers.common['Authorization'];
  logger.error(`[API] Session invalid (${reason}) — redirecting to login once`);
  if (typeof window !== 'undefined' && !window.location.pathname.includes('/auth')) {
    window.location.href = `/auth/login?reason=${reason}`;
  }
}

api.interceptors.response.use(
  (response: AxiosResponse) => {
    logger.log(
      `[API Response] ← ${response.config.url} (Status ${response.status})`
    );
    return response;
  },

  async (error: AxiosError) => {
    const original = error.config as RetryConfig & any;
    const endpoint = original?.url || 'unknown';
    const status = error.response?.status;

    const isAuthEndpoint =
      endpoint.includes('/auth/refresh') ||
      endpoint.includes('/auth/login') ||
      endpoint.includes('/auth/logout');

    /* ------------------------------
     * Handle 401 Automatically
     * ------------------------------ */
    // Public social reads (GET /api/hub/social/*) are browsable anonymous:
    // the refresh is still attempted (rotates 15-min tokens for signed-in
    // users), but a failed refresh must NOT bounce to login — the surface
    // renders its signed-out state instead. Writes keep the login bounce.
    const isPublicSocialRead =
      (original?.method?.toLowerCase() === 'get' ||
        !original?.method) &&
      endpoint.includes('/api/hub/social/');
    if (
      status === 401 &&
      !original?._retry &&
      !isAuthEndpoint &&
      !isLogoutInProgress()
    ) {
      if (isRefreshing) {
        return new Promise((resolve) => {
          subscribeTokenRefresh((token) => {
            original.headers = original.headers || {};
            original.headers['Authorization'] = `Bearer ${token}`;
            resolve(api(original));
          });
        });
      }

      original._retry = true;
      isRefreshing = true;

      try {
        // Refresh with backoff: a 429 / 5xx / network blip must NEVER log
        // the user out — only an explicit 401 (dead session) does. Returns
        // the new access token or throws a classified error.
        const doRefresh = async (): Promise<string> => {
          // Storm guard: every failed 401 cycle used to fire up to 3 refresh
          // POSTs immediately; multiple surfaces 401ing in parallel multiplied
          // that until the server limiter answered 429 to everything. A
          // 60-second rolling cap stops the burst and lets the window clear.
          const now = Date.now();
          refreshPostStamps = refreshPostStamps.filter((t) => now - t < 60_000);
          if (refreshPostStamps.length >= 6) {
            throw new Error('Refresh storm guard tripped — try later');
          }
          let lastErr: unknown = new Error('Refresh failed');
          for (let attempt = 0; attempt < 3; attempt++) {
            if (attempt > 0) {
              // 429 → back off generously (1.5s/4s ± jitter) so a rate-limited
              // window can actually clear instead of burning more attempts.
              await new Promise((r) => setTimeout(r, 1500 * attempt * (attempt + 1) + Math.random() * 400));
            }
            refreshPostStamps.push(Date.now());
            const controller = new AbortController();
            const timeout = setTimeout(
              () => controller.abort(),
              8_000
            );
            try {
              const refreshResponse = await fetch(
                `${API_BASE_URL}/api/auth/refresh`,
                {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  signal: controller.signal,
                }
              );
              clearTimeout(timeout);
              if (refreshResponse.ok) {
                const { accessToken: newToken } =
                  await refreshResponse.json();
                if (newToken) return newToken as string;
                lastErr = new Error('Refresh token expired');
                break; // malformed success — retrying won't help
              }
              if (refreshResponse.status === 401) {
                lastErr = new Error('Refresh token expired');
                break; // dead session — retrying won't help
              }
              lastErr = new Error(`Refresh ${refreshResponse.status} retryable`);
              // 429 / 5xx → loop and retry with backoff
              // Honor Retry-After when the limiter provides it (capped).
              if (refreshResponse.status === 429) {
                const ra = Number(refreshResponse.headers.get('retry-after'));
                if (Number.isFinite(ra) && ra > 0) {
                  await new Promise((r) => setTimeout(r, Math.min(ra, 10) * 1000));
                }
              }
            } catch (e) {
              clearTimeout(timeout);
              lastErr = e; // network/abort — retryable
            }
          }
          throw lastErr;
        };

        const newToken = await doRefresh();

        installToken(newToken);

        onTokenRefreshed(newToken);
        isRefreshing = false;

        original.headers = original.headers || {};
        original.headers['Authorization'] = `Bearer ${newToken}`;
        return api(original);
      } catch (refreshErr) {
        isRefreshing = false;
        refreshSubscribers = [];
        logger.error(
          `[API] Token refresh failed — user session expired`
        );
        // Break infinite loop: redirect to login ONLY when the session is
        // provably dead (refresh endpoint said 401 = invalid/expired/
        // revoked). Transient failures (429, 5xx, network) keep the session
        // intact — the next poll/tick retries, no logout. Public social
        // reads never bounce — anonymous browsing is first-class there.
        if (!isPublicSocialRead) {
          const msg = (refreshErr as Error)?.message || '';
          const sessionDead =
            msg.includes('expired') || msg.includes('revoked') || msg.includes('Invalid');
          if (sessionDead) {
            clearStaleSessionAndRedirect('expired');
          } else {
            logger.error(`[API] Transient refresh failure — session kept, will retry: ${msg}`);
          }
        }
        return Promise.reject(refreshErr);
      }
    }

    /* ------------------------------
     * Error Classification
     * ------------------------------ */

    // Prefer the server-provided message (e.g. "Current password is incorrect.",
    // "This email is already registered…") so the UI can surface actionable
    // errors instead of generic ones. Falls back to a category message.
    const serverMessage: string | undefined = (
      error.response?.data as { message?: string; error?: string } | undefined
    )?.message ?? (
      error.response?.data as { error?: string } | undefined
    )?.error;

    let apiError: ApiError;

    switch (status) {
      case 401:
        apiError = new ApiError(
          ApiErrorCode.UNAUTHORIZED,
          serverMessage || `Unauthorized request to ${endpoint}`,
          status
        );
        break;

      case 429:
        apiError = new ApiError(
          ApiErrorCode.RATE_LIMIT_EXCEEDED,
          serverMessage || `Too many requests sent to ${endpoint}`,
          status
        );
        break;

      case 400:
      case 403:
      case 409:
      case 422:
        apiError = new ApiError(
          ApiErrorCode.CLIENT_ERROR,
          serverMessage || `Invalid request sent to ${endpoint}`,
          status
        );
        break;

      case 500:
      case 502:
      case 503:
        apiError = new ApiError(
          ApiErrorCode.SERVER_ERROR,
          serverMessage || `Server error occurred while calling ${endpoint}`,
          status
        );
        break;

      default:
        apiError = new ApiError(
          ApiErrorCode.NETWORK_ERROR,
          serverMessage || `Network error while calling ${endpoint}: ${error.message}`,
          status
        );
        break;
    }

    logger.error(
      `[API Error] ${endpoint} (Status: ${status || 'N/A'}) → ${apiError.message}`
    );

    return Promise.reject(apiError);
  }
);

export default api;
export { RateLimiter, ApiError, ApiErrorCode };
export function clearCachedToken() {
  try {
    sessionStorage.removeItem(TOKEN_CACHE_KEY);
  } catch {}
}
