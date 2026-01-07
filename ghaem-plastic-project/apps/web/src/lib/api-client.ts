// ===========================================================================
// ADVANCED API CLIENT - Enterprise-Grade HTTP Client
// Optimized for 1M+ concurrent users
// ===========================================================================

import { logger } from './logger';

// ===========================================================================
// RATE LIMITER (Token Bucket Algorithm)
// ===========================================================================

class RateLimiter {
  private tokens: number;
  private lastRefill: number;
  private readonly maxTokens: number;
  private readonly refillRate: number; // tokens per second

  constructor(maxTokens: number = 100, refillRate: number = 10) {
    this.maxTokens = maxTokens;
    this.tokens = maxTokens;
    this.refillRate = refillRate;
    this.lastRefill = Date.now();
  }

  private refill(): void {
    const now = Date.now();
    const timePassed = (now - this.lastRefill) / 1000;
    const tokensToAdd = timePassed * this.refillRate;
    
    this.tokens = Math.min(this.maxTokens, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }

  async acquire(tokens: number = 1): Promise<boolean> {
    this.refill();
    
    if (this.tokens >= tokens) {
      this.tokens -= tokens;
      return true;
    }
    
    // اگر توکن کافی نداری، منتظر بمون
    const waitTime = ((tokens - this.tokens) / this.refillRate) * 1000;
    logger.log(`⏳ [RateLimiter] Waiting ${waitTime}ms for tokens`);
    
    await new Promise(resolve => setTimeout(resolve, waitTime));
    this.tokens = 0;
    return true;
  }

  getStatus() {
    this.refill();
    return {
      availableTokens: Math.floor(this.tokens),
      maxTokens: this.maxTokens,
      utilizationPercent: ((this.maxTokens - this.tokens) / this.maxTokens) * 100,
    };
  }
}

// ===========================================================================
// REQUEST QUEUE (Priority Queue)
// ===========================================================================

interface QueuedRequest {
  id: string;
  priority: number; // 0 = highest
  execute: () => Promise<unknown>;
  resolve: (value: unknown) => void;
  reject: (error: unknown) => void;
}

class RequestQueue {
  private queue: QueuedRequest[] = [];
  private processing = false;
  private readonly maxConcurrent: number;
  private activeRequests = 0;

  constructor(maxConcurrent: number = 6) {
    this.maxConcurrent = maxConcurrent;
  }

  async add<T>(
    execute: () => Promise<T>,
    priority: number = 5
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const request: QueuedRequest = {
        id: Math.random().toString(36),
        priority,
        execute,
        resolve: resolve as (value: unknown) => void,
        reject,
      };

      this.queue.push(request);
      this.queue.sort((a, b) => a.priority - b.priority);
      
      logger.log(`📋 [Queue] Added request (priority: ${priority}), queue size: ${this.queue.length}`);
      
      this.processQueue();
    });
  }

  private async processQueue(): Promise<void> {
    if (this.processing || this.activeRequests >= this.maxConcurrent) {
      return;
    }

    this.processing = true;

    while (this.queue.length > 0 && this.activeRequests < this.maxConcurrent) {
      const request = this.queue.shift();
      if (!request) break;

      this.activeRequests++;
      
      logger.log(`🚀 [Queue] Processing request, active: ${this.activeRequests}/${this.maxConcurrent}`);

      request
        .execute()
        .then(result => request.resolve(result))
        .catch(error => request.reject(error))
        .finally(() => {
          this.activeRequests--;
          this.processQueue();
        });
    }

    this.processing = false;
  }

  getStatus() {
    return {
      queueLength: this.queue.length,
      activeRequests: this.activeRequests,
      maxConcurrent: this.maxConcurrent,
      utilizationPercent: (this.activeRequests / this.maxConcurrent) * 100,
    };
  }
}

// ===========================================================================
// GLOBAL INSTANCES
// ===========================================================================

const rateLimiter = new RateLimiter(100, 20); // 100 tokens, 20/sec refill
const requestQueue = new RequestQueue(6); // 6 concurrent requests max

// ===========================================================================
// ENHANCED FETCH WRAPPER
// ===========================================================================

export interface ApiClientOptions extends RequestInit {
  queuePriority?: number;
  timeout?: number;
  skipRateLimit?: boolean;
  skipQueue?: boolean;
}

/**
 * Enhanced fetch with rate limiting, queuing, and timeout
 */
export async function apiClient<T = unknown>(
  url: string,
  options: ApiClientOptions = {}
): Promise<T> {
  const {
    queuePriority = 5,
    timeout = 10000,
    skipRateLimit = false,
    skipQueue = false,
    ...fetchOptions
  } = options;

  const execute = async (): Promise<T> => {
    // Rate limiting
    if (!skipRateLimit) {
      await rateLimiter.acquire(1);
    }

    // Timeout wrapper
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        ...fetchOptions,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      clearTimeout(timeoutId);
      
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`Request timeout after ${timeout}ms`);
      }
      
      throw error;
    }
  };

  // Queue management
  if (skipQueue) {
    return execute();
  }

  return requestQueue.add(execute, queuePriority);
}

// ===========================================================================
// MONITORING & STATS
// ===========================================================================

export function getApiClientStats() {
  return {
    rateLimiter: rateLimiter.getStatus(),
    requestQueue: requestQueue.getStatus(),
  };
}

export function logApiClientStats(): void {
  const stats = getApiClientStats();
  logger.log('📊 [API Client Stats]', {
    rateLimiter: stats.rateLimiter,
    requestQueue: stats.requestQueue,
  });
}

// Auto-log stats every 30 seconds (only in development)
if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
  setInterval(logApiClientStats, 30000);
}
