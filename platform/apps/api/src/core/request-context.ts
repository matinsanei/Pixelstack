// src/core/request-context.ts
//
// Propagates per-request channel/locale context through the entire async call
// stack without explicit parameter threading. Uses Node.js AsyncLocalStorage,
// which carries the store across all async operations (Promises, IO callbacks,
// timers) initiated within the same request lifecycle.
//
// Services call RequestContextStore.get() to read the current context.
// Outside a request (cron jobs, reconciliation) the store is absent and
// get() returns env-configured defaults, keeping background jobs functional.

import { AsyncLocalStorage } from 'async_hooks';

export interface RequestContext {
  channelSlug: string;
  locale: string;
  /** Fleet shop owning this request (resolves to "default" pre-fleet). */
  shopId: string;
}

const _storage = new AsyncLocalStorage<RequestContext>();

const DEFAULT_CHANNEL = process.env.CHANNEL || 'default-channel';
const DEFAULT_LOCALE  = process.env.LOCALE  || 'en';

const FALLBACK_CONTEXT: RequestContext = {
  channelSlug: DEFAULT_CHANNEL,
  locale:      DEFAULT_LOCALE,
  shopId:      'default',
};

export const RequestContextStore = {
  /**
   * Run fn() and all its async descendants within the given context.
   * Called exclusively by the request-context middleware.
   */
  run<T>(context: RequestContext, fn: () => T): T {
    return _storage.run(context, fn) as T;
  },

  /**
   * Retrieve the active context for the current async execution chain.
   * Returns env-defaults when called outside a request (e.g. cron jobs).
   */
  get(): RequestContext {
    return _storage.getStore() ?? FALLBACK_CONTEXT;
  },
};
