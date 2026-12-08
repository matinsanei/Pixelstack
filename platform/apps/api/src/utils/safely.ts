import { logger } from "./logger.js";

/**
 * Fire-and-forget a background promise WITHOUT risking the worker.
 *
 * Bare `void someAsyncCall()` turns ANY later rejection (DB blip, Redis
 * timeout, closed socket) into an unhandled rejection — and the server
 * kill-switch exits the worker on those. During incidents that converts one
 * failed side-effect (telemetry, cache invalidation, push fan-out) into a
 * full worker death + cold restart, which deepens the incident.
 *
 * Rule: every floating promise in request paths goes through safely().
 * The operation already failed — we log it with its stack (the trace shows
 * the true origin) and keep serving.
 */
export function safely(promise: Promise<unknown>, label = "background"): void {
  promise.catch((error: unknown) => {
    logger.error(
      `[background:${label}] failed (worker survives):`,
      error instanceof Error ? (error.stack ?? error.message) : String(error),
    );
  });
}
