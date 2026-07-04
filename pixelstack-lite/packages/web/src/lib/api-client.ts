// ===========================================================================
// ENTERPRISE API CLIENT
// Backward compatible + production hardened
// ===========================================================================

import { logger } from "./logger";

// ===========================================================================
// TYPES
// ===========================================================================

export interface ApiClientOptions extends RequestInit {
  queuePriority?: number;
  timeout?: number;
  skipRateLimit?: boolean;
  skipQueue?: boolean;
  retries?: number;
}

// ===========================================================================
// UTILS
// ===========================================================================

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function generateRequestId(): string {
  return crypto.randomUUID();
}

// ===========================================================================
// RATE LIMITER (Drift‑Safe Token Bucket)
// ===========================================================================

class RateLimiter {
  private tokens: number;
  private lastRefill: number;
  private readonly capacity: number;
  private readonly refillRate: number;

  constructor(capacity = 100, refillRate = 20) {
    this.capacity = capacity;
    this.tokens = capacity;
    this.refillRate = refillRate;
    this.lastRefill = performance.now();
  }

  private refill() {
    const now = performance.now();
    const delta = (now - this.lastRefill) / 1000;
    this.lastRefill = now;

    this.tokens = Math.min(
      this.capacity,
      this.tokens + delta * this.refillRate
    );
  }

  async acquire(tokens = 1): Promise<void> {
    while (true) {
      this.refill();

      if (this.tokens >= tokens) {
        this.tokens -= tokens;
        return;
      }

      const waitTime =
        ((tokens - this.tokens) / this.refillRate) * 1000;

      await sleep(Math.max(waitTime, 10));
    }
  }

  snapshot() {
    this.refill();
    return {
      capacity: this.capacity,
      available: Math.floor(this.tokens),
      utilizationPercent:
        ((this.capacity - this.tokens) / this.capacity) * 100,
    };
  }
}

// ===========================================================================
// REQUEST QUEUE (Concurrency + Priority + Starvation Safe)
// ===========================================================================

interface QueuedRequest<T> {
  execute: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
  priority: number;
  enqueuedAt: number;
}

class RequestQueue {
  private queue: QueuedRequest<any>[] = [];
  private active = 0;
  private readonly maxConcurrent: number;
  private readonly maxQueueSize = 1000;

  constructor(maxConcurrent = 6) {
    this.maxConcurrent = maxConcurrent;
  }

  add<T>(execute: () => Promise<T>, priority = 5): Promise<T> {
    if (this.queue.length >= this.maxQueueSize) {
      return Promise.reject(
        new Error("API request queue overflow")
      );
    }

    return new Promise((resolve, reject) => {
      this.queue.push({
        execute,
        resolve,
        reject,
        priority,
        enqueuedAt: Date.now(),
      });

      this.process();
    });
  }

  private process() {
    while (
      this.active < this.maxConcurrent &&
      this.queue.length > 0
    ) {
      this.queue.sort((a, b) => {
        if (a.priority !== b.priority) {
          return a.priority - b.priority;
        }
        return a.enqueuedAt - b.enqueuedAt; // starvation safe
      });

      const task = this.queue.shift();
      if (!task) return;

      this.active++;

      task
        .execute()
        .then(task.resolve)
        .catch(task.reject)
        .finally(() => {
          this.active--;
          this.process();
        });
    }
  }

  snapshot() {
    return {
      queued: this.queue.length,
      active: this.active,
      maxConcurrent: this.maxConcurrent,
    };
  }
}

// ===========================================================================
// GLOBAL INSTANCES
// ===========================================================================

const rateLimiter = new RateLimiter(100, 20);
const requestQueue = new RequestQueue(6);

// ===========================================================================
// FETCH CORE
// ===========================================================================

async function executeFetch<T>(
  url: string,
  options: ApiClientOptions
): Promise<T> {
  const {
    timeout = 10000,
    retries = 2,
    skipRateLimit,
    ...fetchOptions
  } = options;

  const requestId = generateRequestId();
  const headers = new Headers(fetchOptions.headers);

  headers.set("x-request-id", requestId);
  headers.set("x-api-client", "pixelstack-web");

  let attempt = 0;

  while (true) {
    attempt++;

    try {
      if (!skipRateLimit) {
        await rateLimiter.acquire(1);
      }

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Request timeout")), timeout)
      );

      const response = (await Promise.race([
        fetch(url, {
          ...fetchOptions,
          headers,
        }),
        timeoutPromise,
      ])) as Response;

      if (!response.ok) {
        if (
          attempt <= retries &&
          [429, 502, 503, 504].includes(response.status)
        ) {
          await sleep(2 ** attempt * 100);
          continue;
        }

        throw new Error(
          `HTTP ${response.status}: ${response.statusText}`
        );
      }

      const contentType =
        response.headers.get("content-type") || "";

      const data = contentType.includes("application/json")
        ? await response.json()
        : ((await response.text()) as any);

      logger.info("API request success", {
        url,
        requestId,
        attempt,
      });

      return data as T;
    } catch (error) {
      logger.warn("API request failed", {
        url,
        requestId,
        attempt,
        error,
      });

      if (attempt > retries) {
        throw error;
      }

      await sleep(2 ** attempt * 100);
    }
  }
}

// ===========================================================================
// PUBLIC API (Backward Compatible)
// ===========================================================================

export async function apiClient<T = unknown>(
  url: string,
  options: ApiClientOptions = {}
): Promise<T> {
  const { queuePriority = 5, skipQueue } = options;

  if (skipQueue) {
    return executeFetch<T>(url, options);
  }

  return requestQueue.add(
    () => executeFetch<T>(url, options),
    queuePriority
  );
}

// ===========================================================================
// METRICS
// ===========================================================================

export function getApiClientStats() {
  return {
    rateLimiter: rateLimiter.snapshot(),
    queue: requestQueue.snapshot(),
  };
}

export function logApiClientStats() {
  logger.info("API Client Stats", getApiClientStats());
}
