# Pre-Deployment Checklist — Concurrency, Race Conditions & Scale

**Platform:** PixelStack Enterprise — Custom API (`platform/apps/api`)
**Date:** 2026-07-23
**Scale Target:** High-traffic production (1000+ concurrent users)
**Severity:** MUST = blocks deployment | SHOULD = fix before scale | NICE = post-launch

---

## 1. CART — Race Conditions & Data Integrity

### 1.1 [MUST] Cart JSONB "Last Write Wins" Race Condition
**File:** `src/services/cartLocal.service.ts:40-68`
**Problem:** `addItem`, `updateItemQuantity`, `removeItem` all do `SELECT cart → modify in JS → UPDATE cart`. Two concurrent requests (e.g., user clicks "Add to Cart" twice fast, or opens two tabs) will both read the same cart state, and the second write overwrites the first.
**Impact:** Items silently disappear from cart. Customer pays for items they didn't order.
**Fix:** Use `SELECT ... FOR UPDATE` or `UPDATE ... SET items = items || ...` with a PostgreSQL-level atomic JSONB merge.

```sql
-- Atomic add: append item if variantId not present, else increment quantity
UPDATE carts
SET items = (
  SELECT jsonb_agg(
    CASE
      WHEN elem->>'variantId' = $variantId
      THEN jsonb_set(elem, '{quantity}', ((elem->>'quantity')::int + $qty)::text::jsonb)
      ELSE elem
    END
  )
  FROM jsonb_array_elements(items) AS elem
)
WHERE user_id = $userId AND NOT EXISTS (
  SELECT 1 FROM jsonb_array_elements(items) e WHERE e->>'variantId' = $variantId
);
```

### 1.2 [MUST] Cart Merge Race Condition
**File:** `src/services/cartLocal.service.ts:190-205`
**Problem:** `mergeGuestCartToUser` iterates guest items and calls `addItem()` one by one. If user has 2 tabs open during login, or a checkout is in progress concurrently, items can be duplicated or lost.
**Impact:** Double items in cart → double charges, or lost items → customer complains.
**Fix:** Wrap entire merge in a single DB transaction with `FOR UPDATE` on both carts:

```typescript
await db.transaction(async (tx) => {
  const [guestCart] = await tx.select().from(carts)
    .where(eq(carts.guestId, guestId)).for('update');
  const [userCart] = await tx.select().from(carts)
    .where(eq(carts.userId, userId)).for('update');
  // ... merge logic ...
  await tx.delete(carts).where(eq(carts.guestId, guestId));
});
```

### 1.3 [MUST] Checkout Reads Cart Without Lock
**File:** `src/api/payment.routes.ts:120`
**Problem:** `getCartItemsEnriched(owner)` reads cart without locking. Between read and order creation, another request can modify the cart (add/remove items). The order is created with stale cart data.
**Impact:** Order contains wrong items, wrong total, or items that were already removed.
**Fix:** Add `FOR UPDATE` lock on cart row at checkout start, hold until order is created and cart is cleared:

```typescript
const cart = await db.execute(sql`
  SELECT * FROM carts WHERE user_id = $1 OR guest_id = $1 FOR UPDATE
`);
```

### 1.4 [MUST] Double Checkout Prevention
**File:** `src/api/payment.routes.ts:173`
**Problem:** Two concurrent checkout requests for the same user can both read the cart, both create orders, and both clear the cart. The user gets 2 orders, 2 charges.
**Impact:** Double billing, customer complaints, chargeback risk.
**Fix:** Acquire advisory lock or use `SELECT ... FOR UPDATE` on the cart before order creation:

```sql
SELECT id FROM carts WHERE user_id = $1 FOR UPDATE;
-- If locked, second request blocks or returns error
```

---

## 2. PAYMENT — Concurrency & Idempotency

### 2.1 [MUST] Callback Double-Processing Race
**File:** `src/api/payment.routes.ts:250`
**Problem:** `if (order && !order.saleor_order_id)` is a TOCTOU race. Two concurrent callbacks (network retry from ZarinPal) can both pass this check, both create Saleor checkouts, and both complete orders.
**Impact:** Double Saleor orders, double shipment, financial discrepancy.
**Fix:** Use `SELECT ... FOR UPDATE` on the order row before processing:

```typescript
const lockedOrder = await db.execute(sql`
  SELECT o.* FROM orders o
  JOIN payment_transactions t ON t.order_id = o.id
  WHERE t.id = ${txId}::uuid FOR UPDATE
`);
if (!lockedOrder.rows[0] || lockedOrder.rows[0].saleor_order_id) {
  // Already processed, skip
  res.redirect(FRONTEND_URL + '/en/order-success?txId=' + txId);
  return;
}
```

### 2.2 [MUST] Payment Service Callback TOCTOU
**File:** `src/services/payment/payment.service.ts:125-128`
**Problem:** `handleCallback` checks `if (tx.status === 'success' || tx.status === 'failed')` then proceeds to verify. Two concurrent callbacks can both pass this check.
**Fix:** Use `SELECT ... FOR UPDATE` on the transaction row:

```sql
SELECT * FROM payment_transactions WHERE id = $1 FOR UPDATE
```

### 2.3 [SHOULD] Refund Race Condition
**File:** `src/services/payment/payment.service.ts:213-252`
**Problem:** Two concurrent refund requests for the same transaction can both pass the eligibility check, both call the gateway, and both update status. User gets double refund.
**Fix:** Lock the transaction row with `FOR UPDATE` before refunding.

### 2.4 [MUST] Order Creation + Payment Not Atomic
**File:** `src/api/payment.routes.ts:157-198`
**Problem:** Order is created (lines 157-169), items are inserted (lines 173-194), then payment is initiated (line 198). If payment fails, the order exists but has no payment → orphaned order. If the server crashes between order creation and payment, same orphaned order.
**Impact:** Orphaned orders accumulate, inventory locked, customer sees "pending" forever.
**Fix:** Wrap order creation + payment initiation in a try/catch with rollback:

```typescript
try {
  const result = await paymentService.initiatePayment(orderId, gatewaySlug, currency);
  // ... return response
} catch (paymentErr) {
  // Delete the order and items if payment initiation fails
  await db.execute(sql`DELETE FROM order_items WHERE order_id = ${orderId}::uuid`);
  await db.execute(sql`DELETE FROM orders WHERE id = ${orderId}::uuid`);
  throw paymentErr;
}
```

---

## 3. AUTH — Concurrency & Security

### 3.1 [MUST] Registration Race Condition (C4 from audit)
**File:** `src/services/auth-orchestrator/user-registration.service.ts:16-26`
**Problem:** `SELECT check → INSERT` without transaction. Two concurrent requests with same email can both pass the check. DB unique constraint will throw, but the error is a raw 500, not a clean 409.
**Impact:** Duplicate accounts, 500 errors, poor UX.
**Fix:** Catch `unique_violation` error code and return 409:

```typescript
} catch (error: any) {
  if (error.code === '23505') { // unique_violation
    const e = new Error('User with this email already exists.');
    e.statusCode = 409;
    throw e;
  }
  throw error;
}
```

### 3.2 [MUST] Timing Attack — Email Enumeration (H1 from audit)
**File:** `src/services/auth-orchestrator/user-login.service.ts:20-24`
**Problem:** When email not found, throws immediately (~6ms). When email exists, bcrypt runs (~100ms). Response time difference reveals valid emails.
**Impact:** Attackers build target lists for credential stuffing.
**Fix:** Always run bcrypt comparison:

```typescript
const dummyHash = '$2b$10$xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx';
const hashToCompare = user?.passwordHash || dummyHash;
const isPasswordValid = await comparePassword(password, hashToCompare);
if (!user || !isPasswordValid) {
  throw new Error('Invalid email or password.');
}
```

### 3.3 [MUST] Superuser Bypass (C1 from audit)
**File:** `src/api/auth-controller/handlers/email-password.handlers.js:52-83`
**Problem:** Hardcoded credentials `admin@pixelstack.cloud / adminps1234` with fallback in config. Anyone who discovers these gets admin access.
**Impact:** Full system compromise.
**Fix:**
1. Remove hardcoded fallback from `config/index.ts:12-13`
2. Crash on startup if `ADMIN_EMAIL` or `ADMIN_PASSWORD` not set
3. Use bcrypt for comparison
4. Remove superuser interception entirely; create real admin user via migration

### 3.4 [SHOULD] Login Method Info Leak (M2 from audit)
**File:** `src/services/auth-orchestrator/user-login.service.ts:26-29`
**Problem:** `'This account uses a different login method.'` reveals account type.
**Fix:** Return same `'Invalid email or password.'` for all failure cases.

### 3.5 [MUST] Refresh Token Cookie Missing Secure Flag (C2 from audit)
**File:** `src/api/auth-controller/handlers/email-password.handlers.js:65`
**Problem:** `secure: false` hardcoded in superuser path.
**Fix:** Use `process.env.NODE_ENV === 'production'` like the middleware does.

---

## 4. RATE LIMITING — TOCTOU & Distribution

### 4.1 [MUST] Rate Limiter Two-Step Non-Atomic
**File:** `src/middleware/rate-limiter.middleware.ts:78-112`
**Problem:** Rate limiter does two separate Redis `MULTI` calls:
1. `ZREMRANGEBYSCORE + ZCARD` (read count)
2. `ZADD + EXPIRE` (increment)

Between step 1 and step 2, another request can also pass the check. Under high concurrency, actual count can exceed `max` by N (number of concurrent requests in the window).
**Impact:** Rate limit bypass under burst traffic.
**Fix:** Use a single Redis transaction or Lua script:

```lua
-- Lua script: atomic check-and-increment
local key = KEYS[1]
local window = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
local count = redis.call('ZCARD', key)
if count >= limit then return 0 end
redis.call('ZADD', key, now, now .. '-' .. math.random())
redis.call('EXPIRE', key, math.ceil(window / 1000))
return 1
```

### 4.2 [SHOULD] Rate Limiter Key Collision
**File:** `src/middleware/rate-limiter.middleware.ts:42-55`
**Problem:** Default key uses `req.ip` which can be `undefined` for direct connections. Also `x-forwarded-for` header can be spoofed if proxy is misconfigured.
**Fix:** Validate IP format, fallback to a session-based key.

---

## 5. DB CONNECTION — Pool & Pooling

### 5.1 [MUST] PgBouncer Transaction Pooling vs FOR UPDATE
**File:** `src/config/drizzle.ts:29-45`
**Problem:** PgBouncer in `transaction` pooling mode does NOT support `SELECT ... FOR UPDATE` correctly across pool reuses. If the connection is returned to the pool between the `FOR UPDATE` and the subsequent `UPDATE`, the lock is released.
**Impact:** All locking strategies above are ineffective if PgBouncer is in transaction mode.
**Fix:** Either:
- Switch PgBouncer to `session` mode (loses connection multiplexing)
- Use PostgreSQL `advisory locks` which are session-independent
- Ensure `FOR UPDATE` and subsequent `UPDATE` happen on the same connection (use `db.transaction()` which holds a single connection)

### 5.2 [SHOULD] Pool Exhaustion Under Load
**File:** `src/config/drizzle.ts:36`
**Problem:** `max: 10` connections. With 4 workers (production), each worker has 10 connections. If Saleor queries block (they do — no timeout on most), pool exhausts quickly.
**Fix:** Add `statement_timeout` to PostgreSQL config, add pool `application_name` for monitoring, increase pool size or add connection queue timeout.

### 5.3 [SHOULD] No Connection Retry
**File:** `src/config/drizzle.ts`
**Problem:** No retry logic for transient connection failures. If PostgreSQL restarts or network blips, all requests fail until reconnect happens.
**Fix:** Add retry with exponential backoff on connection errors.

---

## 6. CLUSTER — Multi-Worker Issues

### 6.1 [SHOULD] Rate Limiter State Per Worker
**File:** `src/middleware/rate-limiter.middleware.ts`
**Problem:** Rate limiter uses Redis (shared), which is correct for cluster mode. BUT the `RateLimiter` class instance is created per worker in `app.ts`. If Redis is unavailable, each worker independently falls back to `next()` (fail open). Under Redis outage, all workers allow unlimited traffic.
**Fix:** Add circuit breaker — if Redis fails N times, block requests entirely rather than allowing all.

### 6.2 [SHOULD] ensureSaleorViews Race in Cluster
**File:** `src/server.ts:16`
**Problem:** `ensureSaleorViews()` runs in master process. If it takes long, workers start before views are ready. Workers may serve requests that depend on `product_details_view` before it exists.
**Fix:** Run `ensureSaleorViews()` before `cluster.fork()`, or add a readiness probe that waits for view availability.

### 6.3 [MUST] Graceful Shutdown Race
**File:** `src/server.ts:64-71`
**Problem:** `server.close()` stops accepting new connections but doesn't wait for in-flight requests. `setTimeout(() => process.exit(1), 10_000)` may kill requests that take >10s (e.g., payment callbacks to ZarinPal).
**Fix:** Track in-flight requests with a counter, wait for them to complete:

```typescript
let inflight = 0;
app.use((req, res, next) => { inflight++; res.on('finish', () => inflight--); next(); });
// In shutdown:
const waitForDrain = () => inflight > 0 ? setTimeout(waitForDrain, 100) : process.exit(0);
server.close(() => { setTimeout(waitForDrain, 100); });
```

### 6.4 [SHOULD] Worker Crash Loop
**File:** `src/server.ts:18-21`
**Problem:** `cluster.on('exit')` immediately forks a new worker. If the crash is due to a persistent issue (out of memory, bad config), this creates an infinite crash-restart loop consuming resources.
**Fix:** Add crash counter, exponential backoff, or max restart limit:

```typescript
const restartCounts = new Map<number, number>();
cluster.on('exit', (worker, code) => {
  const count = (restartCounts.get(worker.id) || 0) + 1;
  if (count > 5) { logger.error('Worker crashed too many times, exiting'); process.exit(1); }
  restartCounts.set(worker.id, count);
  setTimeout(() => cluster.fork(), Math.min(count * 1000, 30000));
});
```

---

## 7. EXTERNAL SERVICES — Timeout & Circuit Breaker

### 7.1 [MUST] Saleor GraphQL No Timeout
**File:** `src/services/saleor-user.service.ts:17-27`, `src/api/payment.routes.ts:315-323`
**Problem:** `executeSaleorGraphQL` and inline `paymentExecuteGraphQL` use `fetch` without `AbortController` timeout. If Saleor hangs, the Node.js worker blocks indefinitely.
**Impact:** Under Saleor outage, all API workers get stuck, system becomes unresponsive.
**Fix:** Add 10s timeout to all Saleor fetch calls:

```typescript
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 10_000);
try {
  const response = await fetch(SALEOR_API_URL, { signal: controller.signal, ... });
  // ...
} finally {
  clearTimeout(timeout);
}
```

### 7.2 [SHOULD] No Circuit Breaker for Saleor
**Problem:** If Saleor is down, every request that touches Saleor (checkout, user creation, product enrichment) will hang for 10s then fail. Under load, this cascades: workers blocked → connection pool exhausted → all requests fail.
**Fix:** Implement simple circuit breaker:

```typescript
let saleorFailures = 0;
const CIRCUIT_BREAKER_THRESHOLD = 5;
const CIRCUIT_BREAKER_RESET = 60_000;

function isSaleorAvailable() {
  return saleorFailures < CIRCUIT_BREAKER_THRESHOLD;
}
// After successful Saleor call: saleorFailures = 0;
// After failed Saleor call: saleorFailures++;
// After CIRCUIT_BREAKER_RESET: saleorFailures = 0;
```

### 7.3 [SHOULD] No Retry for Saleor in Checkout Complete
**File:** `src/api/payment.routes.ts:307-372`
**Problem:** If `checkoutComplete` fails (network timeout, Saleor error), the order is marked as `paid` locally but no Saleor Order exists. No retry logic.
**Fix:** Add exponential backoff retry (3 attempts):

```typescript
for (let attempt = 0; attempt < 3; attempt++) {
  try {
    const result = await paymentExecuteGraphQL(CHECKOUT_COMPLETE_MUTATION, { checkoutId });
    if (result.data?.checkoutComplete?.order) break;
  } catch (e) {
    if (attempt === 2) logger.error('checkoutComplete failed after 3 attempts');
    await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
  }
}
```

---

## 8. DATA INTEGRITY — Constraints & Validation

### 8.1 [MUST] Order Number Collision
**File:** `src/api/payment.routes.ts:153-155`
**Problem:** Order number is `ORD-{timestamp}-{random6}`. Under high concurrency, two orders in the same millisecond with the same random 6-char string → unique constraint violation → 500 error.
**Impact:** Order creation fails under load.
**Fix:** Use full UUID (36 chars) or add collision retry:

```typescript
let orderNumber: string;
for (let attempt = 0; attempt < 3; attempt++) {
  orderNumber = `ORD-${Date.now().toString(36)}-${randomUUID().replace(/-/g, '').substring(0, 8)}`;
  // try insert, if unique_violation, retry
}
```

### 8.2 [SHOULD] Cart Metadata Not Validated
**File:** `src/api/payment.routes.ts:133-136`
**Problem:** Cart metadata is read and used directly in order notes (`email`, `streetAddress1`, etc.). No validation that metadata fields are safe strings. If a user crafts malicious metadata, it gets stored in orders and potentially rendered.
**Fix:** Validate and sanitize metadata fields before use.

### 8.3 [SHOULD] Shipping Cost Not Validated
**File:** `src/api/payment.routes.ts:151`
**Problem:** `shippingCost` comes directly from `req.body`. A malicious client can send negative shipping cost → lower total → pay less.
**Fix:** Validate `shippingCost >= 0` and `shippingCost` matches server-side shipping calculation.

---

## 9. JWT & SESSION — Security at Scale

### 9.1 [MUST] JWT Secrets Not Validated at Startup
**File:** `src/config/index.ts:16-19`
**Problem:** `JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!` uses non-null assertion. If env var is missing, the secret is `undefined`, and `jwt.sign()` will use `undefined` as secret — tokens are trivially forgeable.
**Fix:** Crash on startup if any JWT secret is missing:

```typescript
if (!JWT_ACCESS_SECRET || !JWT_REFRESH_SECRET) {
  console.error('FATAL: JWT secrets not configured');
  process.exit(1);
}
```

### 9.2 [MUST] No CSRF Protection
**File:** `src/app.ts`
**Problem:** No CSRF middleware. State-changing endpoints (`POST /cart/items`, `POST /payments/checkout`) accept requests from any origin if CORS is misconfigured. Even with CORS, CSRF via `SameSite=none` cookies is possible.
**Fix:** Add CSRF token validation or use `SameSite=strict` on all state-changing cookies.

### 9.3 [SHOULD] No Session Invalidation on Password Change
**Problem:** If a user changes their password, existing sessions remain valid until JWT expiry (15min access, 7d refresh).
**Fix:** Implement session versioning — store a `tokenVersion` on user, increment on password change, include in JWT, validate on each request.

---

## 10. MONITORING & OBSERVABILITY

### 10.1 [SHOULD] No Alert on DB Pool Exhaustion
**File:** `src/config/drizzle.ts`
**Problem:** Pool events are logged but not monitored. If `waitingCount > 0` consistently, it means requests are queuing — early warning of exhaustion.
**Fix:** Emit metric when `pool.waitingCount > 0`.

### 10.2 [SHOULD] No Alert on Saleor Latency
**Problem:** No tracking of Saleor response times. If Saleor degrades (200ms → 5s), checkout slows but no alert fires.
**Fix:** Add timing to Saleor GraphQL calls, alert if p95 > 2s.

### 10.3 [SHOULD] Rate Limit Bypass Logging
**File:** `src/middleware/rate-limiter.middleware.ts:86`
**Problem:** When Redis multi() returns null, rate limiter fails open and logs to console.error. Under Redis outage, this is logged but not alerted.
**Fix:** Emit metric/alert on rate limiter failure.

---

## 11. INFRASTRUCTURE

### 11.1 [MUST] No Redis Health Check
**Problem:** Redis Sentinel failover may leave the API using a stale connection. No health check or reconnection logic.
**Fix:** Add periodic Redis ping, reconnect on failure.

### 11.2 [SHOULD] No Redis Connection Pool
**Problem:** `redisClient` appears to be a single connection (not ioredis cluster). Under high concurrency, Redis commands queue on a single connection.
**Fix:** Use ioredis with `lazyConnect` and connection pooling, or use Redis Cluster.

### 11.3 [SHOULD] No PostgreSQL Replication Lag Monitoring
**File:** `src/config/drizzle.ts:119-121`
**Problem:** `readDb` uses replica pool. If replication lag is >10s, stale reads cause inconsistent UX (e.g., user pays but cart still shows items).
**Fix:** Monitor `pg_last_receive_lag()`, add circuit breaker for reads when lag > threshold.

---

## 12. FRONTEND — Checkout Race Conditions

### 12.1 [SHOULD] COD Checkout No Server Response Check
**File:** `web/src/app/[locale]/checkout/payment/CheckoutClient.tsx:630-644`
**Status:** FIXED in this session (response.ok check added).
**Verify:** Test with network throttling to confirm error handling works.

### 12.2 [SHOULD] Double Submit Prevention
**Problem:** User can click "Pay" button multiple times before first request completes. Each click creates a new order.
**Fix:** Disable button on first click (already done with `setIsSubmitting`), but also add idempotency key in request header.

---

## DEPLOYMENT GATES

| Gate | Status | Action |
|------|--------|--------|
| Cart race conditions (1.1-1.4) | FIXED | FOR UPDATE + transaction wrapping |
| Payment double-processing (2.1-2.2) | FIXED | SELECT FOR UPDATE in payment.service + routes |
| Refund race (2.3) | FIXED | SELECT FOR UPDATE before refund |
| Order+Payment atomicity (2.4) | FIXED | Rollback on payment failure |
| Auth race conditions (3.1) | FIXED | unique_violation catch (23505) |
| Timing attack (3.2) | FIXED | Dummy hash bcrypt always runs |
| Superuser bypass (3.3) | FIXED | Hardcoded credentials removed, env-only |
| Login method info leak (3.4) | FIXED | Unified error messages |
| Secure cookie (3.5) | FIXED | IS_PRODUCTION flag on all cookies |
| JWT secret validation (9.1) | FIXED | Crash on startup if missing |
| Rate limiter TOCTOU (4.1) | FIXED | Atomic Lua script |
| Saleor fetch timeout (7.1) | FIXED | 10s AbortController |
| Circuit breaker (7.2) | FIXED | 5 failures → 60s open |
| Saleor retry (7.3) | FIXED | 3 attempts + exponential backoff |
| Order number collision (8.1) | FIXED | 8-char random string |
| Metadata validation (8.2) | FIXED | Whitelist + length limit |
| Shipping cost validation (8.3) | FIXED | Math.max(0) |
| CSRF protection (9.2) | FIXED | SameSite strict + secure in production |
| Graceful shutdown (6.3) | FIXED | In-flight request tracking |
| Worker crash loop (6.4) | FIXED | MAX_RESTARTS=5 + backoff |
| Pool exhaustion (5.2) | FIXED | Monitoring + increased max |
| Reconciliation cron (2) | FIXED | 5min interval + dead letter table |
| Cart merge race (1.2) | FIXED | Transaction + dual FOR UPDATE |
| Client reference idempotency (1.2) | FIXED | Unique column + check |
| Callback duplicate detection (1.1) | FIXED | UNIQUE INDEX + FOR UPDATE |

---

*Generated: 2026-07-23 | Platform: PixelStack Enterprise Custom API*
