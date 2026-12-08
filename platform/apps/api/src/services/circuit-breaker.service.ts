/**
 * Circuit Breaker Service
 * Purpose: Prevent cascade failures from external service outages
 * Pattern: Closed → Open → Half-Open → Closed
 */

import { logger } from '../utils/logger.js';

interface CircuitBreakerConfig {
  failureThreshold: number;      // Number of failures before opening
  successThreshold: number;      // Number of successes to close from half-open
  timeout: number;               // Time in ms before trying half-open
  resetTimeout: number;          // Time in ms before resetting failure count
  fallback?: () => Promise<any>; // Fallback function when circuit is open
}

enum CircuitState {
  CLOSED = 'CLOSED',       // Normal operation
  OPEN = 'OPEN',           // Circuit is open, reject all requests
  HALF_OPEN = 'HALF_OPEN', // Testing if service recovered
}

interface CircuitStats {
  state: CircuitState;
  failures: number;
  successes: number;
  lastFailureTime: number | null;
  lastStateChange: number;
  totalRequests: number;
  totalFailures: number;
  totalSuccesses: number;
}

class CircuitBreaker {
  private config: CircuitBreakerConfig;
  private stats: CircuitStats;
  private name: string;

  constructor(name: string, config: Partial<CircuitBreakerConfig> = {}) {
    this.name = name;
    this.config = {
      failureThreshold: config.failureThreshold || 5,
      successThreshold: config.successThreshold || 2,
      timeout: config.timeout || 60000, // 1 minute
      resetTimeout: config.resetTimeout || 30000, // 30 seconds
      fallback: config.fallback,
    };

    this.stats = {
      state: CircuitState.CLOSED,
      failures: 0,
      successes: 0,
      lastFailureTime: null,
      lastStateChange: Date.now(),
      totalRequests: 0,
      totalFailures: 0,
      totalSuccesses: 0,
    };

    logger.info(`[CircuitBreaker] ${name} initialized with threshold ${this.config.failureThreshold}`);
  }

  /**
   * Execute a function with circuit breaker protection
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.stats.totalRequests++;

    // Check if circuit is open
    if (this.stats.state === CircuitState.OPEN) {
      if (Date.now() - this.stats.lastStateChange >= this.config.timeout) {
        // Timeout expired, try half-open
        this.transitionTo(CircuitState.HALF_OPEN);
        logger.info(`[CircuitBreaker] ${this.name} transitioning to HALF_OPEN`);
      } else {
        // Circuit still open, reject immediately
        logger.warn(`[CircuitBreaker] ${this.name} is OPEN, rejecting request`);
        if (this.config.fallback) {
          return this.config.fallback();
        }
        throw new Error(`Circuit breaker ${this.name} is OPEN`);
      }
    }

    try {
      const result = await this.withTimeout(fn);
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  /**
   * Run fn with a hard execution timeout so slow operations fail fast.
   */
  private async withTimeout<T>(fn: () => Promise<T>): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        fn(),
        new Promise<T>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`Circuit breaker ${this.name} timed out after ${this.config.timeout}ms`)),
            this.config.timeout,
          );
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /**
   * Handle successful execution
   */
  private onSuccess(): void {
    this.stats.successes++;
    this.stats.totalSuccesses++;

    if (this.stats.state === CircuitState.HALF_OPEN) {
      if (this.stats.successes >= this.config.successThreshold) {
        // Service recovered, close circuit
        this.transitionTo(CircuitState.CLOSED);
        this.stats.failures = 0;
        this.stats.successes = 0;
        logger.info(`[CircuitBreaker] ${this.name} recovered, transitioning to CLOSED`);
      }
    } else if (this.stats.state === CircuitState.CLOSED) {
      // Reset failure count after successful execution
      if (this.stats.lastFailureTime && Date.now() - this.stats.lastFailureTime > this.config.resetTimeout) {
        this.stats.failures = 0;
      }
    }
  }

  /**
   * Handle failed execution
   */
  private onFailure(): void {
    this.stats.failures++;
    this.stats.totalFailures++;
    this.stats.lastFailureTime = Date.now();

    if (this.stats.state === CircuitState.HALF_OPEN) {
      // Failed while testing, reopen circuit
      this.transitionTo(CircuitState.OPEN);
      this.stats.successes = 0;
      logger.warn(`[CircuitBreaker] ${this.name} failed in HALF_OPEN, reopening circuit`);
    } else if (this.stats.state === CircuitState.CLOSED) {
      if (this.stats.failures >= this.config.failureThreshold) {
        // Too many failures, open circuit
        this.transitionTo(CircuitState.OPEN);
        logger.error(`[CircuitBreaker] ${this.name} threshold exceeded, opening circuit`);
      }
    }
  }

  /**
   * Transition to new state
   */
  private transitionTo(newState: CircuitState): void {
    const oldState = this.stats.state;
    this.stats.state = newState;
    this.stats.lastStateChange = Date.now();
    logger.info(`[CircuitBreaker] ${this.name} state: ${oldState} → ${newState}`);
  }

  /**
   * Get current stats
   */
  getStats(): CircuitStats & { name: string; config: CircuitBreakerConfig } {
    return {
      name: this.name,
      ...this.stats,
      config: this.config,
    };
  }

  /**
   * Force open circuit (for testing or manual override)
   */
  forceOpen(): void {
    this.transitionTo(CircuitState.OPEN);
    logger.warn(`[CircuitBreaker] ${this.name} manually opened`);
  }

  /**
   * Force close circuit (for testing or manual override)
   */
  forceClose(): void {
    this.transitionTo(CircuitState.CLOSED);
    this.stats.failures = 0;
    this.stats.successes = 0;
    logger.info(`[CircuitBreaker] ${this.name} manually closed`);
  }

  /**
   * Reset all stats
   */
  reset(): void {
    this.stats = {
      state: CircuitState.CLOSED,
      failures: 0,
      successes: 0,
      lastFailureTime: null,
      lastStateChange: Date.now(),
      totalRequests: 0,
      totalFailures: 0,
      totalSuccesses: 0,
    };
    logger.info(`[CircuitBreaker] ${this.name} reset`);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// Circuit Breaker Instances for External Services
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Saleor GraphQL API Circuit Breaker
 */
export const saleorCircuitBreaker = new CircuitBreaker('Saleor-API', {
  failureThreshold: 5,
  successThreshold: 2,
  timeout: 30000, // 30 seconds
  resetTimeout: 60000, // 1 minute
  fallback: async () => {
    logger.warn('[CircuitBreaker] Saleor is DOWN, returning cached/fallback data');
    return {
      data: null,
      errors: [{ message: 'Saleor service temporarily unavailable' }],
      fromCache: true,
    };
  },
});

/**
 * Saleor GraphQL Circuit Breaker for WRITE/critical paths (cart, checkout,
 * admin, auth). No fallback — a mutation that cannot reach Saleor must FAIL
 * FAST so the caller surfaces an error to the user instead of silently
 * proceeding with null data.
 */
export const saleorGraphqlBreaker = new CircuitBreaker('Saleor-GraphQL', {
  failureThreshold: 5,
  successThreshold: 2,
  timeout: 10000, // 10 seconds hard cap per CLAUDE.md performance rules
  resetTimeout: 60000,
});

/**
 * Payload CMS Circuit Breaker
 */
export const payloadCircuitBreaker = new CircuitBreaker('Payload-CMS', {
  failureThreshold: 3,
  successThreshold: 2,
  timeout: 45000, // 45 seconds
  resetTimeout: 60000,
  fallback: async () => {
    logger.warn('[CircuitBreaker] Payload CMS is DOWN, returning empty layout');
    return {
      data: [],
      meta: { pagination: { total: 0 } },
      fromCache: true,
    };
  },
});

/**
 * Payment Gateway Circuit Breaker
 */
export const paymentCircuitBreaker = new CircuitBreaker('Payment-Gateway', {
  failureThreshold: 3,
  successThreshold: 1,
  timeout: 20000, // 20 seconds
  resetTimeout: 30000,
  fallback: async () => {
    logger.error('[CircuitBreaker] Payment gateway is DOWN');
    throw new Error('Payment service temporarily unavailable. Please try again later.');
  },
});

/**
 * MinIO/S3 Storage Circuit Breaker
 */
export const storageCircuitBreaker = new CircuitBreaker('MinIO-Storage', {
  failureThreshold: 5,
  successThreshold: 2,
  timeout: 30000,
  resetTimeout: 60000,
  fallback: async () => {
    logger.warn('[CircuitBreaker] Storage is DOWN, returning placeholder');
    return {
      url: '/images/placeholder.png',
      fromCache: true,
    };
  },
});

/**
 * SMS Gateway Circuit Breaker (sms.ir)
 * No fallback — a code that cannot be delivered must fail fast so the user is
 * told to retry instead of waiting on a hung HTTP call to the SMS provider.
 */
export const smsCircuitBreaker = new CircuitBreaker('SMS-Gateway', {
  failureThreshold: 3,
  successThreshold: 2,
  timeout: 15000, // 15 seconds hard cap on the SMS provider call
  resetTimeout: 30000,
  fallback: async () => {
    logger.error('[CircuitBreaker] SMS gateway is DOWN');
    throw new Error('SMS service temporarily unavailable. Please try again in a few minutes.');
  },
});

/**
 * Email Gateway Circuit Breaker (SMTP/nodemailer)
 * Same policy as SMS — delivery failures must surface to the user immediately.
 */
export const emailCircuitBreaker = new CircuitBreaker('Email-Gateway', {
  failureThreshold: 3,
  successThreshold: 2,
  timeout: 15000,
  resetTimeout: 30000,
  fallback: async () => {
    logger.error('[CircuitBreaker] Email gateway is DOWN');
    throw new Error('Email service temporarily unavailable. Please try again in a few minutes.');
  },
});

/**
 * Google OAuth tokeninfo Circuit Breaker
 * No fallback — an unreachable Google means the login attempt must fail fast.
 */
export const googleOAuthBreaker = new CircuitBreaker('Google-OAuth', {
  failureThreshold: 3,
  successThreshold: 2,
  timeout: 10000,
  resetTimeout: 30000,
});

/**
 * LLDAP admin backend Circuit Breaker
 * No fallback — admin directory operations must fail fast when LLDAP is down.
 */
export const lldapBreaker = new CircuitBreaker('LLDAP-Admin', {
  failureThreshold: 3,
  successThreshold: 2,
  timeout: 10000,
  resetTimeout: 30000,
});

/**
 * Get stats for all circuit breakers
 */
export function getAllCircuitBreakerStats() {
  return {
    saleor: saleorCircuitBreaker.getStats(),
    saleorGraphql: saleorGraphqlBreaker.getStats(),
    payload: payloadCircuitBreaker.getStats(),
    payment: paymentCircuitBreaker.getStats(),
    storage: storageCircuitBreaker.getStats(),
    sms: smsCircuitBreaker.getStats(),
    email: emailCircuitBreaker.getStats(),
    googleOAuth: googleOAuthBreaker.getStats(),
    lldap: lldapBreaker.getStats(),
  };
}

/**
 * Export CircuitBreaker class for custom instances
 */
export { CircuitBreaker, CircuitState };
export type { CircuitBreakerConfig, CircuitStats };
