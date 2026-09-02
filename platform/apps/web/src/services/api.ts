import axios, { AxiosError, AxiosInstance, AxiosResponse } from 'axios';
import { logger } from '@/lib/logger';
import { PUBLIC_API_URL, INTERNAL_API_URL, resolveApiBaseUrl } from '@/config/domains';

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
   */
  resolvedBaseUrl = process.env.NEXT_PUBLIC_API_URL || PUBLIC_DOMAIN_API;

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
 * Request Interceptor (Rate Limiting + Logging)
 * ------------------------------------------------------------------- */

api.interceptors.request.use(
  (config) => {
    const endpoint = config.url || 'unknown';
    const limiter = RateLimiter.getInstance();

    if (!limiter.canAttempt(endpoint)) {
      throw new ApiError(
        ApiErrorCode.RATE_LIMIT_EXCEEDED,
        `Rate limit exceeded for ${endpoint}`
      );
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
        const controller = new AbortController();
        const timeout = setTimeout(
          () => controller.abort(),
          8_000
        );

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

        if (!refreshResponse.ok) {
          // Preserve status for loop-break logic (401 vs 429)
          if (refreshResponse.status === 429) throw new Error('Refresh 429 Too many');
          throw new Error('Refresh token expired');
        }

        const { accessToken: newToken } =
          await refreshResponse.json();

        api.defaults.headers.common[
          'Authorization'
        ] = `Bearer ${newToken}`;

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
        // Break infinite loop: clear stale session and redirect once
        // Use 401 vs 429 to give correct reason
        const msg = (refreshErr as Error)?.message || '';
        const isRateLimited = msg.includes('429') || msg.includes('Too many');
        clearStaleSessionAndRedirect(isRateLimited ? 'rate_limited' : 'expired');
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
      error.response?.data as { message?: string } | undefined
    )?.message;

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
