import { logger } from '../../utils/logger.js';
import { RequestContextStore } from '../../core/request-context.js';
import { getShop, resolveShop, requireShopNode } from '../../config/shops.js';
import { getSecret } from '../secret-store.service.js';

const SALEOR_TIMEOUT_MS = 10_000;
const MAX_RETRIES = 3;
const CIRCUIT_BREAKER_THRESHOLD = 5;
const CIRCUIT_BREAKER_RESET_MS = 60_000;

// Fleet: breaker state is per engine URL (one deaf engine must not silence
// the others). Single-shop deployments have exactly one key — identical
// behavior to the old global breaker.
interface BreakerState {
  consecutiveFailures: number;
  lastFailureTime: number;
  circuitOpen: boolean;
}

const breakers = new Map<string, BreakerState>();

function breakerFor(key: string): BreakerState {
  let b = breakers.get(key);
  if (!b) {
    b = { consecutiveFailures: 0, lastFailureTime: 0, circuitOpen: false };
    breakers.set(key, b);
  }
  return b;
}

function isCircuitOpen(b: BreakerState): boolean {
  if (!b.circuitOpen) return false;
  if (Date.now() - b.lastFailureTime > CIRCUIT_BREAKER_RESET_MS) {
    b.circuitOpen = false;
    b.consecutiveFailures = 0;
    logger.info('[CircuitBreaker] Circuit reset — allowing requests');
    return false;
  }
  return true;
}

function recordFailure(b: BreakerState): void {
  b.consecutiveFailures++;
  b.lastFailureTime = Date.now();
  if (b.consecutiveFailures >= CIRCUIT_BREAKER_THRESHOLD) {
    b.circuitOpen = true;
    logger.error(`[CircuitBreaker] OPEN after ${b.consecutiveFailures} consecutive failures`);
  }
}

function recordSuccess(b: BreakerState): void {
  b.consecutiveFailures = 0;
  b.circuitOpen = false;
}

export async function saleorGraphQLWithRetry(
  query: string,
  variables: any,
  saleorApiUrl: string,
  authToken: string,
): Promise<any> {
  const breaker = breakerFor(saleorApiUrl || 'default');
  if (isCircuitOpen(breaker)) {
    throw new Error('Saleor API circuit breaker is OPEN — request blocked');
  }

  let lastError: Error | null = null;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const fetch = (await import('node-fetch')).default;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), SALEOR_TIMEOUT_MS);

      try {
        const response = await fetch(saleorApiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`,
          },
          body: JSON.stringify({ query, variables }),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (!response.ok) {
          // 4xx errors are client-side (bad query / invalid token) — retrying
          // them wastes time and trips the circuit breaker. Only retry on 5xx
          // (server-side transient failures) and network errors.
          const is4xx = response.status >= 400 && response.status < 500;
          if (is4xx) {
            recordFailure(breaker);
            throw new Error(`Saleor HTTP ${response.status}: ${response.statusText}`);
          }
          throw new Error(`Saleor HTTP ${response.status}: ${response.statusText}`);
        }

        const result = await response.json();
        recordSuccess(breaker);
        return result;
      } finally {
        clearTimeout(timeout);
      }
    } catch (error: any) {
      lastError = error;

      // 4xx = bad request/auth — don't retry, don't burn circuit breaker slots
      const is4xx = /HTTP 4\d\d/.test(error.message);
      if (!is4xx) recordFailure(breaker);

      if (error.name === 'AbortError') {
        logger.warn(`[SaleorRetry] Timeout on attempt ${attempt + 1}/${MAX_RETRIES}`);
      } else {
        logger.warn(`[SaleorRetry] Error on attempt ${attempt + 1}/${MAX_RETRIES}: ${error.message}`);
      }

      // Don't retry 4xx — it won't succeed on retry
      if (is4xx) break;

      if (attempt < MAX_RETRIES - 1) {
        const delay = Math.min(1000 * Math.pow(2, attempt), 10_000);
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }

  throw lastError || new Error('Saleor request failed after all retries');
}

/**
 * Fleet-aware variant: resolves engine URL + token from the request's shop
 * (or an explicit shopId for background jobs) instead of taking them as
 * arguments. `tokenKey` selects which secret to use: 'admin' (default) or
 * 'app' (PAYMENT_APP_TOKEN[_<SHOP>]).
 */
export async function saleorGraphQLForShop(
  query: string,
  variables: any,
  opts: { shopId?: string; tokenKey?: 'admin' | 'app' } = {},
): Promise<any> {
  const shop = opts.shopId
    ? (getShop(opts.shopId) ?? resolveShop({}))
    : resolveShop({ channelSlug: RequestContextStore.get().channelSlug });
  // Admin tokens live in the secret store (DB + env); app tokens are
  // env-only today. Per-shop keys fall back to the legacy single values.
  const token =
    opts.tokenKey === 'app'
      ? (process.env[shop.appTokenKey || ''] || process.env.PAYMENT_APP_TOKEN || '')
      : (getSecret(shop.adminTokenKey) || '');
  // Fail-closed: unprovisioned shops throw instead of hitting the default
  // engine (cross-shop product leak). Default shop always resolves.
  const { engineUrl } = requireShopNode(shop.id);
  return saleorGraphQLWithRetry(query, variables, engineUrl, token);
}

export async function saleorGraphQLPublic(
  query: string,
  variables: any,
  saleorApiUrl: string,
): Promise<any> {
  const fetch = (await import('node-fetch')).default;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SALEOR_TIMEOUT_MS);

  try {
    const response = await fetch(saleorApiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`Saleor HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  } finally {
    clearTimeout(timeout);
  }
}

export function getCircuitBreakerStatus(shopUrl?: string): {
  isOpen: boolean;
  consecutiveFailures: number;
  lastFailureTime: number;
} {
  const b = shopUrl ? (breakers.get(shopUrl) ?? { consecutiveFailures: 0, lastFailureTime: 0, circuitOpen: false }) : { consecutiveFailures: 0, lastFailureTime: 0, circuitOpen: false };
  return {
    isOpen: b.circuitOpen,
    consecutiveFailures: b.consecutiveFailures,
    lastFailureTime: b.lastFailureTime,
  };
}
