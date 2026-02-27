import axios, { AxiosError, AxiosInstance, AxiosResponse } from 'axios';
import { logger } from '@/lib/logger';

// ===========================================================================
// CONFIGURATION: URL Strategy (Smart Client/Server Detection) 🧠
// ===========================================================================

// شناخت محیط (سرور یا کلاینت)
const IS_SERVER = typeof window === 'undefined';
const PUBLIC_DOMAIN_API = 'http://api.pixelstack.cloud'; // آدرس عمومی بک‌ند (از طریق Traefik)

let resolvedBaseUrl = '';

if (IS_SERVER) {
  // --- سمت سرور (Node.js/SSR) ---
  // اولویت ۱: API_BASE_URL (محیط متغیر خصوصی سرور)
  // اولویت ۲: NEXT_PUBLIC_API_URL (محیط متغیر عمومی)
  // اولویت ۳: آدرس شبکه داخلی داکر (Fallback)
  resolvedBaseUrl = 
    process.env.API_BASE_URL || 
    process.env.NEXT_PUBLIC_API_URL || 
    'http://custom-api:3000';
  logger.log(`🔗 [API:SERVER] Using: ${resolvedBaseUrl}`);
} else {
  // --- سمت مرورگر (Client Side/Browser) ---
  // ⚠️ مرورگر نباید به custom-api یا شبکه داخلی وصل شود!
  // اولویت ۱: NEXT_PUBLIC_API_URL (متغیر عمومی)
  // اولویت ۲: دامنه عمومی (هاردکد شده برای اطمینان)
  resolvedBaseUrl = process.env.NEXT_PUBLIC_API_URL || PUBLIC_DOMAIN_API;
  logger.log(`🔗 [API:CLIENT] Using: ${resolvedBaseUrl}`);
}

// تمیز کردن URL: حذف اسلش اضافی در انتهای URL
const API_BASE_URL = resolvedBaseUrl.replace(/\/$/, '') || PUBLIC_DOMAIN_API;
const REQUEST_TIMEOUT = 10000; // 10 seconds timeout

logger.log(`🚀 [API Config] Environment: ${IS_SERVER ? '🖥️ SERVER (SSR)' : '🌐 CLIENT (Browser)'} | BaseURL: ${API_BASE_URL}`);

// --- Rate Limiter ---
interface RateLimitRecord {
  count: number;
  lastReset: number;
}

class RateLimiter {
  private static instance: RateLimiter;
  private attempts: Map<string, RateLimitRecord> = new Map();
  private readonly MAX_ATTEMPTS = 5;
  private readonly WINDOW_MS = 10000;

  private constructor() {}

  static getInstance(): RateLimiter {
    if (!RateLimiter.instance) {
      RateLimiter.instance = new RateLimiter();
    }
    return RateLimiter.instance;
  }

  canAttempt(endpoint: string): boolean {
    const now = Date.now();
    const key = `api:${endpoint}`;
    const record = this.attempts.get(key) || { count: 0, lastReset: now };

    if (now - record.lastReset > this.WINDOW_MS) {
      this.attempts.set(key, { count: 0, lastReset: now });
    }

    if (record.count >= this.MAX_ATTEMPTS) {
      console.error(`🔴 [RateLimiter:API]: Rate limit exceeded for ${endpoint}. Attempts: ${record.count}/${this.MAX_ATTEMPTS}`);
      return false;
    }

    this.attempts.set(key, { count: record.count + 1, lastReset: record.lastReset });
    logger.log(`🔢 [RateLimiter:API]: Attempt ${record.count + 1}/${this.MAX_ATTEMPTS} for ${endpoint}`);
    return true;
  }

  reset(): void {
    this.attempts.clear();
    logger.log('🔄 [RateLimiter:API]: All rate limit counters reset');
  }
}

// --- Error Handling ---
enum ApiErrorCode {
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  NETWORK_ERROR = 'NETWORK_ERROR',
  UNAUTHORIZED = 'UNAUTHORIZED',
  SERVER_ERROR = 'SERVER_ERROR',
  CLIENT_ERROR = 'CLIENT_ERROR',
}

class ApiError extends Error {
  constructor(public code: ApiErrorCode, message: string, public status?: number) {
    super(message);
    this.name = 'ApiError';
  }
}

// --- API Instance ---
const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: REQUEST_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

// --- Request Interceptor ---
api.interceptors.request.use(
  (config) => {
    const rateLimiter = RateLimiter.getInstance();
    const endpoint = (config.url as string) || 'unknown';
    if (!rateLimiter.canAttempt(endpoint)) {
      throw new ApiError(ApiErrorCode.RATE_LIMIT_EXCEEDED, `Rate limit exceeded for ${endpoint}`);
    }
    logger.log(`🟢 [API:${endpoint}]: Sending request to ${config.url}`);
    return config;
  },
  (error: unknown) => {
    const err = error as Error;
    console.error(`🔴 [API]: Request error - ${err?.message ?? String(error)}`);
    return Promise.reject(error);
  }
);

// --- Response Interceptor ---
// ===========================================================================
// AUTO-REFRESH: JWT Token Refresh on 401 (Token Bucket)
// ===========================================================================

interface RetryConfig {
  _retry?: boolean;
}

let isRefreshing = false;
let refreshSubscribers: Array<(token: string) => void> = [];

function subscribeTokenRefresh(cb: (token: string) => void) {
  refreshSubscribers.push(cb);
}

function onTokenRefreshed(token: string) {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
}

api.interceptors.response.use(
  (response: AxiosResponse) => {
    logger.log(`✅ [API:${response.config.url}]: Response received - Status ${response.status}`);
    return response;
  },
  async (error: AxiosError) => {
    const originalConfig = error.config as (typeof error.config & RetryConfig) | undefined;
    const endpoint = originalConfig?.url || 'unknown';
    const status = error.response?.status;

    // Auto-refresh on 401 (skip auth endpoints to avoid refresh loops)
    const isAuthEndpoint = endpoint.includes('/auth/refresh') || endpoint.includes('/auth/login') || endpoint.includes('/auth/logout');
    if (status === 401 && !originalConfig?._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        // Queue the request until the refresh completes
        return new Promise((resolve) => {
          subscribeTokenRefresh((token) => {
            if (originalConfig) {
              originalConfig.headers = originalConfig.headers || {};
              originalConfig.headers['Authorization'] = `Bearer ${token}`;
              resolve(api(originalConfig));
            }
          });
        });
      }

      if (originalConfig) originalConfig._retry = true;
      isRefreshing = true;

      try {
        const refreshController = new AbortController();
        const refreshTimeout = setTimeout(() => refreshController.abort(), 8000);
        const refreshRes = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          signal: refreshController.signal,
        });
        clearTimeout(refreshTimeout);

        if (!refreshRes.ok) throw new Error('Refresh token expired');

        const { accessToken: newToken } = await refreshRes.json();
        api.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
        onTokenRefreshed(newToken);
        isRefreshing = false;

        if (originalConfig) {
          originalConfig.headers = originalConfig.headers || {};
          originalConfig.headers['Authorization'] = `Bearer ${newToken}`;
          return api(originalConfig);
        }
      } catch (refreshError) {
        isRefreshing = false;
        refreshSubscribers = [];
        logger.log('🔴 [API]: Token refresh failed, user needs to re-login');
        return Promise.reject(refreshError);
      }
    }

    let apiError: ApiError;

    switch (status) {
      case 401:
        apiError = new ApiError(ApiErrorCode.UNAUTHORIZED, `Unauthorized request to ${endpoint}`, status);
        break;
      case 429:
        apiError = new ApiError(ApiErrorCode.RATE_LIMIT_EXCEEDED, `Too many requests to ${endpoint}`, status);
        break;
      case 400:
      case 422:
        apiError = new ApiError(ApiErrorCode.CLIENT_ERROR, `Client error in request to ${endpoint}`, status);
        break;
      case 500:
      case 502:
      case 503:
        apiError = new ApiError(ApiErrorCode.SERVER_ERROR, `Server error in request to ${endpoint}`, status);
        break;
      default:
        apiError = new ApiError(ApiErrorCode.NETWORK_ERROR, `Network error in request to ${endpoint}: ${error.message}`, status);
    }

    console.error(`🔴 [API:${endpoint}]: ${apiError.message} (Status: ${status || 'N/A'})`);
    return Promise.reject(apiError);
  }
);

export default api;
export { RateLimiter, ApiError, ApiErrorCode };