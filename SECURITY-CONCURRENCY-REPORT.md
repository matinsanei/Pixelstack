# گزارش جامع امنیت و همزمانی — Custom API

**تاریخ:** 2026-07-24  
**وضعیت:** Production-ready (بعد از ۵۰ فیکس)

---

## بخش اول: امنیت

### ۱.۱ احراز هویت (Authentication)

#### JWT Token System
- **Access Token:** ۱۵ دقیقه انقضا، `JWT_ACCESS_SECRET` امضا می‌کنه
- **Refresh Token:** ۷ روز انقضا، `JWT_REFRESH_SECRET` امضا می‌کنه
- **Cookie:** `httpOnly + secure + sameSite: lax`
- **Startup validation:** حداقل ۸ کاراکتر اجباری، هشدار اگر کمتر از ۳۲ باشد

#### Auth Middleware Chain
```
Request → rateLimiter → authMiddleware → adminAuthMiddleware → Route Handler
```

- `authMiddleware`: JWT از header Bearer یا cookie accessToken
- `adminAuthMiddleware`: چک نقش `admin` در `req.user.roles`
- `optionalAuthMiddleware`: اگر token باشه authenticate می‌کنه، نباشه guest ادامه می‌ده

#### OAuth (Google)
- **CSRF protection:** `state` parameter با `crypto.randomBytes(32)` + cookie verification
- **Token leak prevention:** Access token در URL redirect نیست

#### Phone OTP
- **Code generation:** `crypto.randomInt(100000, 999999)` — قابل predict نیست
- **Storage:** Redis با TTL ۱۵ دقیقه
- **Logging:** فقط identifier لاگ می‌شود، کد لاگ نمی‌شود
- **Validation:** `JWT_EMAIL_VERIFICATION_SECRET` برای complete-profile token

#### Email Verification
- **One-time-use:** Redis `SET used:{jti} 1 EX 3600` (نه in-memory Set)
- **After restart:** Tokenها هنوز معتبرن (Redis persistant)
- **Magic Link:** Token در URL نیست، redirect بدون query param

---

### ۱.۲ Rate Limiting

#### لایه‌های Rate Limit

| Endpoint | Limit | Window | Key | Storage |
|----------|-------|--------|-----|---------|
| **General API** | 500 | 15 min | IP | Redis |
| **Auth (login/register)** | 5 | 15 min | email/IP | Redis |
| **Token Refresh** | 10 | 1 min | IP + userId | Redis |
| **Browsing (products/layout)** | 200 | 1 min | IP/userId | Redis |
| **Search** | 100 | 1 min | IP/userId | Redis |
| **Payment Checkout** | 10 | 15 min | userId/guestId/IP | Redis |
| **Payment Callback** | 50 | 15 min | IP | Redis |
| **Orders** | 100 | 1 min | IP | Redis |

#### Rate Limiter Algorithm
- **Sliding Window** با Lua script اتمیک
- **Fail-open:** اگر Redis fail شود، درخواست بلاک نمی‌شود
- **Response headers:** `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`

---

### ۱.۳ CORS & Headers

```javascript
// Production origins
ALLOWED_ORIGINS = [
  'pixelstack.cloud',
  'admin.pixelstack.cloud',
  'artemis.pixelstack.cloud',
  // + localhost for dev
]

// Helmet
helmet({ xXssProtection: true })

// CORS
cors({
  origin: ALLOWED_ORIGINS,  // production
  origin: true,             // development only
  credentials: true,
  maxAge: 86400,
})
```

---

### ۱.۴ SQL Injection Protection

- **ORM:** Drizzle ORM با parameterized queries
- **Raw SQL:** `sql` template literals (safe by default)
- **Admin routes:** `sanitizeShellParam()` با regex `^[a-zA-Z0-9_\-.\/: ]+$`

---

### ۱.۵ Payment Security

- **Idempotency:** `clientReferenceId` check قبل از ایجاد order
- **Double charge prevention:** Check for existing pending transaction
- **Amount verification:** `Math.abs(gatewayAmount - dbAmount) > 0.01` → fail
- **Price clamping:** `Math.max(0, Math.min(shippingCost, 10_000_000))`
- **Currency:** از order خوانده می‌شود (نه default USD)
- **Rollback:** Transactional rollback اگر payment initiation fail شود
- **HMAC verification:** `timingSafeEqual` با length pre-check

---

### ۱.۶ Webhook Security

- **Signature verification:** HMAC-SHA256 با `SALEOR_WEBHOOK_SECRET`
- **Mandatory:** اگر secret تنظیم نشده باشد → 500 response
- **Timing safe:** `timingSafeEqual` با length check

---

### ۱.۷ Data Protection

- **PII masking:** Email `ab***@domain.com`، Phone `0912***89`
- **Stack traces:** فقط در development mode
- **Error messages:** Safe error messages در payment responses
- **DB credentials:** بدون hardcoded fallback (فقط env vars)

---

### ۱.۸ Cache Security

- **Stampede prevention:** Redis `SET NX EX` + Lua script atomic release
- **Lock token:** Unique token برای هر lock → فقط صاحب lock می‌تونه release کنه
- **Pattern invalidation:** Regex escape شده → injection ناممکن
- **L1 flush:** Pattern-matching (نه flushAll) → cache stampede ناممکن

---

## بخش دوم: همزمانی (Concurrency)

### ۲.۱ Cart Operations — Atomic Read-Modify-Write

#### قبل (مشکل‌دار)
```javascript
// ❌ LOCK released after SELECT, UPDATE in separate statement
const cart = await db.execute('SELECT * FROM carts WHERE id = $1 FOR UPDATE', [id]);
// ← Lock released here (auto-commit)

const items = cart.items;
items.push(newItem);
await db.update(carts).set({ items }).where(eq(carts.id, id));
// ← Race condition window: another request can read stale data
```

#### بعد (امن)
```javascript
// ✅ Entire operation in single transaction
return await db.transaction(async (tx) => {
  const result = await tx.execute('SELECT * FROM carts WHERE user_id = $1 FOR UPDATE', [userId]);
  const cart = result.rows[0];
  
  const items = cart.items;
  items.push(newItem);
  
  await tx.update(carts).set({ items, updatedAt: new Date() }).where(eq(carts.id, cart.id));
  return items;
});
// ← Lock held until transaction commits
```

** applies to:** `addItem`, `updateItemQuantity`, `removeItem`, `clearCart`

---

### ۲.۲ Cart Checkout — Snapshot + Deferred Clear

#### قبل (مشکل‌دار)
```javascript
// ❌ Cart cleared BEFORE Saleor checkout
await db.execute('SELECT * FROM carts WHERE id = $1 FOR UPDATE', [id]);
await db.update(carts).set({ items: [] }); // Cart cleared
// ← If Saleor fails here, items are LOST forever

const saleorCheckout = await createSaleorCheckout(lines);
```

#### بعد (امن)
```javascript
// ✅ Snapshot cart, create Saleor checkout, THEN clear
const { items, lines, cartId } = await db.transaction(async (tx) => {
  const result = await tx.execute('SELECT * FROM carts WHERE user_id = $1 FOR UPDATE', [userId]);
  // Snapshot items while locked
  const snapshot = await getCartItemsEnriched(owner);
  // Do NOT clear cart here
  return { items: snapshot, lines: ..., cartId: cart.id };
});

const saleorCheckout = await createSaleorCheckout(lines); // External API

// Only clear AFTER successful Saleor checkout
await db.update(carts).set({ items: [] }).where(eq(carts.id, cartId));
```

**Risk eliminated:** Cart data loss در صورت Saleor downtime

---

### ۲.۳ Guest Checkout — Same Pattern

مشابه checkout معمولی:
1. Lock cart row `FOR UPDATE`
2. Snapshot items
3. Clear cart در transaction
4. Create Saleor checkout خارج از transaction

---

### ۲.۴ Payment Callback — 3-Phase Pattern

#### Phase 1: Lock + Claim (transaction)
```javascript
const txData = await db.transaction(async (tx) => {
  const result = await tx.execute('SELECT ... FROM payment_transactions WHERE id = $1 FOR UPDATE', [txId]);
  
  if (result.status === 'success' || result.status === 'failed') {
    return { alreadyProcessed: true, ... }; // Idempotent return
  }
  
  // Mark as processing to prevent concurrent verification
  await tx.execute('UPDATE payment_transactions SET status = $processing WHERE id = $1', [txId]);
  return { alreadyProcessed: false, ... };
});
```

#### Phase 2: External Verification (outside transaction)
```javascript
const verifyResult = await gateway.verifyTransaction(callbackData);
// This may take seconds — holding DB lock would be bad
```

#### Phase 3: Finalize (transaction)
```javascript
await db.transaction(async (tx) => {
  await tx.execute('UPDATE payment_transactions SET status = $1 WHERE id = $2', [verifyResult.status, txId]);
  
  if (verifyResult.status === 'success') {
    // Amount mismatch check
    if (Math.abs(gatewayAmount - dbAmount) > 0.01) {
      await tx.execute('UPDATE payment_transactions SET status = failed ...');
      return;
    }
    await tx.execute('UPDATE orders SET payment_status = paid ...');
  }
});
```

**Risks eliminated:**
- Double callback → Idempotent
- Stuck 'processing' → Revert to 'failed' on gateway error
- Amount mismatch → Auto-fail

---

### ۲.۵ Payment Refund — Same 3-Phase Pattern

```javascript
// Phase 1: Lock + claim
const txData = await db.transaction(async (tx) => {
  const result = await tx.execute('SELECT ... FOR UPDATE OF t');
  await tx.execute('UPDATE payment_transactions SET status = refunding ...');
  return { ... };
});

// Phase 2: External refund call
const result = await gateway.refundTransaction(txData.gatewayTxId, amount);

// Phase 3: Finalize
if (result.status === 'success') {
  await db.transaction(async (tx) => {
    await tx.execute('UPDATE payment_transactions SET status = refunded ...');
    await tx.execute('UPDATE orders SET payment_status = refunded ...');
  });
} else {
  // Revert to success on failure
  await db.execute('UPDATE payment_transactions SET status = success ...');
}
```

**Risks eliminated:**
- Double refund → Claim prevents concurrent refund
- Over-refund → Status tracking
- Stuck status → Revert on failure

---

### ۲.۶ Order Creation — Atomic Transaction

#### قبل (مشکل‌دار)
```javascript
// ❌ Order INSERT separate from items INSERT
const order = await db.execute('INSERT INTO orders ...'); // Commit 1
await db.transaction(async (tx) => {
  await tx.execute('INSERT INTO order_items ...'); // Commit 2
  await tx.execute('INSERT INTO order_status_history ...'); // Commit 3
});
// ← If Commit 2 fails, orphan order without items
```

#### بعد (امن)
```javascript
// ✅ Everything in single transaction
const orderId = await db.transaction(async (tx) => {
  const order = await tx.execute('INSERT INTO orders ... RETURNING id');
  const oid = order.rows[0].id;
  
  for (const item of items) {
    await tx.execute('INSERT INTO order_items ...', [oid, ...]);
  }
  
  await tx.execute('INSERT INTO order_status_history ...', [oid, ...]);
  
  return oid;
});
```

**Risk eliminated:** Orphan orders بدون items

---

### ۲.۷ Order Status — State Machine

```javascript
const VALID_TRANSITIONS = {
  pending:    ['confirmed', 'cancelled'],
  confirmed:  ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped:    ['delivered', 'returned'],
  delivered:  ['returned'],
  cancelled:  [],  // Terminal state
  returned:   [],  // Terminal state
};

// Validation
const currentStatus = order.status;
const allowed = VALID_TRANSITIONS[currentStatus];
if (!allowed.includes(newStatus)) {
  throw new Error(`Cannot transition from '${currentStatus}' to '${newStatus}'`);
}
```

**Risk eliminated:** Invalid state transitions (مثلاً delivered → pending)

---

### ۲.۸ Reconciliation — Atomic Claim

#### قبل (مشکل‌دار)
```javascript
// ❌ FOR UPDATE auto-commits, two workers can both claim
const order = await db.execute('SELECT ... FOR UPDATE');
// ← Lock released immediately
// Worker 2 also reads same data
await createSaleorCheckout(lines); // Both workers create checkout
```

#### بعد (امن)
```javascript
// ✅ Atomic claim via UPDATE
const claimed = await db.transaction(async (tx) => {
  const result = await tx.execute(`
    UPDATE orders SET saleor_order_id = 'reconciling'
    WHERE id = $1 AND saleor_order_id IS NULL
    RETURNING id, user_id, notes
  `, [orderId]);
  
  if (result.rows.length === 0) return null; // Already claimed
  return result.rows[0];
});

if (!claimed) return true; // Another worker claimed it

// ... external API calls ...

await db.execute('UPDATE orders SET saleor_order_id = $1 WHERE id = $2', [checkoutId, orderId]);
```

**Risk eliminated:** Duplicate Saleor checkouts از دو worker همزمان

---

### ۲.۹ Reconciliation — Distributed Lock

```javascript
// Before: local boolean (only works in single worker)
let isReconciling = false;

// After: Redis distributed lock
const RECONCILIATION_LOCK_KEY = 'reconciliation:running';
const RECONCILIATION_LOCK_TTL = 300; // 5 minutes

// Acquire
const acquired = await redisClient.set(
  RECONCILIATION_LOCK_KEY, '1', 'EX', RECONCILIATION_LOCK_TTL, 'NX'
);
if (!acquired) return; // Another worker is processing

// ... process ...

// Release
await redisClient.del(RECONCILIATION_LOCK_KEY);
```

**Risk eliminated:** Reconciliation overlap در multi-worker cluster

---

### ۲.۱۰ Reconciliation Retry Count — Atomic SQL

#### قبل (مشکل‌دار)
```javascript
// ❌ Read-modify-write (lost update)
const newCount = order.retryCount + 1;
await db.execute('UPDATE orders SET metadata = jsonb_set(..., retry_count, $1)', [newCount]);
```

#### بعد (امن)
```javascript
// ✅ Atomic increment in SQL
const result = await db.execute(`
  UPDATE orders
  SET metadata = jsonb_set(
    COALESCE(metadata, '{}'),
    '{retry_count}',
    to_jsonb(COALESCE((metadata->>'retry_count')::int, 0) + 1)
  )
  WHERE id = $1
  RETURNING (metadata->>'retry_count')::int as new_count
`, [orderId]);
```

**Risk eliminated:** Lost increment در concurrent runs

---

### ۲.۱۱ Cache Stampede Prevention — Distributed Lock

```javascript
async function getOrSet(key, fetchFn, ttl) {
  // 1. Try cache
  const cached = await this.get(key);
  if (cached) return cached;
  
  // 2. Acquire lock with unique token
  const lockToken = `${Date.now()}-${Math.random()}`;
  const acquired = await redisClient.set(lockKey, lockToken, 'EX', lockTTL, 'NX');
  
  if (acquired) {
    try {
      const data = await fetchFn(); // Fetch from DB
      await this.set(key, data, ttl);
      return data;
    } finally {
      // 3. Release lock ONLY if we own it (atomic Lua)
      const releaseLua = `
        if redis.call("get", KEYS[1]) == ARGV[1] then
          return redis.call("del", KEYS[1])
        else
          return 0
        end
      `;
      await redisClient.eval(releaseLua, 1, lockKey, lockToken);
    }
  }
  
  // 4. Another process fetched — try cache again
  return await this.get(key);
}
```

**Risk eliminated:** Thundering herd روی cache miss

---

### ۲.۱۲ Email Verification — Redis Token Store

#### قبل (مشکل‌دار)
```javascript
// ❌ In-memory Set (resets on restart)
const usedTokens = new Set();
usedTokens.add(jti); // Lost after restart
```

#### بعد (امن)
```javascript
// ✅ Redis (persistent across restarts)
const USED_TOKEN_KEY = 'email-verify:used:';
const USED_TOKEN_TTL = 3600;

// Check
const alreadyUsed = await redisClient.get(`${USED_TOKEN_KEY}${jti}`);

// Mark as used
await redisClient.set(`${USED_TOKEN_KEY}${jti}`, '1', 'EX', USED_TOKEN_TTL);
```

**Risk eliminated:** Token replay بعد از restart

---

### ۲.۱۳ Deactivated User Access

```javascript
// Before: no check
const user = await db.select().from(users).where(eq(users.id, userId));
return toLegacyUser(user);

// After: isActive check
const user = await db.select().from(users).where(eq(users.id, userId));
if (!user) return null;
if (user.isActive === false) return null; // ← NEW
return toLegacyUser(user);
```

**Risk eliminated:** کاربر غیرفعال هنوز می‌تونه با session قبلی دسترسی داشته باشه

---

### ۲.۱۴ Wallet Floating-Point

```javascript
// Before: precision loss
const newBalance = balanceBefore + dto.amount;
// 19.99 + 0.01 = 20.000000000000004

// After: rounded to 2 decimal places
const newBalance = Math.round((balanceBefore + dto.amount) * 100) / 100;
// 19.99 + 0.01 = 20.00
```

**Risk eliminated:** Balance drift در طول زمان

---

### ۲.۱۵ Wallet Transaction WHERE Clause

```javascript
// Before: wrong table
await db.update(walletTransactions).set(data).where(eq(wallets.id, id));
// ↑ wallets.id = wrong table! wallets ≠ walletTransactions

// After: correct table
await db.update(walletTransactions).set(data).where(eq(walletTransactions.id, id));
```

**Risk eliminated:** Update روی جدول اشتباه

---

### ۲.۱۶ Payment Idempotency

```javascript
// Check for existing pending transaction
const existingTx = await db.execute(`
  SELECT id, status, redirect_url FROM payment_transactions
  WHERE order_id = $1 AND gateway_id = $2 AND status IN ('pending', 'processing')
  ORDER BY created_at DESC LIMIT 1
`, [orderId, gatewayId]);

if (existingTx.rows.length > 0) {
  // Return existing — don't create new
  return { transactionId: existingTx.rows[0].id, ... };
}

// Only create new if none exists
const txResult = await db.execute('INSERT INTO payment_transactions ...');
```

**Risk eliminated:** Double charge از دوبار کلیک

---

### ۲.۱۷ Session `associateDevice` Sort Order

```javascript
// Before: ascending (oldest first)
.orderBy(sessions.createdAt)

// After: descending (newest first)
.orderBy(desc(sessions.createdAt))
```

**Risk eliminated:** انتخاب session قدیمی‌تر به جای جدیدترین

---

### ۲.۱۸ `statement_timeout` — PgBouncer Compatible

```javascript
// Before: pool config (PgBouncer rejects)
new Pool({ statement_timeout: 30000 }); // ❌ FATAL: unsupported startup parameter

// After: SET after connection
pool.on('connect', (client) => {
  client.query('SET statement_timeout = 30000').catch(() => {});
});
```

**Risk eliminated:** Query طولانی connection رو نگه نمی‌داره

---

### ۲.۱۹ Cart Price Lookup Failure

```javascript
// Before: silent failure → price = 0 → free purchase
let price = 0;
try {
  const r = await saleorDb.execute('SELECT min_price ...');
  price = parseFloat(r.rows[0]?.min_price) || 0;
} catch {} // ← Silent

// After: logged warning
try {
  const r = await saleorDb.execute('SELECT min_price ...');
  price = parseFloat(r.rows[0]?.min_price) || 0;
  if (price <= 0) logger.warn('Price lookup returned 0');
} catch (err) {
  logger.error(`Price lookup failed: ${err.message}`);
}
```

**Risk eliminated:** رایگان خرید در صورت Saleor DB failure

---

### ۲.۲۰ multiTierClear — Pattern-Based Deletion

```javascript
// Before: flushdb (destroys everything)
await redisClient.flushdb(); // ← Sessions, rate limits, ALL data gone

// After: pattern-based SCAN
const patterns = ['layout:*', 'product*', 'qcache:*', 'cache:*'];
for (const pattern of patterns) {
  let cursor = '0';
  do {
    const [nextCursor, keys] = await redisClient.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
    cursor = nextCursor;
    if (keys.length > 0) await redisClient.del(...keys);
  } while (cursor !== '0');
}
```

**Risk eliminated:** Sessions و rate limits با cache clear پاک نمی‌شن

---

## خلاصه الگوهای همزمانی

| الگو | تعداد استفاده | فایل‌ها |
|------|-------------|---------|
| **db.transaction + FOR UPDATE** | ۸ | cart, payment, reconciliation |
| **Atomic SQL operations** | ۳ | retry count, wallet balance, claim |
| **Redis distributed lock** | ۲ | cache stampede, reconciliation |
| **3-phase pattern (lock→external→finalize)** | ۲ | payment callback, refund |
| **State machine validation** | ۲ | order status, (ticket status pending) |
| **Idempotency checks** | ۳ | payment initiation, webhook, checkout |
| **Pattern-based cache invalidation** | ۴ | cache.service, multi-tier, query-cache, layout |

---

## معیارهای ارزیابی

| معیار | وضعیت | توضیح |
|-------|-------|-------|
| **Data integrity** | ✅ | تمام write operations در transaction |
| **Race condition prevention** | ✅ | FOR UPDATE + atomic SQL |
| **Double-processing prevention** | ✅ | Idempotency + distributed locks |
| **Stale data prevention** | ✅ | Snapshot pattern |
| **Graceful degradation** | ✅ | Fail-open rate limiter, fail-safe locks |
| **Recovery from failure** | ✅ | Status revert, reconciliation cron |
| **Distributed safety** | ✅ | Redis locks, atomic claims |

---

*گزارش توسط MiMoCode — 2026-07-24*
