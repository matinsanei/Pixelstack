import axios, { AxiosError, AxiosInstance, AxiosResponse } from 'axios';

// --- Configuration ---
// تغییر مقدار پیش‌فرض به نام سرویس داکر
const API_BASE_URL = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || 'http://custom-api:3000';
const REQUEST_TIMEOUT = 10000; // 10 seconds timeout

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
    console.log(`🔢 [RateLimiter:API]: Attempt ${record.count + 1}/${this.MAX_ATTEMPTS} for ${endpoint}`);
    return true;
  }

  reset(): void {
    this.attempts.clear();
    console.log('🔄 [RateLimiter:API]: All rate limit counters reset');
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
});

// --- Request Interceptor ---
api.interceptors.request.use(
  (config) => {
    const rateLimiter = RateLimiter.getInstance();
    const endpoint = (config.url as string) || 'unknown';
    if (!rateLimiter.canAttempt(endpoint)) {
      throw new ApiError(ApiErrorCode.RATE_LIMIT_EXCEEDED, `Rate limit exceeded for ${endpoint}`);
    }
    console.log(`🟢 [API:${endpoint}]: Sending request to ${config.url}`);
    return config;
  },
  (error: unknown) => {
    const err = error as Error;
    console.error(`🔴 [API]: Request error - ${err?.message ?? String(error)}`);
    return Promise.reject(error);
  }
);

// --- Response Interceptor ---
api.interceptors.response.use(
  (response: AxiosResponse) => {
    console.log(`✅ [API:${response.config.url}]: Response received - Status ${response.status}`);
    return response;
  },
  (error: AxiosError) => {
    const endpoint = error.config?.url || 'unknown';
    const status = error.response?.status;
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