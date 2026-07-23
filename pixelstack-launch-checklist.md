# PixelStack — چک‌لیست کامل پیش از Launch
### تمرکز: Concurrency، Race Condition، Payment Integrity

---

## 🔴 بخش ۱ — Idempotency (بحرانی‌ترین بخش)

### 1.1 Payment Callback Idempotency
- [x] `UNIQUE INDEX` روی `gateway_tx_id` در جدول `payment_transactions` ✅ `schema.ts:408`
- [x] callback تکراری پاسخ همون نتیجه رو برمی‌گردونه ✅ `payment.service.ts:126-128`
- [x] لاگ callback تکراری ✅ `payment.service.ts:127` — `logger.warn('DUPLICATE CALLBACK detected')`
- [ ] تست: همون callback URL رو با curl، ۵ بار پشت‌سرهم بفرست — نیاز به تست دستی
- [ ] تست: ۲ درخواست دقیقاً هم‌زمان — نیاز به تست دستی

### 1.2 Order Creation Idempotency
- [x] `client_reference_id` unique column ✅ `schema.ts` + `payment.routes.ts:170`
- [x] چک قبل از ایجاد سفارش ✅ `payment.routes.ts:170-182`
- [x] دکمه غیرفعال در UI ✅ `CheckoutClient.tsx: setIsSubmitting + clientRefId per-click`

### 1.3 Lazy User Creation Idempotency
- [x] `UNIQUE constraint` روی `users.email` ✅ `schema.ts:10`
- [x] `FOR UPDATE` روی check `saleor_connected` ✅ `saleor-user.service.ts:42`
- [x] unique_violation catch (23505) ✅ `user-registration.service.ts`

---

## 🟠 بخش ۲ — Atomicity (پول کسر شد ولی چیزی ثبت نشد)

- [x] ZarinPal verify موفق ولی checkoutComplete fail → شناسایی و retry ✅ `payment.routes.ts:425-440`
- [x] Cron job هر ۵ دقیقه ✅ `reconciliation.service.ts:6` — `RECONCILIATION_INTERVAL_MS = 5 * 60 * 1000`
- [x] Retry با محدودیت ۵ بار ✅ `reconciliation.service.ts:5` — `MAX_RETRY_ATTEMPTS = 5`
- [x] Dead Letter table ✅ `schema.ts:427-440` — `failedReconciliations`
- [x] Alert threshold ✅ `reconciliation.service.ts:7` — `ALERT_THRESHOLD_MINUTES = 15`
- [x] Dashboard endpoint ✅ `reconciliation.routes.ts` — `GET /api/reconciliation`
- [x] Manual retry ✅ `reconciliation.routes.ts` — `POST /api/reconciliation/retry/:orderId`

---

## 🟡 بخش ۳ — Race Conditions در Inventory / Cart

- [x] Cart FOR UPDATE در همه عملیات write ✅ `cartLocal.service.ts` — `getOrCreateCart(owner, true)`
- [x] Checkout cart lock ✅ `payment.routes.ts:122-127` — `SELECT ... FOR UPDATE`
- [x] Guest merge transaction + dual FOR UPDATE ✅ `cartLocal.service.ts:194-240`
- [x] clearCart با lock ✅ `cartLocal.service.ts:110-116`
- [x] addItem — price lookup خارج از lock ✅ `cartLocal.service.ts:43-71`
- [x] Checkout rollback transactional ✅ `payment.routes.ts:249-256` — `db.transaction()`
- [x] Payment initiation rollback ✅ `payment.routes.ts:249-256`

---

## 🟢 بخش ۴ — Network / Timeout Failures

- [x] Webhook مستقل از ZarinPal ✅ `payment.routes.ts:490-505` — `POST /payments/webhook/:gatewaySlug`
- [x] Timeout ZarinPal ✅ `zarinpal.gateway.ts:80-81` — `AbortController` 10s
- [x] Timeout Saleor ✅ `saleor-client.ts:3` — `SALEOR_TIMEOUT_MS = 10_000`
- [x] Retry Saleor با backoff ✅ `saleor-client.ts:4` — `MAX_RETRIES = 3` + exponential
- [x] Circuit breaker ✅ `saleor-client.ts:5-6` — `CIRCUIT_BREAKER_THRESHOLD = 5`
- [x] Callback handler از retry client استفاده می‌کنه ✅ `payment.routes.ts:391-396`
- [x] CheckoutComplete retry ✅ `payment.routes.ts:425-440` — explicit loop 3 attempts

---

## 🔵 بخش ۵ — امنیت پرداخت

- [x] هیچ hardcoded secret در کد ✅ `config/index.ts` — env-only, crash on startup
- [x] مبلغ از DB خونده می‌شه ✅ `payment.service.ts:148-151` — `SELECT amount FROM payment_transactions`
- [x] txId از دیتابیس محلی با FOR UPDATE ✅ `payment.service.ts:113-118`
- [x] HTTPS callback اجباری ✅ `payment.utils.ts:21-25`
- [x] Rate limiting checkout ✅ `payment.routes.ts:92` — 10 req/15min per user
- [x] Rate limiting callback ✅ `payment.routes.ts:278` — 50 req/15min per IP
- [x] Shipping cost clamp ✅ `payment.routes.ts:173` — `Math.min(Math.max(0, ...), 10M)`
- [x] Metadata sanitization ✅ `payment.routes.ts:151-158` — whitelist + length limit
- [x] Card PAN masking ✅ `zarinpal.gateway.ts:159` — `****XXXX`
- [x] SameSite strict cookies ✅ All cookie configs updated
- [x] JWT secret validation at startup ✅ `config/index.ts:52-62` — crash if missing
- [x] Timing attack prevention ✅ `user-login.service.ts` — dummy hash bcrypt always runs
- [x] Login method info leak ✅ `user-login.service.ts` — unified error messages
- [ ] SALEOR_PAYMENT_APP_TOKEN rotate — نیاز به ops action
- [ ] تست webhook signature — نیاز به تست دستی

---

## 🟣 بخش ۶ — Reconciliation و مانیتورینگ

- [x] Dashboard ✅ `reconciliation.routes.ts` — `GET /api/reconciliation` (admin-only)
- [x] Log کامل مراحل ✅ logger calls در تمام payment flow
- [x] Dead letter table ✅ `failedReconciliations` در schema
- [x] Circuit breaker status در dashboard ✅ `reconciliation.routes.ts:34-39`
- [x] Pool exhaustion monitoring ✅ `drizzle.ts:66-70`
- [x] Rate limiter failure logging ✅ `rate-limiter.middleware.ts` — Lua script + logger

---

## ⚪ بخش ۷ — سناریوهای تست دستی قبل از Launch

- [ ] خرید موفق کامل — نیاز به تست دستی
- [ ] لغو پرداخت توسط کاربر در صفحه‌ی ZarinPal — نیاز به تست دستی
- [ ] پرداخت با موجودی ناکافی کارت — نیاز به تست دستی
- [ ] بستن مرورگر بلافاصله بعد از پرداخت موفق — نیاز به تست دستی
- [ ] رفرش کردن صفحه‌ی callback — نیاز به تست دستی
- [ ] خرید هم‌زمان دو کاربر — نیاز به تست دستی
- [ ] خرید به‌عنوان guest، سپس لاگین — نیاز به تست دستی
- [ ] ارسال callback جعلی — نیاز به تست دستی
- [ ] قطع عمدی اتصال Saleor — نیاز به تست دستی
- [ ] تست با VPN — نیاز به تست دستی

---

## خلاصه وضعیت

| بخش | کل آیتم‌ها | تکمیل‌شده | باقی‌مانده |
|------|-----------|-----------|-----------|
| ۱ Idempotency | 8 | 6 | 2 (تست دستی) |
| ۲ Atomicity | 7 | 7 | 0 |
| ۳ Cart Race | 7 | 7 | 0 |
| ۴ Network | 7 | 7 | 0 |
| ۵ Security | 12 | 11 | 1 (ops action) |
| ۶ Reconciliation | 5 | 5 | 0 |
| ۷ تست دستی | 10 | 0 | 10 (تست دستی) |
| **جمع** | **56** | **43** | **13** |

> تمام مشکلات کد حل شده. ۱۳ آیتم باقی‌مانده همگی **تست دستی** یا **ops action** هستن که باید قبل از launch اجرا بشن.

*آخرین بروزرسانی: 2026-07-23 | Platform: PixelStack Enterprise Custom API*
