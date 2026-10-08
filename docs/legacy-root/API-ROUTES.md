# PixelStack Enterprise — Backend API Routes (Tree)

**Base URL:** `/api` — همهٔ مسیرها از ریشهٔ دامنهٔ API (`https://api.<domain>`) سرو میشوند.
فایل مرجع: `platform/apps/api/src/app.ts` + فایلهای `*.routes.*`.

---

## نرخهای ریتلیمیت (Legend)

همهٔ لیمیترهای Redis-backend (atomic Lua، مشترک بین کلاسـتر ورکرها) در `src/middleware/rate-limiter.middleware.ts` تعریف شدهاند. لیمیترهای `express-rate-limit` درونحافظهایاند (فقط یک ورکر).

| Limiter | پنجره | سقف | کلید | نوع |
|---|---|---|---|---|
| `generalRateLimit` | 15min | 500 | user-ID (admin skip) / IP — فقط خارج از browsing paths | Redis |
| `browsingRateLimit` | 1min | 200 | user-ID / IP | Redis |
| `searchRateLimit` | 1min | 100 | user-ID / IP | Redis |
| `otpCodeSendLimiter` | 1h | 3 | identifier (phone/email) | Redis |
| `otpCodeSendIpLimiter` | 1h | 5 | IP | Redis |
| `otpVerifyLimiter` | 15min | 10 | IP + identifier + deviceId | Redis |
| `authIpLimiter` | 15min | 8 | IP (روی همهٔ credential routes) | Redis |
| `authRateLimit` | 15min | 5 | email / IP | Redis |
| `googleAuthLimiter` | 15min | 30 | IP | Redis |
| `refreshRateLimit` | 1min | 10 | userId+IP | Redis |
| `paymentCheckoutRateLimit` | 15min | 10 | userId/guestId/IP | Redis |
| `paymentCallbackRateLimit` | 15min | 50 | IP | Redis |
| `strictLimiter` | 15min | 5 | IP | in-memory |
| `codeRequestLimiter` | 1h | 3 | IP | in-memory |
| review `limiter` | 1min | 100 | IP | in-memory |
| review `helpfulLimiter` | 1h | 5 | IP | in-memory |
| user `otpLimiter` | 1h | 5 | IP | in-memory |
| address/order/ticket `limiter` | 1min | 100 | IP | in-memory |
| wallet `limiter` | 1min | 60 | IP | in-memory |

> **پاسخ سؤال ریتلیمیت ریویو/کامنت:**
> - **ریویوها بله دارند** — `limiter` (100/min) روی بیشتر روتها + `helpfulLimiter` (5/hour) روی `/:id/helpful`. روتهای ادمین ریویو فقط auth+admin دارند (لیمیت درونحافظهای نیست ولی به ادمین محدودند). `generalRateLimit` مسیرهای `/reviews` را skip میکند.
> - **کامنتهای تیکت بله دارند** — کل ماژول `/tickets` پشت `limiter` (100/min) + `authMiddleware` است (health بدون لیمیت). کامنتهای ادمین (`/admin/tickets/:id/comments`) فقط auth+admin دارند.
> - هیچ لیمیتر Redis/مشترکی مخصوص ریویو/کامنت وجود ندارد (فقط درونحافظهای).

---

## درخت روتها

```
app (createApp)
├─ helmet, cors, compression, cookieParser, requestContextMiddleware
├─ /api/webhooks          → express.raw({type:"application/json", limit:"256kb"})  [بدنهٔ خام برای HMAC]
├─ express.json({ limit:"256kb" })          (بدنهٔ webhooks را بهخاطر req._body رد میکند)
├─ metricsMiddleware, performanceMiddleware, [HTTP logger]
├─ blockMiddleware()                        (Redis IP-block, 403)
│
├─ /health                                  → healthRoutes              (بدون auth/ریت‌لیمیت)
│   ├─ GET /health                                                       health.controller (routes/health.routes.ts:20)
│   ├─ GET /health/detailed                                              (:27)
│   ├─ GET /health/ready                                                 (:34)
│   └─ GET /health/live                                                  (:41)
│
├─ /metrics                                 → metricsHandler             (403 اگر X-Forwarded-For داشته باشد — فقط scrape داخلی) (app.ts:178)
│
├─ /internal/metrics                        → [authMiddleware, adminAuthMiddleware] + metricsRoutes
│   ├─ GET /internal/metrics/health                                      (routes/metrics.routes.ts:15)
│   ├─ GET /internal/metrics/performance                                 (:18)
│   └─ GET /internal/metrics/prometheus                                  (:21)
│
├─ /internal/cache                         → [authMiddleware, adminAuthMiddleware] + cacheMonitoringRouter
│   ├─ GET /internal/cache/metrics                                       (controllers/cache-monitoring.controller.ts:24)
│   ├─ GET /internal/cache/health                                        (:47)
│   ├─ GET /internal/cache/stats                                         (:81)
│   ├─ GET /internal/cache/top-keys                                      (:108)
│   ├─ GET /internal/cache/prometheus                                    (:138)
│   ├─ POST /internal/cache/reset                                        (:155)
│   └─ GET /internal/cache/dashboard                                     (:187)
│
└─ /api                                   → apiRouter
    ├─ [generalRateLimit.middleware()]    500/15min (admin skip؛ skip مسیرهای browsing)
    │
    ├─ /auth/refresh                       → [refreshRateLimit 10/min] + authRoutes
    │   └─ POST /api/auth/refresh                                       (api/auth.routes.js:44)
    │
    ├─ /auth                               → [otpCodeSendIpLimiter 5/h, otpCodeSendLimiter 3/h,
    │   │                                    otpVerifyLimiter 10/15min, authIpLimiter 8/15min,
    │   │                                    googleAuthLimiter 30/15min, authRateLimit 5/15min] + authRoutes
    │   ├─ POST /api/auth/logout                                        (api/auth.routes.js:28)
    │   ├─ POST /api/auth/login            + strictLimiter 5/15min      (:31)
    │   ├─ POST /api/auth/phone/login      + strictLimiter              (:32)
    │   ├─ POST /api/auth/phone/magic-code/verify  (فقط لایههای Redisِ mount — strictLimiter درونحافظهای حذف شد) (:33)
    │   ├─ GET  /api/auth/magic-link/verify (فقط لایههای Redisِ mount)  (:34)
    │   ├─ POST /api/auth/phone/send-code  + codeRequestLimiter 3/h     (:37)
    │   ├─ POST /api/auth/register                                      (:42)
    │   ├─ POST /api/auth/verify-email                                  (:43)
    │   ├─ GET  /api/auth/google                                        (:45)
    │   ├─ GET  /api/auth/google/callback                               (:46)
    │   ├─ POST /api/auth/phone/register                                (:47)
    │   ├─ GET  /api/auth/me             + authMiddleware               (:51)
    │   ├─ POST /api/auth/initiate        + codeRequestLimiter 3/h      (:53)
    │   ├─ POST /api/auth/complete-profile + profileCompletionAuth      (:56)
    │   └─ POST /api/auth/first-admin      + strictLimiter 5/15min      (:60)
    │
    ├─ /auth/confirm                       → [authIpLimiter, authRateLimit] + authConfirmRoutes
    │   └─ POST /api/auth/confirm/confirm-account                       (api/auth-confirm.routes.js:7)
    │
    ├─ /auth/setup                         → [authIpLimiter, authRateLimit] + authSetupRoutes
    │   ├─ GET  /api/auth/setup/status                                  (api/auth-setup.routes.js:13)
    │   ├─ POST /api/auth/setup                                         (:31)
    │   └─ POST /api/auth/setup/reset-password                           (:128)
    │
    ├─ /sessions                           → sessionRoutes (هر روت authMiddleware)
    │   ├─ GET    /api/sessions/me         + authMiddleware             (api/session.routes.js:7)
    │   ├─ POST   /api/sessions/revoke-all + authMiddleware             (:8)
    │   ├─ DELETE /api/sessions/:sessionId + authMiddleware             (:9)
    │   └─ POST   /api/sessions/device     + authMiddleware             (:11)
    │
    ├─ /me                                 → userRoutes (هر روت authMiddleware + otpLimiter 5/h روی OTP)
    │   ├─ GET  /api/me/settings          + authMiddleware              (api/user.routes.js:15)
    │   ├─ PATCH /api/me/settings         + authMiddleware              (:18)
    │   ├─ POST /api/me/phone/send-otp    + auth + otpLimiter           (:22)
    │   ├─ POST /api/me/phone/verify-otp  + auth + otpLimiter           (:23)
    │   ├─ POST /api/me/password/send-code + auth + otpLimiter          (:30)
    │   ├─ POST /api/me/password          + auth + otpLimiter           (:31)
    │   ├─ POST /api/me/email/send-code   + auth + otpLimiter           (:32)
    │   ├─ POST /api/me/email/verify      + auth + otpLimiter           (:33)
    │   ├─ POST /api/me/phone/send-code   + auth + otpLimiter           (:34)
    │   ├─ POST /api/me/phone/verify      + auth + otpLimiter           (:35)
    │   ├─ GET  /api/me/data-export       + authMiddleware   ← GDPR (خروجی کامل دادهٔ شخصی) (:38)
    │   └─ DELETE /api/me/delete-account  + authMiddleware   ← حذف/anonymize حساب (فقط سابقهٔ مالی → anonymize) (:39)
    │
    ├─ /layout                             → [browsingRateLimit 200/min] + layoutRoutes
    │   ├─ GET /api/layout/preview/page/:slug      + previewAuthMiddleware  (بدون cache) (api/layout.routes.js:9)
    │   ├─ GET /api/layout/preview/product/:productSlug + previewAuthMiddleware (:10)
    │   ├─ GET /api/layout/product/:productSlug      + cache 300s       (:13)
    │   ├─ GET /api/layout/animated-badge/:cardSlug   + cache 600s       (:18)
    │   ├─ GET /api/layout/:slug                    + cache 600s       (:23)
    │   └─ GET /api/layout/:slug/meta                                     (:29)
    │
    ├─ /filters                            → [browsingRateLimit, express.json 100kb] + filterRoutes
    │   ├─ GET  /api/filters/metadata                                    (api/filters.routes.js:6)
    │   └─ POST /api/filters/metadata                                    (:7)
    │
    ├─ /products                           → [browsingRateLimit, express.json 100kb] + productRoutes
    │   ├─ POST /api/products               + cache 180s                (api/products.routes.js:8)
    │   ├─ GET  /api/products/compare       + cache 120s                (:14)
    │   └─ GET  /api/products/:slug         + cache 300s                (:20)
    │
    ├─ /search                             → [searchRateLimit 100/min] + searchRoutes
    │   └─ GET /api/search/suggestions       + cache 60s                (api/search.routes.js:8)
    │
    ├─ /reviews                            → [express.json 100kb] + reviewRoutes   (ریت‌لیمیت درون‌روتی)
    │   ├─ GET  /api/reviews/health                                        (api/review.routes.js:14)
    │   ├─ GET  /api/reviews/my           + auth + limiter 100/min       (:17)
    │   ├─ GET  /api/reviews/admin        + [auth, adminAuth]           (:23)
    │   ├─ GET  /api/reviews/admin/pending + [auth, adminAuth]           (:24)
    │   ├─ PATCH /api/reviews/admin/:reviewId/status + [auth, adminAuth] (:25)
    │   ├─ DELETE /api/reviews/admin/:reviewId + [auth, adminAuth]       (:26)
    │   ├─ GET  /api/reviews/product/:productSlug + limiter 100/min      (:32)
    │   ├─ GET  /api/reviews/:saleorProductId + limiter 100/min          (:35)
    │   ├─ POST /api/reviews               + auth + limiter 100/min      (:38)
    │   ├─ POST /api/reviews/:id/helpful   + auth + helpfulLimiter 5/h   (:41)
    │   ├─ PUT  /api/reviews/:id           + auth + limiter 100/min      (:44)
    │   └─ DELETE /api/reviews/:id         + auth + limiter 100/min      (:47)
    │
    ├─ /recommendations                    → [browsingRateLimit 200/min] + recommendationRoutes
    │   ├─ GET /api/recommendations/related/:productId                   (api/recommendations.routes.js:6)
    │   └─ GET /api/recommendations/suggestions                          (:7)
    │
    ├─ /blog                               → [browsingRateLimit 200/min] + blogRoutes
    │   ├─ GET /api/blog/preview/:slug      + previewAuthMiddleware      (api/blog.routes.js:10)
    │   ├─ GET /api/blog                                                   (:13)
    │   └─ GET /api/blog/:slug                                             (:14)
    │
    ├─ /seo                                → [browsingRateLimit 200/min] + seoRoutes
    │   └─ GET /api/seo/structured-data     + [query validation, validateRequest] (api/seo.routes.js:9)
    │
    ├─ /suggestions                        → [browsingRateLimit 200/min] + suggestionsRoutes
    │   └─ GET /api/suggestions/for-me      + authMiddleware             (api/suggestions.routes.js:10)
    │
    ├─ /product-metadata                   → [browsingRateLimit 200/min, express.json 100kb] + productMetadataRoutes
    │   ├─ PATCH /api/product-metadata/:saleorId  + [auth, adminAuth]    (api/productMetadata.routes.js:11)
    │   └─ POST  /api/product-metadata/sync-from-saleor + [auth, adminAuth] (:14)
    │
    ├─ /bento-categories                   → [browsingRateLimit] + bentoCategoriesRoutes
    │   └─ GET /api/bento-categories        + cache 600s                 (api/bento-categories.routes.js:7)
    │
    ├─ /webhooks                           → webhookRoutes               (raw body + HMAC verifyWebhookSignature)
    │   ├─ POST /api/webhooks/refresh-products-view + verifyWebhookSignature (api/webhook.routes.js:32)
    │   └─ POST /api/webhooks/saleor/product + verifyWebhookSignature    (:55)
    │
    ├─ /cart                               → cartUnifiedRoutes           (optionalAuth در سطح روتر)
    │   ├─ GET    /api/cart                + optionalAuthMiddleware      (api/cartUnified.routes.ts:23)
    │   ├─ POST   /api/cart/items          + optionalAuth                (:24)
    │   ├─ PATCH  /api/cart/items/:variantId + optionalAuth              (:25)
    │   ├─ DELETE /api/cart/items/:variantId + optionalAuth              (:26)
    │   ├─ POST   /api/cart/checkout       + auth + paymentCheckoutRateLimit 10/15min (:27)
    │   ├─ POST   /api/cart/guest-checkout + paymentCheckoutRateLimit    (:28)
    │   ├─ POST   /api/cart/migrate        + authMiddleware              (:29)
    │   ├─ POST   /api/cart/shipping-address + optionalAuth              (:30)
    │   ├─ POST   /api/cart/delivery-method + optionalAuth               (:31)
    │   ├─ POST   /api/cart/email          + optionalAuth                (:32)
    │   └─ POST   /api/cart/clear          + optionalAuth                (:33)
    │
    ├─ /payments                           → paymentRoutes
    │   ├─ GET  /api/payments/gateways                                     (api/payment.routes.ts:33)
    │   ├─ POST /api/payments/initiate     + authMiddleware              (:47)
    │   ├─ GET  /api/payments/redirect/:txId                              (:66)
    │   ├─ POST /api/payments/checkout     + optionalAuth + paymentCheckoutRateLimit 10/15min (:96)
    │   ├─ GET  /api/payments/callback/:gatewaySlug  + paymentCallbackRateLimit 50/15min (:465)
    │   ├─ POST /api/payments/callback/:gatewaySlug  + paymentCallbackRateLimit (:787)
    │   ├─ POST /api/payments/webhook/:gatewaySlug   + paymentCallbackRateLimit (:808)
    │   └─ GET  /api/payments/status/:txId  + authMiddleware              (:827)
    │
    ├─ /analytics                          → analyticsRoutes
    │   ├─ GET  /api/analytics/health                                     (api/analytics.routes.js:18)
    │   ├─ POST /api/analytics/track       + optionalAuthMiddleware      (:22)
    │   ├─ GET  /api/analytics/summary/clicks + [auth, adminAuth]        (:25)
    │   ├─ GET  /api/analytics/journey      + [auth, adminAuth]           (:26)
    │   └─ GET  /api/analytics/popular-pages + [auth, adminAuth]          (:27)
    │
    ├─ /addresses                          → addressesRoutes             (روتر-سطح: authMiddleware + limiter 100/min)
    │   ├─ GET    /api/addresses                                          (modules/addresses/addresses.routes.ts:21)
    │   ├─ POST   /api/addresses                                          (:22)
    │   ├─ POST   /api/addresses/validate                                 (:23)
    │   ├─ GET    /api/addresses/:id                                      (:24)
    │   ├─ PATCH  /api/addresses/:id                                      (:25)
    │   ├─ DELETE /api/addresses/:id                                      (:26)
    │   └─ PATCH  /api/addresses/:id/set-default                          (:27)
    │
    ├─ /wallet                             → walletRoutes                (روتر-سطح: authMiddleware + limiter 60/min)
    │   ├─ GET  /api/wallet/health                                        (modules/wallet/wallet.routes.ts:15)
    │   ├─ GET  /api/wallet                                               (:20)
    │   ├─ GET  /api/wallet/transactions                                  (:21)
    │   ├─ GET  /api/wallet/statement                                     (:22)
    │   ├─ GET  /api/wallet/transactions/:id                              (:23)
    │   ├─ POST /api/wallet/credit        + adminAuthMiddleware           (:24)
    │   ├─ POST /api/wallet/debit                                          (:25)
    │   ├─ POST /api/wallet/lock                                           (:26)
    │   └─ POST /api/wallet/unlock                                         (:27)
    │
    ├─ /orders                             → orderRoutes                 (روتر-سطح: authMiddleware + RateLimiter Redis 100/min)
    │   ├─ GET    /api/orders/health                                      (modules/orders/orders.routes.ts:15)
    │   ├─ GET    /api/orders                                            (:20)
    │   ├─ POST   /api/orders              + validateBody(CreateOrderSchema) (:21)
    │   ├─ GET    /api/orders/:id                                         (:22)
    │   ├─ PATCH  /api/orders/:id          + validateBody(UpdateOrderSchema) (:23)
    │   ├─ DELETE /api/orders/:id          (cancel)                      (:24)
    │   ├─ GET    /api/orders/:id/items                                   (:25)
    │   ├─ PATCH  /api/orders/:id/status                                  (:26)
    │   └─ GET    /api/orders/:id/history                                 (:27)
    │
    ├─ /tickets                            → ticketRoutes                (روتر-سطح: authMiddleware + limiter 100/min؛ health بدون auth)
    │   ├─ GET    /api/tickets/health                                     (modules/tickets/tickets.routes.ts:15)
    │   ├─ GET    /api/tickets                                           (:20)
    │   ├─ POST   /api/tickets                                           (:21)
    │   ├─ GET    /api/tickets/:id                                        (:22)
    │   ├─ PATCH  /api/tickets/:id                                        (:23)
    │   ├─ DELETE /api/tickets/:id                                        (:24)
    │   ├─ GET    /api/tickets/:id/comments                              (:25)
    │   ├─ POST   /api/tickets/:id/comments                              (:26)
    │   ├─ POST   /api/tickets/:id/attachments                           (:27)
    │   ├─ POST   /api/tickets/:id/assign  + adminAuthMiddleware          (:28)
    │   └─ PATCH  /api/tickets/:id/status                                 (:29)
    │
    ├─ /docker                             → [authMiddleware, adminAuthMiddleware] + dockerRoutes
    │   ├─ GET  /api/docker/test                                         (api/docker.routes.js:83)
    │   ├─ GET  /api/docker/status                                        (:88)
    │   ├─ GET  /api/docker/stats                                         (:142)
    │   ├─ GET  /api/docker/logs/:containerName/stream                    (:180)
    │   └─ POST /api/docker/container/:containerName/:action              (:376)
    │
    ├─ /cache                              → [authMiddleware, adminAuthMiddleware] + cachePurgeRoutes
    │   └─ POST /api/cache/purge                                         (api/cache-purge.routes.ts:15)
    │
    ├─ /db                                 → [authMiddleware, adminAuthMiddleware] + dbMonitoringRoutes
    │   ├─ GET  /api/db/health                                           (routes/db-monitoring.routes.ts:19)
    │   ├─ GET  /api/db/pool-stats                                        (:20)
    │   ├─ GET  /api/db/slow-queries                                      (:23)
    │   ├─ GET  /api/db/index-usage                                       (:24)
    │   ├─ GET  /api/db/table-stats                                       (:25)
    │   ├─ GET  /api/db/cache-stats                                       (:26)
    │   └─ POST /api/db/refresh-views                                    (:29)
    │
    ├─ /reconciliation                     → [authMiddleware, adminAuthMiddleware] + reconciliationRoutes
    │   ├─ GET  /api/reconciliation         (روت هم خودش auth+admin دارد) (routes/reconciliation.routes.ts:14)
    │   └─ POST /api/reconciliation/retry/:orderId                        (:61)
    │
    ├─ /circuit-breakers                   → [authMiddleware, adminAuthMiddleware] + circuitBreakerRoutes
    │   │   نامهای قابل کنترل (کباب-کیس): saleor، saleor-graphql، strapi، payment، storage، sms، email، google-oauth، lldap
    │   ├─ GET  /api/circuit-breakers                                     (routes/circuit-breaker.routes.ts:34)
    │   ├─ GET  /api/circuit-breakers/saleor                             (:55)
    │   ├─ POST /api/circuit-breakers/:name/force-open                    (:77)
    │   ├─ POST /api/circuit-breakers/:name/force-close                   (:108)
    │   └─ POST /api/circuit-breakers/:name/reset                         (:139)
    │
    │   ┌─── Circuit Breakers (9 عدد — همه در services/circuit-breaker.service.ts) ───┐
    │   │ Breaker           | نام داخلی       | Threshold | Timeout | Reset  | Fallback          | محل اتصال                                            │
    │   │ saleor            | Saleor-API      | 5         | 30s     | 60s    | کش/تهی (خنثی)      | reads محصولات و enrichment (layout.service)            │
    │   │ saleor-graphql    | Saleor-GraphQL  | 5         | 10s     | 60s    | ندارد — fail fast  | executeGraphQL: cart/checkout/auth/admin/reconciliation │
    │   │ strapi            | Strapi-CMS      | 3         | 45s     | 60s    | layout خالی        | layout.service / blog.service / bento-categories.service│
    │   │ payment           | Payment-Gateway | 3         | 20s     | 30s    | خطا — fail fast    | zarinpal.gateway.ts (zpPost)                           │
    │   │ storage           | MinIO-Storage   | 5         | 30s     | 60s    | placeholder        | تعریفشده — API مستقیماً MinIO را صدا نمیزند            │
    │   │ sms               | SMS-Gateway     | 3         | 15s     | 30s    | خطا — fail fast    | sms.service.js (sms.ir)                                │
    │   │ email             | Email-Gateway   | 3         | 15s     | 30s    | خطا — fail fast    | email.service.js (SMTP/nodemailer)                     │
    │   │ google-oauth      | Google-OAuth    | 3         | 10s     | 30s    | ندارد — fail fast  | oauth.service.js (tokeninfo)                           │
    │   │ lldap             | LLDAP-Admin     | 3         | 10s     | 30s    | ندارد — fail fast  | lldap-client.ts (login + GraphQL)                      │
    │   └──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
    │
    ├─ /admin                              → printAgentRoutes — محافظت با PRINT_TOKEN (هدر x-print-token یا ?token=) نه JWT
    │   │                                   ⚠️ قبل از adminRouter با JWT مونت میشود — فقط این سه مسیر را میگیرد
    │   ├─ GET  /api/admin/print-queue          [print-token] claim سفارشهای paid و print_status=pending،
    │   │                                       علامت PRINTED اتمیک (FOR UPDATE SKIP LOCKED) + فاکتور کامل JSON
    │   │                                       اگر تست پرینت pending باشد → testPrint:true و claim نمیشود (routes/print-agent.routes.ts:44)
    │   ├─ GET  /api/admin/print-queue/verify   [print-token] اعتبارسنجی توکن/اندپوینت برای setup CLI (:81)
    │   └─ POST /api/admin/print-queue/health   [print-token] ضربان هر ۶۰s + printerNames[] + testAck برای تایید تست (routes/print-agent.routes.ts:103)
    │
    └─ /admin                              → [authMiddleware, adminAuthMiddleware] + adminRouter
        ├─ /sales                         → adminSalesRoutes
        │   ├─ GET /api/admin/sales/kpis                                  (routes/admin/sales.routes.ts:11)
        │   ├─ GET /api/admin/sales/revenue                              (:12)
        │   ├─ GET /api/admin/sales/funnel                               (:13)
        │   ├─ GET /api/admin/sales/top-products                         (:14)
        │   ├─ GET /api/admin/sales/regional                             (:15)
        │   └─ GET /api/admin/sales/dashboard                            (:18)
        │
        ├─ /executive                     → adminExecutiveRoutes
        │   ├─ GET /api/admin/executive/kpis                              (routes/admin/executive.routes.ts:11)
        │   ├─ GET /api/admin/executive/comparative                      (:12)
        │   ├─ GET /api/admin/executive/alerts                           (:13)
        │   ├─ GET /api/admin/executive/revenue-breakdown                (:14)
        │   ├─ GET /api/admin/executive/top-performers                   (:15)
        │   └─ GET /api/admin/executive/dashboard                        (:18)
        │
        ├─ /operations                    → adminOperationsRoutes
        │   ├─ GET /api/admin/operations/kpis                             (routes/admin/operations.routes.ts:11)
        │   ├─ GET /api/admin/operations/orders                          (:12)
        │   ├─ GET /api/admin/operations/inventory-alerts                (:13)
        │   ├─ GET /api/admin/operations/system-health                   (:14)
        │   ├─ GET /api/admin/operations/performance                     (:15)
        │   ├─ GET /api/admin/operations/team-activity                   (:16)
        │   ├─ GET /api/admin/operations/test                            (:19)
        │   └─ GET /api/admin/operations/dashboard                       (:22)
        │
        ├─ /financial                     → adminFinancialRoutes
        │   ├─ GET /api/admin/financial/kpis                              (routes/admin/financial.routes.ts:11)
        │   ├─ GET /api/admin/financial/profit-margin                    (:12)
        │   ├─ GET /api/admin/financial/cash-flow                        (:13)
        │   ├─ GET /api/admin/financial/expenses                         (:14)
        │   ├─ GET /api/admin/financial/revenue-streams                  (:15)
        │   ├─ GET /api/admin/financial/ratios                           (:16)
        │   └─ GET /api/admin/financial/dashboard                        (:19)
        │
        ├─ /customers                     → adminCustomerRoutes
        │   ├─ GET /api/admin/customers/segments                          (routes/admin/customer.routes.ts:11)
        │   ├─ GET /api/admin/customers/cohort                           (:12)
        │   ├─ GET /api/admin/customers/behavior                         (:13)
        │   ├─ GET /api/admin/customers/lifetime-value                   (:14)
        │   ├─ GET /api/admin/customers/churn                            (:15)
        │   ├─ GET /api/admin/customers/engagement                       (:16)
        │   └─ GET /api/admin/customers/dashboard                        (:19)
        │
        ├─ /tickets                       → adminTicketsRoutes
        │   ├─ GET    /api/admin/tickets                                  (routes/admin/tickets.routes.ts:22)
        │   ├─ GET    /api/admin/tickets/:id                              (:25)
        │   ├─ PATCH  /api/admin/tickets/:id                              (:28)
        │   ├─ GET    /api/admin/tickets/:id/comments                     (:31)
        │   ├─ POST   /api/admin/tickets/:id/comments                     (:39)
        │   ├─ POST   /api/admin/tickets/:id/assign                       (:80)
        │   └─ PATCH  /api/admin/tickets/:id/status                       (:83)
        │
        ├─ /payments                      → adminPaymentsRoutes
        │   ├─ GET    /api/admin/payments/gateways                        (routes/admin/payments.routes.ts:13)
        │   ├─ POST   /api/admin/payments/gateways                        (:47)
        │   ├─ PUT    /api/admin/payments/gateways/:id                     (:88)
        │   ├─ PATCH  /api/admin/payments/gateways/:id/toggle             (:118)
        │   ├─ DELETE /api/admin/payments/gateways/:id                     (:140)
        │   ├─ GET    /api/admin/payments/transactions                     (:160)
        │   └─ POST   /api/admin/payments/refund/:txId                     (:177)
        │
        ├─ /members                       → adminMembersRoutes
        │   ├─ GET    /api/admin/members                                  (routes/admin/members.routes.ts:14)
        │   ├─ GET    /api/admin/members/stats/overview                   (:71)
        │   ├─ GET    /api/admin/members/:id                              (:92)
        │   └─ DELETE /api/admin/members/:id  (گارد: خودش/آخرین ادمین/دارای سفارش) (:152)
        │
        ├─ /carts                         → adminCartsRoutes
        │   ├─ GET    /api/admin/carts                                    (routes/admin/carts.routes.ts:13)
        │   ├─ GET    /api/admin/carts/stats/overview                     (:109)
        │   ├─ GET    /api/admin/carts/payment-issues                     (:159)
        │   ├─ GET    /api/admin/carts/:id                                (:217)
        │   └─ DELETE /api/admin/carts/:id                                (:309)
        │
        ├─ /system                        → adminSystemRoutes
        │   ├─ GET  /api/admin/system/status                              (routes/admin/system.routes.ts:123)
        │   ├─ GET  /api/admin/system/resources                          (:138)
        │   ├─ POST /api/admin/system/restart/:service                    (:166)
        │   ├─ GET  /api/admin/system/backups                             (:181)
        │   ├─ POST /api/admin/system/backups                             (:232)
        │   ├─ POST /api/admin/system/backups/upload  + multer           (:293)
        │   ├─ POST /api/admin/system/backups/:id/restore                 (:461)
        │   ├─ DELETE /api/admin/system/backups/:id                        (:643)
        │   ├─ GET  /api/admin/system/backups/:id/download                (:654)
        │   ├─ GET  /api/admin/system/db/status                           (:710)
        │   ├─ GET  /api/admin/system/db/tables                           (:734)
        │   ├─ GET  /api/admin/system/db/connections                      (:750)
        │   ├─ GET  /api/admin/system/redis/status                        (:765)
        │   ├─ POST /api/admin/system/redis/flush                         (:791)
        │   ├─ GET  /api/admin/system/workers                             (:827)
        │   ├─ POST /api/admin/system/workers/scale                       (:840)
        │   ├─ GET  /api/admin/system/logs/:service                       (:858)
        │   ├─ POST /api/admin/system/chaos/kill/:service                 (:879)
        │   ├─ POST /api/admin/system/redis/failover                      (:917)
        │   ├─ GET  /api/admin/system/environment                         (:935)
        │   ├─ PUT  /api/admin/system/environment/:key                    (:940)
        │   ├─ GET  /api/admin/system/audit-log                           (:969)
        │   └─ GET  /api/admin/system/integrations                        (:977)
        │
        ├─ /orders                        → adminOrdersRoutes
        │   ├─ GET /api/admin/orders/stats                                (routes/admin/orders.routes.ts:10)
        │   ├─ GET /api/admin/orders                                     (:60)
        │   └─ GET /api/admin/orders/:id                                  (:167)
        │
        ├─ /roles                         → adminRolesRoutes
        │   ├─ GET    /api/admin/roles                                    (routes/admin/roles.routes.ts:72)
        │   ├─ GET    /api/admin/roles/:id                                (:125)
        │   ├─ POST   /api/admin/roles                                    (:183)
        │   ├─ PUT    /api/admin/roles/:id                                (:241)
        │   ├─ DELETE /api/admin/roles/:id                                (:296)
        │   ├─ POST   /api/admin/roles/:id/members                        (:330)
        │   └─ DELETE /api/admin/roles/:id/members/:userId                (:382)
        │
        └─ /lldap                         → adminLdapRoutes
            ├─ GET    /api/admin/lldap/status                             (routes/admin/lldap.routes.ts:37)
            ├─ POST   /api/admin/lldap/provision                         (:66)
            ├─ DELETE /api/admin/lldap/users/:id                         (:171)
            └─ POST   /api/admin/lldap/sync-roles                        (:192)
        │
└─ /print                         → adminPrintRoutes (مدیریت agentهای چاپ — JWT ادمین)
            ├─ GET    /api/admin/print/agents                             (routes/admin/print.routes.ts:31)
            ├─ GET    /api/admin/print/agents/:id                         (:154)
            ├─ POST   /api/admin/print/agents          → توکن یکبارمصرف    (:45)
            ├─ POST   /api/admin/print/agents/:id/regenerate  → rotate + re-enable revoked (:69)
            ├─ POST   /api/admin/print/agents/:id/revoke     → soft-revoke (record kept)  (:88)
            ├─ POST   /api/admin/print/agents/:id/test       → تست پرینت (agent در poll بعدی) (:118)
            ├─ DELETE /api/admin/print/agents/:id            → permanent delete          (:135)
            └─ GET    /api/admin/print/stats                                       (:150)
```

---

## یادداشتها / یافتهها

1. **فایلهای legacy سوار نشده:** `api/cart.routes.js` (Saleor-based) و `api/cartLocal.routes.js` در `app.ts` import و mount نشدهاند — روتهای `/api/cart/products/:slug`، `/api/cart/add-item` و … **در runtime وجود ندارند**. کارت واقعی از `api/cartUnified.routes.ts` سرو میشود.
2. **`/api/reviews/admin/*` در سند قبلی نبود** — حالا اضافه شد (۴ روت، پشت auth+admin).
3. **`/api/admin/members/:id` (DELETE)** — اخیراً اضافه شده (کامیت `e87a8ff2`).
4. **`/api/admin/system`** روتهای اضافه دارد: `backups/upload`، `backups/:id/download`، `environment`، `environment/:key`.
5. **`/api/sessions/revoke-all`** و **`/api/layout/:slug/meta`** در سند قبلی جا افتاده بودند.
6. **`/api/circuit-breakers`** (۵ روت) و **`/api/admin/roles`** (۷ روت) و **`/api/admin/lldap`** (۴ روت) و **`/api/admin/orders`** (۳ روت) و **`/internal/cache`** (۷ روت) در سند قبلی نبودند.
7. **ریتلیمیت ریویو/کامنت:** بله — ریویو `100/min` (و helpful `5/h`)، تیکت/کامنت `100/min` (درونحافظهای). برای سطوح ترافیک بالا، افزودن لیمیتر Redis مشترک برای `POST /reviews` و `POST /tickets/:id/comments` پیشنهاد میشود.
8. **بعد از اصلاحات ریتلیمیت:** `/recommendations`، `/blog`، `/seo`، `/suggestions`، `/product-metadata` حالا `browsingRateLimit` (200/min) دارند. بدون ریتلیمیت اختصاصی باقیمانده: `/payments/gateways` (فقط general)، سلامتچکها (`/reviews/health`، `/tickets/health`، `/orders/health`، `/wallet/health`) و `/analytics/track` (فقط optionalAuth) — عمداً بدون لیمیت.
9. **رفع «ریتلیمیت لاگین عملاً ۱ بار»:** (a) `otpSendCooldown`/`otpVerifyCooldown` دیگر اولین تلاشِ یک پنجره را قفل نمیکنند — فقط تلاشهای تکراری cooldown نمایی میگیرند (150s→300s→… برای ارسال، 30s→60s→… برای verify). (b) بعد از ورود موفق، cooldown ارسال هم ریست میشود تا لاگین مجدد فوری مسدود نشود. (c) `strictLimiter` درونحافظهای از `/phone/magic-code/verify` و `/magic-link/verify` حذف شد (لایههای Redis مشترک بین ورکرها کافیاند). (d) `otpVerifyLimiter` از ۵ به ۱۰ در ۱۵ دقیقه افزایش یافت.
10. **Circuit breakers سرویسهای خارجی (۹ عدد — جدول کامل در درخت، زیر `/circuit-breakers`):** همهٔ فراخوانیهای خروجی به سرویس خارجی زیر breaker میروند تا خرابی downstream باعث hang یا waterfall نشود. الگو: Closed → Open → Half-Open؛ پس از بازشدن، فراخوانیها رد شده (و در صورت وجود fallback استفاده میشود) و بعد از `timeout` حالت Half-Open تست میشود. سه دسته: (a) **با fallback خنثی** — `saleor` (کش/تهی) و `strapi` (layout خالی) و `storage` (placeholder، تعریفشده ولی بیاستفاده). (b) **fail fast با fallback خطادار** — `payment` (ZarinPal `zpPost`)، `sms` (sms.ir)، `email` (SMTP) — کاربر فوراً از خرابی باخبر میشود نه اینکه منتظر HTTP معلق بماند. (c) **بدون fallback — شکست سریع** — `saleor-graphql` (مسیر حیاتی `executeGraphQL`: cart/checkout/auth/admin/reconciliation، timeout 10s طبق قوانین CLAUDE.md)، `google-oauth` (tokeninfo)، `lldap` (admin directory). همه در `GET /api/circuit-breakers` و کنترلها (force-open/close/reset) قابل مشاهده/مدیریتاند.
12. **اندپوینتهای GDPR جدید:** `GET /api/me/data-export` (خروجی کامل دادهٔ شخصی: پروفایل، آدرسها، سفارشها، کیف پول + تراکنشها، سشنها، ریویوها، تیکتها) و `DELETE /api/me/delete-account` (اگر سابقهٔ سفارش یا موجودی کیف پول > ۰ باشد → anonymize شامل حذف PII/غیرفعالسازی/revoke سشنها؛ در غیر این صورت hard-delete با cascade). هر دو پشت `authMiddleware`.
13. **باگ sitemap:** فرانتاند قبلاً `GET /api/blog-posts` صدا میزد که در بکاند وجود نداشت (فقط `/api/blog` و `/api/blog/:slug`) → پستهای بلاگ در sitemap همیشه خالی بودند. اصلاح: `sitemap.ts` حالا `/api/blog` را صدا میزند و هر دو shape آرایه/`{data}` را میپذیرد.
14. **سیستم Local Print Agent:** سه روت چاپی (`/api/admin/print-queue` + `/verify` + `/health`) با توکن agent (جدول `printer_agents`، هدر `x-print-token`) یا `PRINT_TOKEN` env محافظت میشوند و **قبل از** adminRouter با JWT مونت شدهاند — چون agent مرورگر/لاگین ندارد. `/print-queue` سفارشهای `payment_status='paid' AND print_status='pending'` را با `FOR UPDATE SKIP LOCKED` اتمیک claim و بلافاصله `print_status='printed'` میکند تا در pollهای بعدی تکرار نشوند. مدیریت agentها (create/rotate/revoke/delete/status/stats) زیر `/api/admin/print/*` پشت JWT ادمین است — `POST .../revoke` نرمافزاری است (توکن از کار میافتد ولی رکورد با وضعیت Revoked میماند و با `POST .../regenerate` میتوان دوباره فعالش کرد)، `DELETE .../:id` حذف کامل رکورد است. `POST /agents/:id/test` یک تست پرینت را در صف میگذارد — در poll بعدی agent بهجای claim فاکتور، `testPrint:true` دریافت میکند، صفحهٔ نمونه را چاپ و از طریق health با `testAck` تایید میکند. ستون `printers` (jsonb) لیست پرینترهای agent را نگه میدارد؛ agent فاکتورها را round-robin بین آنها پخش میکند. CLI مرتبط: `platform/apps/print-agent`.

---

**تعداد تقریبی: ~260 اندپوینت (بدون احتساب روتهای legacy سوارنشده) در ~44 فایل روت.**

| دسته | تعداد |
|---|---|
| Auth (auth + confirm + setup) | 22 |
| Sessions | 4 |
| User Profile (/me) | 12 |
| Cart Unified | 11 |
| Payments | 8 |
| Orders | 9 |
| Products + Product-metadata | 5 |
| Layout / Filters / Search / SEO / Suggestions / Bento | 13 |
| Reviews | 12 |
| Recommendations / Blog | 5 |
| Analytics | 5 |
| Addresses / Wallet / Tickets | 26 |
| Webhooks | 2 |
| Docker / Cache / DB / Reconciliation / Circuit-breakers | 20 |
| Internal metrics + cache | 10 |
| Print Agent (token-protected) | 3 |
| Admin (14 زیرروتر) | ~86 |
| Health & Metrics (root) | 5 |
---

## 🛒 Checkout & Logistics Flow (Enterprise Architecture)

This section maps out the advanced purchasing flow leveraging **Node.js (Custom API)** as the logistics/cart truth and **Saleor** as the pricing/inventory truth.

### Phase 1: High-Performance Cart (Node.js)
Endpoints:
- `GET /api/cart` - Retrieves the user's/guest's cart from PostgreSQL (`carts` table) and enriches products using fast views (`saleorDb`).
- `POST /api/cart/items` - Adds item to cart. Checks fast views for stock/availability. 
- `POST /api/cart/delivery-method` - Validates and assigns delivery method using the **Custom Logistics Engine**. Limits are fetched dynamically from PG settings (`app_settings`).

*Saleor is NOT used for simple cart operations to maximize speed.*

### Phase 2: Checkout Prep & Lazy User Sync
Endpoints:
- `POST /api/cart/checkout`
  - Validates OTP verification (`users.is_verified`).
  - Checks if user has a `saleor_id`.
  - If NO `saleor_id`: Initiates a background **UserSyncWorker** (BullMQ) and returns `checkout_creating: true`. Frontend shows a loading spinner instead of failing.
  - If YES `saleor_id`: Moves on to the next phase smoothly.

### Phase 3: The Handshake (Saleor + Node Logistics)
Endpoints:
- `POST /api/payments/checkout`
  - Validates `userSyncWorker` completion.
  - **Saleor Side (Source of Pricing Truth):** Creates the official Checkout in Saleor via GraphQL. Saleor locks inventory and calculates `saleorSubtotal` (incorporating any coupons, promos, taxes).
  - A symbolic $0 shipping method is attached in Saleor to pass validation. 
  - **Node Side (Source of Logistics Truth):** Pulls the *actual* shipping cost from the selected Logistics Gateway (`actualShippingCost`).
  - **Payment Integration:** 
    `MasterTotal = saleorSubtotal + actualShippingCost`
    Custom API pushes this exact `MasterTotal` to the ZarinPal Gateway.

### Phase 4: Resolution & Operations
Endpoints:
- `GET /api/payments/callback`
  - Returns from ZarinPal. Verifies the transaction.
  - Marks Node.js `orders` table as `PAID`.
  - Executes `checkoutComplete` in Saleor via GraphQL.
  - Saleor converts the Checkout to an **Order** and deducts physical inventory.
  - Custom API injects transparent metadata (e.g., `deliveryMethodName: "Peyk"`, `Shipping Cost: 80000`) into Saleor's Order metadata to instruct the warehouse/operations team.
