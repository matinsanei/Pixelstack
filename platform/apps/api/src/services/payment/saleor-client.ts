import { logger } from '../../utils/logger.js';

const SALEOR_TIMEOUT_MS = 10_000;
const MAX_RETRIES = 3;
const CIRCUIT_BREAKER_THRESHOLD = 5;
const CIRCUIT_BREAKER_RESET_MS = 60_000;

let consecutiveFailures = 0;
let lastFailureTime = 0;
let circuitOpen = false;

function isCircuitOpen(): boolean {
  if (!circuitOpen) return false;
  if (Date.now() - lastFailureTime > CIRCUIT_BREAKER_RESET_MS) {
    circuitOpen = false;
    consecutiveFailures = 0;
    logger.info('[CircuitBreaker] Circuit reset — allowing requests');
    return false;
  }
  return true;
}

function recordFailure(): void {
  consecutiveFailures++;
  lastFailureTime = Date.now();
  if (consecutiveFailures >= CIRCUIT_BREAKER_THRESHOLD) {
    circuitOpen = true;
    logger.error(`[CircuitBreaker] OPEN after ${consecutiveFailures} consecutive failures`);
  }
}

function recordSuccess(): void {
  consecutiveFailures = 0;
  circuitOpen = false;
}

export async function saleorGraphQLWithRetry(
  query: string,
  variables: any,
  saleorApiUrl: string,
  authToken: string,
): Promise<any> {
  if (isCircuitOpen()) {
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
            recordFailure();
            throw new Error(`Saleor HTTP ${response.status}: ${response.statusText}`);
          }
          throw new Error(`Saleor HTTP ${response.status}: ${response.statusText}`);
        }

        const result = await response.json();
        recordSuccess();
        return result;
      } finally {
        clearTimeout(timeout);
      }
    } catch (error: any) {
      lastError = error;

      // 4xx = bad request/auth — don't retry, don't burn circuit breaker slots
      const is4xx = /HTTP 4\d\d/.test(error.message);
      if (!is4xx) recordFailure();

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

export function getCircuitBreakerStatus(): {
  isOpen: boolean;
  consecutiveFailures: number;
  lastFailureTime: number;
} {
  return {
    isOpen: circuitOpen,
    consecutiveFailures,
    lastFailureTime,
  };
}
