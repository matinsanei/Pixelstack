// src/db/tenant-pool.ts
//
// Central choke-point for Phase-1 multi-tenancy (shared schema + RLS).
//
// Problem: 60+ call sites use `db`/`readDb` directly (no explicit
// transactions), but Postgres RLS needs `app.current_shop` set on the
// connection AND PgBouncer runs in transaction mode (bare SET leaks across
// pooled checkouts). Rewriting every call site is not an option.
//
// Solution: wrap `pool.connect()` once per pool. Every checked-out client
// gets a `query` interceptor with a tiny state machine:
//   - plain query outside a txn  → BEGIN; SET LOCAL; query; COMMIT
//   - query inside an explicit txn → SET LOCAL; query (re-issued every time,
//     so ROLLBACK TO SAVEPOINT can't silently drop it)
//   - BEGIN/COMMIT/ROLLBACK       → pass through + track depth
//   - SET/SHOW/RESET/COPY/LISTEN… → pass through untouched (session commands
//     must never be wrapped: SET LOCAL outside a txn is an error, bare SET
//     inside our auto-txn would leak to the next checkout)
//
// Guarantees:
//   - 100% coverage: db, readDb (replicas), dbPrimary/dbReplica all flow
//     through wrapped pools. No call-site changes required.
//   - Fail-closed: RLS is FORCE + current_setting(..., true) → NULL when
//     unset → zero rows. A missing context breaks loudly in tests, never
//     leaks across shops.
//   - Re-entrancy safe: explicit `db.transaction()` blocks are detected and
//     never double-wrapped (early COMMIT would release FOR UPDATE locks and
//     reintroduce the race conditions this codebase already fixed).
//   - Release resets state, so a leaked mid-transaction checkout can't poison
//     the next borrower of the same physical connection.
//
// Cost: +2 round trips per auto-wrapped query (BEGIN/COMMIT), +1 inside
// explicit txns. Acceptable on the LAN; hot paths can adopt explicit
// transactions later (Phase 2).

import type pkg from "pg";
import { RequestContextStore } from "../core/request-context.js";

const TX_STATE = Symbol("tenantTxState");
const WRAPPED = Symbol("tenantWrapped");

interface TxState {
  inTx: boolean;
}

/** Strict allowlist: interpolated into SET LOCAL (which takes no bind params). */
export function sanitizeShopId(raw: unknown): string {
  const cleaned = String(raw ?? "default")
    .replace(/[^a-z0-9_-]/gi, "")
    .slice(0, 64);
  return cleaned || "default";
}

function queryText(firstArg: unknown): string | null {
  if (typeof firstArg === "string") return firstArg;
  if (
    firstArg !== null &&
    typeof firstArg === "object" &&
    typeof (firstArg as { text?: unknown }).text === "string"
  ) {
    return (firstArg as { text: string }).text;
  }
  return null;
}

const TX_OPEN = /^\s*(begin|start\s+transaction)\s*;?\s*$/i;
const TX_CLOSE = /^\s*(commit|end|abort|rollback)\s*;?\s*$/i;
// Session-level / non-transactional commands: never auto-wrap.
const PASSTHROUGH =
  /^\s*(set\s|reset\s|show\s|discard\s|listen\s|unlisten\s|notify\s|copy\s|deallocate\s|prepare\s|execute\s)/i;

type QueryFn = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ...args: any[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
) => Promise<any>;

function getState(client: object): TxState {
  const record = client as unknown as Record<symbol, TxState | undefined>;
  let state = record[TX_STATE];
  if (!state) {
    state = { inTx: false };
    record[TX_STATE] = state;
  }
  return state;
}

function currentShop(): string {
  return sanitizeShopId(RequestContextStore.get().shopId);
}

function wrapClient(client: pkg.PoolClient): pkg.PoolClient {
  const marker = client as unknown as Record<symbol, boolean | undefined>;
  if (marker[WRAPPED]) return client; // idempotent: same client, two checkouts
  marker[WRAPPED] = true;

  const origQuery = client.query.bind(client) as QueryFn;
  const origRelease = client.release.bind(client);

  // Callback-consumer contract (pg-pool always calls client.query with a
  // trailing callback and IGNORES the returned promise): control statements
  // (BEGIN/SET LOCAL/COMMIT/ROLLBACK) that fail after the consumer's socket
  // died (pool.end() teardown race → "Connection terminated") used to reject
  // the wrapper's own promise with NO reader — vitest/server saw 3 dangling
  // unhandledRejections. Now: callback-style callers get the error through
  // their callback (mirrors raw pg semantics exactly); promise-style callers
  // get a promise whose rejection is entirely theirs to handle. The
  // additional control statements are "observed" so even a wrapper crash can
  // never leave a dangling control-query rejection behind.
  const observe = (p: unknown): Promise<unknown> => {
    if (p && typeof (p as Promise<unknown>).catch === "function") {
      (p as Promise<unknown>).catch(() => {});
    }
    return p as Promise<unknown>;
  };

  client.query = ((...args: unknown[]) => {
    let callback: ((err: unknown, res?: unknown) => void) | undefined;
    if (typeof args[args.length - 1] === "function") {
      callback = args.pop() as (err: unknown, res?: unknown) => void;
    }
    const wrapped = (async (): Promise<unknown> => {
      const text = queryText(args[0]);
      const state = getState(client);

      if (text !== null) {
        if (TX_OPEN.test(text)) {
          state.inTx = true;
          return origQuery(...args);
        }
        if (TX_CLOSE.test(text)) {
          state.inTx = false;
          return origQuery(...args);
        }
        if (PASSTHROUGH.test(text)) {
          return origQuery(...args);
        }
      }

      const shop = currentShop();

      if (!state.inTx) {
        await observe(origQuery("BEGIN"));
        try {
          await observe(origQuery(`SET LOCAL app.current_shop = '${shop}'`));
          const result = await observe(origQuery(...args));
          await observe(origQuery("COMMIT"));
          return result;
        } catch (error) {
          try {
            await observe(origQuery("ROLLBACK"));
          } catch {
            // Rollback failure: surface the original error, connection is
            // discarded by the pool on next error anyway.
          }
          throw error;
        }
      }

      // Inside an explicit transaction: re-issue every time so
      // ROLLBACK TO SAVEPOINT can't silently drop the setting.
      await observe(origQuery(`SET LOCAL app.current_shop = '${currentShop()}'`));
      return origQuery(...args);
    })();

    if (callback) {
      wrapped.then(
        (result) => callback(null, result),
        (error) => callback(error),
      );
      return undefined; // pg-pool contract: callback path, no promise used
    }
    return wrapped;
  }) as typeof client.query;

  client.release = ((...releaseArgs: unknown[]) => {
    try {
      getState(client).inTx = false;
    } catch {
      // Never break release.
    }
    return (origRelease as QueryFn)(...releaseArgs);
  }) as typeof client.release;

  return client;
}

/**
 * Wrap a pg Pool so every checkout carries the tenant context.
 * Composes with existing connect wrappers (e.g. retry logic): apply LAST,
 * so this wrapper sees the final client.
 */
export function wrapPoolWithTenant<P extends pkg.Pool>(targetPool: P): P {
  const innerConnect = targetPool.connect.bind(targetPool) as (
    ...args: unknown[]
  ) => Promise<pkg.PoolClient>;

  const wrappedConnect = async (...args: unknown[]) => {
    const last = args[args.length - 1];
    const callback = typeof last === "function" ? last : undefined;
    if (callback !== undefined) args = args.slice(0, -1);

    try {
      const client = await innerConnect(...args);
      wrapClient(client);
      if (callback !== undefined) {
        (
          callback as (
            err: Error | null,
            client?: pkg.PoolClient,
            release?: () => void,
          ) => void
        )(null, client, client.release.bind(client));
        return undefined;
      }
      return client;
    } catch (error) {
      if (callback !== undefined) {
        (callback as (err: Error) => void)(
          error instanceof Error ? error : new Error(String(error)),
        );
        return undefined;
      }
      throw error;
    }
  };

  (targetPool as unknown as { connect: unknown }).connect = wrappedConnect;
  return targetPool;
}
