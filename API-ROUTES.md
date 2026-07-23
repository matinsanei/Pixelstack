# PixelStack Enterprise — Backend API Routes

**Base URL:** `/api` (also mounted at `/` for legacy compatibility)

---

## Authentication & Sessions

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| POST | `/api/auth/register` | Public | Register new account (email) | `api/auth.routes.js:42` |
| POST | `/api/auth/login` | Public | Login with email/password | `api/auth.routes.js:31` |
| POST | `/api/auth/logout` | Public | Logout & invalidate session | `api/auth.routes.js:28` |
| POST | `/api/auth/refresh` | Public | Refresh access token | `api/auth.routes.js:44` |
| POST | `/api/auth/verify-email` | Public | Verify email (one-time-use token in body) | `api/auth.routes.js:43` |
| GET | `/api/auth/me` | Auth | Get current user profile | `api/auth.routes.js:51` |
| POST | `/api/auth/phone/send-code` | Public | Send SMS verification code | `api/auth.routes.js:37` |
| POST | `/api/auth/phone/register` | Public | Register with phone number | `api/auth.routes.js:47` |
| POST | `/api/auth/phone/login` | Public | Login with phone/password | `api/auth.routes.js:32` |
| POST | `/api/auth/phone/magic-code/verify` | Public | Verify phone OTP & login | `api/auth.routes.js:33` |
| GET | `/api/auth/magic-link/verify` | Public | Verify magic link login | `api/auth.routes.js:34` |
| GET | `/api/auth/google` | Public | Google OAuth redirect | `api/auth.routes.js:45` |
| GET | `/api/auth/google/callback` | Public | Google OAuth callback | `api/auth.routes.js:46` |
| POST | `/api/auth/initiate` | Public | Initiate authentication flow | `api/auth.routes.js:53` |
| POST | `/api/auth/complete-profile` | Token | Complete user profile | `api/auth.routes.js:56` |
| POST | `/api/auth/first-admin` | Public | Create first admin (one-time) | `api/auth.routes.js:59` |
| POST | `/api/auth/confirm/confirm-account` | Public | Confirm account | `api/auth-confirm.routes.js:7` |
| GET | `/api/auth/setup/status` | Public | Check if setup is needed | `api/auth-setup.routes.js:13` |
| POST | `/api/auth/setup` | Public | Create first admin (setup flow) | `api/auth-setup.routes.js:31` |
| POST | `/api/auth/setup/reset-password` | Public | Reset password via recovery token | `api/auth-setup.routes.js:128` |

## Sessions Management

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/sessions/me` | Auth | List active sessions | `api/session.routes.js:7` |
| DELETE | `/api/sessions/:sessionId` | Auth | Revoke a session | `api/session.routes.js:8` |
| POST | `/api/sessions/device` | Auth | Associate device with session | `api/session.routes.js:10` |

## User Profile

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/me/settings` | Auth | Get user settings | `api/user.routes.js:15` |
| PATCH | `/api/me/settings` | Auth | Update user settings | `api/user.routes.js:18` |
| POST | `/api/me/phone/send-otp` | Auth | Send phone verification OTP | `api/user.routes.js:22` |
| POST | `/api/me/phone/verify-otp` | Auth | Verify phone OTP | `api/user.routes.js:23` |

---

## Cart & Checkout

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/cart` | Optional | Get cart contents | `api/cartUnified.routes.ts:22` |
| POST | `/api/cart/items` | Optional | Add item to cart | `api/cartUnified.routes.ts:23` |
| PATCH | `/api/cart/items/:variantId` | Optional | Update item quantity | `api/cartUnified.routes.ts:24` |
| DELETE | `/api/cart/items/:variantId` | Optional | Remove item from cart | `api/cartUnified.routes.ts:25` |
| POST | `/api/cart/checkout` | Auth | Create order from cart | `api/cartUnified.routes.ts:26` |
| POST | `/api/cart/guest-checkout` | Public | Create order as guest | `api/cartUnified.routes.ts:27` |
| POST | `/api/cart/migrate` | Auth | Merge guest cart to user | `api/cartUnified.routes.ts:28` |
| POST | `/api/cart/shipping-address` | Optional | Set shipping address | `api/cartUnified.routes.ts:29` |
| POST | `/api/cart/delivery-method` | Optional | Set delivery method | `api/cartUnified.routes.ts:30` |
| POST | `/api/cart/email` | Optional | Set cart email | `api/cartUnified.routes.ts:31` |
| POST | `/api/cart/clear` | Optional | Clear cart | `api/cartUnified.routes.ts:32` |

## Cart Legacy (Saleor-based)

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/cart/products/:slug` | Public | Get product details for cart | `api/cart.routes.js:19` |
| GET | `/api/cart` | Public | Get Saleor cart | `api/cart.routes.js:22` |
| POST | `/api/cart/add-item` | Public | Add item (Saleor) | `api/cart.routes.js:25` |
| POST | `/api/cart/update-item` | Public | Update item (Saleor) | `api/cart.routes.js:28` |
| POST | `/api/cart/remove-item` | Public | Remove item (Saleor) | `api/cart.routes.js:31` |
| POST | `/api/cart/email` | Public | Update email (Saleor) | `api/cart.routes.js:34` |
| POST | `/api/cart/shipping-address` | Public | Update shipping (Saleor) | `api/cart.routes.js:37` |
| POST | `/api/cart/delivery-method` | Public | Set delivery (Saleor) | `api/cart.routes.js:40` |
| POST | `/api/cart/initialize-payment` | Public | Initialize payment (Saleor) | `api/cart.routes.js:43` |

---

## Payments

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/payments/gateways` | Public | List available payment gateways | `api/payment.routes.ts:29` |
| POST | `/api/payments/initiate` | Auth | Initiate a payment | `api/payment.routes.ts:43` |
| GET | `/api/payments/redirect/:txId` | Public | Payment redirect (gateway → user) | `api/payment.routes.ts:62` |
| POST | `/api/payments/checkout` | Optional | Full checkout: create order + initiate payment | `api/payment.routes.ts:92` |
| GET | `/api/payments/callback/:gatewaySlug` | Public | Gateway callback (GET redirect) | `api/payment.routes.ts:280` |
| POST | `/api/payments/callback/:gatewaySlug` | Public | Gateway callback (POST) | `api/payment.routes.ts:469` |
| POST | `/api/payments/webhook/:gatewaySlug` | Public | Gateway webhook (server-to-server) | `api/payment.routes.ts:490` |
| GET | `/api/payments/status/:txId` | Auth | Get transaction status | `api/payment.routes.ts:509` |

---

## Orders

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/orders/health` | Public | Orders service health check | `modules/orders/orders.routes.ts:15` |
| GET | `/api/orders` | Auth | List user orders | `modules/orders/orders.routes.ts:20` |
| POST | `/api/orders` | Auth | Create order | `modules/orders/orders.routes.ts:21` |
| GET | `/api/orders/:id` | Auth | Get order details | `modules/orders/orders.routes.ts:22` |
| PATCH | `/api/orders/:id` | Auth | Update order | `modules/orders/orders.routes.ts:23` |
| DELETE | `/api/orders/:id` | Auth | Cancel order | `modules/orders/orders.routes.ts:24` |
| GET | `/api/orders/:id/items` | Auth | Get order items | `modules/orders/orders.routes.ts:25` |
| PATCH | `/api/orders/:id/status` | Auth | Update order status | `modules/orders/orders.routes.ts:26` |
| GET | `/api/orders/:id/history` | Auth | Get status history | `modules/orders/orders.routes.ts:27` |

---

## Products & Catalog

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| POST | `/api/products` | Public | Search/list products | `api/products.routes.js:8` |
| GET | `/api/products/compare` | Public | Compare products | `api/products.routes.js:14` |
| GET | `/api/products/:slug` | Public | Get product by slug | `api/products.routes.js:20` |
| GET | `/api/product-metadata/:saleorId` | Public | Get product metadata | `api/productMetadata.routes.js` |
| PATCH | `/api/product-metadata/:saleorId` | Admin | Update product metadata | `api/productMetadata.routes.js:11` |
| POST | `/api/product-metadata/sync-from-saleor` | Admin | Sync metadata from Saleor | `api/productMetadata.routes.js:14` |

## Layouts & CMS

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/layout/preview/page/:slug` | Preview | Preview draft page layout | `api/layout.routes.js:9` |
| GET | `/api/layout/preview/product/:productSlug` | Preview | Preview draft product layout | `api/layout.routes.js:10` |
| GET | `/api/layout/product/:productSlug` | Public | Get product layout | `api/layout.routes.js:13` |
| GET | `/api/layout/animated-badge/:cardSlug` | Public | Get animated badge data | `api/layout.routes.js:18` |
| GET | `/api/layout/:slug` | Public | Get page layout | `api/layout.routes.js:23` |

## Filters

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/filters/metadata` | Public | Get filter metadata | `api/filters.routes.js:6` |
| POST | `/api/filters/metadata` | Public | Get filter metadata (POST) | `api/filters.routes.js:7` |

## Search

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/search/suggestions` | Public | Search suggestions (cached) | `api/search.routes.js:8` |

## SEO

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/seo/structured-data` | Public | Get JSON-LD structured data | `api/seo.routes.js:9` |

## Suggestions

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/suggestions/for-me` | Auth | Personalized suggestions | `api/suggestions.routes.js:10` |

## Bento Categories

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/bento-categories` | Public | List bento categories | `api/bento-categories.routes.js:7` |

---

## Reviews

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/reviews/health` | Public | Reviews health check | `api/review.routes.js:13` |
| GET | `/api/reviews/my` | Auth | Get user's reviews | `api/review.routes.js:16` |
| GET | `/api/reviews/:saleorProductId` | Public | Get reviews for product | `api/review.routes.js:31` |
| POST | `/api/reviews` | Auth | Create a review | `api/review.routes.js:34` |
| POST | `/api/reviews/:id/helpful` | Public | Mark review as helpful | `api/review.routes.js:37` |
| PUT | `/api/reviews/:id` | Auth | Update a review | `api/review.routes.js:40` |
| DELETE | `/api/reviews/:id` | Auth | Delete a review | `api/review.routes.js:43` |
| GET | `/api/reviews/product/:productSlug` | Public | Get reviews by product slug | `api/review.routes.js:45` |

## Recommendations

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/recommendations/related/:productId` | Public | Related products | `api/recommendations.routes.js:6` |
| GET | `/api/recommendations/suggestions` | Public | Product suggestions | `api/recommendations.routes.js:7` |

## Blog

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/blog/preview/:slug` | Preview | Preview draft post | `api/blog.routes.js:10` |
| GET | `/api/blog` | Public | List blog posts | `api/blog.routes.js:13` |
| GET | `/api/blog/:slug` | Public | Get blog post by slug | `api/blog.routes.js:14` |

---

## Addresses

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/addresses` | Auth | List addresses | `modules/addresses/addresses.routes.ts:21` |
| POST | `/api/addresses` | Auth | Create address | `modules/addresses/addresses.routes.ts:22` |
| POST | `/api/addresses/validate` | Auth | Validate address | `modules/addresses/addresses.routes.ts:23` |
| GET | `/api/addresses/:id` | Auth | Get address | `modules/addresses/addresses.routes.ts:24` |
| PATCH | `/api/addresses/:id` | Auth | Update address | `modules/addresses/addresses.routes.ts:25` |
| DELETE | `/api/addresses/:id` | Auth | Delete address | `modules/addresses/addresses.routes.ts:26` |
| PATCH | `/api/addresses/:id/set-default` | Auth | Set default address | `modules/addresses/addresses.routes.ts:27` |

## Wallet

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/wallet/health` | Public | Wallet health check | `modules/wallet/wallet.routes.ts:15` |
| GET | `/api/wallet` | Auth | Get wallet balance | `modules/wallet/wallet.routes.ts:20` |
| GET | `/api/wallet/transactions` | Auth | List transactions | `modules/wallet/wallet.routes.ts:21` |
| GET | `/api/wallet/statement` | Auth | Get wallet statement | `modules/wallet/wallet.routes.ts:22` |
| GET | `/api/wallet/transactions/:id` | Auth | Get transaction details | `modules/wallet/wallet.routes.ts:23` |
| POST | `/api/wallet/credit` | Admin | Credit wallet | `modules/wallet/wallet.routes.ts:24` |
| POST | `/api/wallet/debit` | Auth | Debit wallet | `modules/wallet/wallet.routes.ts:25` |
| POST | `/api/wallet/lock` | Auth | Lock balance | `modules/wallet/wallet.routes.ts:26` |
| POST | `/api/wallet/unlock` | Auth | Unlock balance | `modules/wallet/wallet.routes.ts:27` |

## Tickets

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/tickets/health` | Public | Tickets health check | `modules/tickets/tickets.routes.ts:15` |
| GET | `/api/tickets` | Auth | List tickets | `modules/tickets/tickets.routes.ts:20` |
| POST | `/api/tickets` | Auth | Create ticket | `modules/tickets/tickets.routes.ts:21` |
| GET | `/api/tickets/:id` | Auth | Get ticket | `modules/tickets/tickets.routes.ts:22` |
| PATCH | `/api/tickets/:id` | Auth | Update ticket | `modules/tickets/tickets.routes.ts:23` |
| DELETE | `/api/tickets/:id` | Auth | Delete ticket | `modules/tickets/tickets.routes.ts:24` |
| GET | `/api/tickets/:id/comments` | Auth | Get ticket comments | `modules/tickets/tickets.routes.ts:25` |
| POST | `/api/tickets/:id/comments` | Auth | Add comment | `modules/tickets/tickets.routes.ts:26` |
| POST | `/api/tickets/:id/attachments` | Auth | Add attachment | `modules/tickets/tickets.routes.ts:27` |
| POST | `/api/tickets/:id/assign` | Admin | Assign ticket | `modules/tickets/tickets.routes.ts:28` |
| PATCH | `/api/tickets/:id/status` | Auth | Change ticket status | `modules/tickets/tickets.routes.ts:29` |

## Analytics

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/analytics/health` | Public | Analytics health check | `api/analytics.routes.js:18` |
| POST | `/api/analytics/track` | Optional | Track events | `api/analytics.routes.js:22` |
| GET | `/api/analytics/summary/clicks` | Admin | Page click summary | `api/analytics.routes.js:25` |
| GET | `/api/analytics/journey` | Admin | User journey data | `api/analytics.routes.js:26` |
| GET | `/api/analytics/popular-pages` | Admin | Popular pages | `api/analytics.routes.js:27` |

---

## Webhooks

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| POST | `/api/webhooks/refresh-products-view` | Internal | Refresh materialized view | `api/webhook.routes.js:11` |
| POST | `/api/webhooks/saleor/product` | Webhook | Saleor product webhook | `api/webhook.routes.js:48` |

---

## Internal — Docker Management (Admin)

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/docker/test` | Admin | Docker test endpoint | `api/docker.routes.js:83` |
| GET | `/api/docker/status` | Admin | All containers status | `api/docker.routes.js:88` |
| GET | `/api/docker/stats` | Admin | Container resource stats | `api/docker.routes.js:142` |
| GET | `/api/docker/logs/:containerName/stream` | Admin | Stream container logs | `api/docker.routes.js:180` |
| POST | `/api/docker/container/:containerName/:action` | Admin | Start/stop/restart container | `api/docker.routes.js:376` |

## Internal — Cache Management (Admin)

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| POST | `/api/cache/purge` | Admin | Purge cache | `api/cache-purge.routes.ts:15` |

## Internal — Database Monitoring (Admin)

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/db/health` | Admin | Database health check | `routes/db-monitoring.routes.ts:20` |
| GET | `/api/db/pool-stats` | Admin | Connection pool stats | `routes/db-monitoring.routes.ts:21` |
| GET | `/api/db/slow-queries` | Admin | Slow query log | `routes/db-monitoring.routes.ts:24` |
| GET | `/api/db/index-usage` | Admin | Index usage stats | `routes/db-monitoring.routes.ts:25` |
| GET | `/api/db/table-stats` | Admin | Table statistics | `routes/db-monitoring.routes.ts:26` |
| GET | `/api/db/cache-stats` | Admin | DB cache stats | `routes/db-monitoring.routes.ts:27` |
| POST | `/api/db/refresh-views` | Admin | Refresh materialized views | `routes/db-monitoring.routes.ts:31` |

## Internal — Reconciliation (Admin)

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/api/reconciliation` | Admin | Get reconciliation report | `routes/reconciliation.routes.ts:14` |
| POST | `/api/reconciliation/retry/:orderId` | Admin | Retry stuck order | `routes/reconciliation.routes.ts:54` |

## Internal — Metrics (Admin)

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/internal/metrics/health` | Admin | Detailed health metrics | `routes/metrics.routes.ts:15` |
| GET | `/internal/metrics/performance` | Admin | Performance metrics | `routes/metrics.routes.ts:18` |
| GET | `/internal/metrics/prometheus` | Admin | Prometheus scrape endpoint | `routes/metrics.routes.ts:21` |

## Internal — Cache Monitoring (Admin)

| Method | Path | Auth | Description | File |
|--------|------|------|-------------|------|
| GET | `/internal/cache/*` | Admin | Cache monitoring dashboard | `controllers/cache-monitoring.controller.js` |

---

## Admin Dashboard

All admin routes require `authMiddleware + adminAuthMiddleware`.

### Sales Dashboard (`/api/admin/sales`)

| Method | Path | Description | File |
|--------|------|-------------|------|
| GET | `/api/admin/sales/kpis` | Sales KPIs | `routes/admin/sales.routes.ts:11` |
| GET | `/api/admin/sales/revenue` | Revenue data | `routes/admin/sales.routes.ts:12` |
| GET | `/api/admin/sales/funnel` | Sales funnel | `routes/admin/sales.routes.ts:13` |
| GET | `/api/admin/sales/top-products` | Top products | `routes/admin/sales.routes.ts:14` |
| GET | `/api/admin/sales/regional` | Regional performance | `routes/admin/sales.routes.ts:15` |
| GET | `/api/admin/sales/dashboard` | Full sales dashboard | `routes/admin/sales.routes.ts:18` |

### Executive Dashboard (`/api/admin/executive`)

| Method | Path | Description | File |
|--------|------|-------------|------|
| GET | `/api/admin/executive/kpis` | Executive KPIs | `routes/admin/executive.routes.ts:11` |
| GET | `/api/admin/executive/comparative` | Comparative metrics | `routes/admin/executive.routes.ts:12` |
| GET | `/api/admin/executive/alerts` | Performance alerts | `routes/admin/executive.routes.ts:13` |
| GET | `/api/admin/executive/revenue-breakdown` | Revenue breakdown | `routes/admin/executive.routes.ts:14` |
| GET | `/api/admin/executive/top-performers` | Top performers | `routes/admin/executive.routes.ts:15` |
| GET | `/api/admin/executive/dashboard` | Full executive dashboard | `routes/admin/executive.routes.ts:18` |

### Operations Dashboard (`/api/admin/operations`)

| Method | Path | Description | File |
|--------|------|-------------|------|
| GET | `/api/admin/operations/kpis` | Operations KPIs | `routes/admin/operations.routes.ts:11` |
| GET | `/api/admin/operations/orders` | Realtime orders | `routes/admin/operations.routes.ts:12` |
| GET | `/api/admin/operations/inventory-alerts` | Inventory alerts | `routes/admin/operations.routes.ts:13` |
| GET | `/api/admin/operations/system-health` | System health | `routes/admin/operations.routes.ts:14` |
| GET | `/api/admin/operations/performance` | Performance metrics | `routes/admin/operations.routes.ts:15` |
| GET | `/api/admin/operations/team-activity` | Team activity | `routes/admin/operations.routes.ts:16` |
| GET | `/api/admin/operations/test` | Hot reload test | `routes/admin/operations.routes.ts:19` |
| GET | `/api/admin/operations/dashboard` | Full operations dashboard | `routes/admin/operations.routes.ts:22` |

### Financial Dashboard (`/api/admin/financial`)

| Method | Path | Description | File |
|--------|------|-------------|------|
| GET | `/api/admin/financial/kpis` | Financial KPIs | `routes/admin/financial.routes.ts:11` |
| GET | `/api/admin/financial/profit-margin` | Profit margins | `routes/admin/financial.routes.ts:12` |
| GET | `/api/admin/financial/cash-flow` | Cash flow | `routes/admin/financial.routes.ts:13` |
| GET | `/api/admin/financial/expenses` | Expense breakdown | `routes/admin/financial.routes.ts:14` |
| GET | `/api/admin/financial/revenue-streams` | Revenue streams | `routes/admin/financial.routes.ts:15` |
| GET | `/api/admin/financial/ratios` | Financial ratios | `routes/admin/financial.routes.ts:16` |
| GET | `/api/admin/financial/dashboard` | Full financial dashboard | `routes/admin/financial.routes.ts:19` |

### Customer Analytics (`/api/admin/customers`)

| Method | Path | Description | File |
|--------|------|-------------|------|
| GET | `/api/admin/customers/segments` | Customer segments | `routes/admin/customer.routes.ts:11` |
| GET | `/api/admin/customers/cohort` | Cohort analysis | `routes/admin/customer.routes.ts:12` |
| GET | `/api/admin/customers/behavior` | Behavior patterns | `routes/admin/customer.routes.ts:13` |
| GET | `/api/admin/customers/lifetime-value` | Lifetime value | `routes/admin/customer.routes.ts:14` |
| GET | `/api/admin/customers/churn` | Churn data | `routes/admin/customer.routes.ts:15` |
| GET | `/api/admin/customers/engagement` | Engagement metrics | `routes/admin/customer.routes.ts:16` |
| GET | `/api/admin/customers/dashboard` | Full customer dashboard | `routes/admin/customer.routes.ts:19` |

### Admin Tickets (`/api/admin/tickets`)

| Method | Path | Description | File |
|--------|------|-------------|------|
| GET | `/api/admin/tickets` | List all tickets | `routes/admin/tickets.routes.ts:22` |
| GET | `/api/admin/tickets/:id` | Get ticket details | `routes/admin/tickets.routes.ts:25` |
| PATCH | `/api/admin/tickets/:id` | Update ticket | `routes/admin/tickets.routes.ts:28` |
| GET | `/api/admin/tickets/:id/comments` | Get comments | `routes/admin/tickets.routes.ts:31` |
| POST | `/api/admin/tickets/:id/comments` | Add comment | `routes/admin/tickets.routes.ts:39` |
| POST | `/api/admin/tickets/:id/assign` | Assign ticket | `routes/admin/tickets.routes.ts:80` |
| PATCH | `/api/admin/tickets/:id/status` | Change status | `routes/admin/tickets.routes.ts:83` |

### Admin Payments (`/api/admin/payments`)

| Method | Path | Description | File |
|--------|------|-------------|------|
| GET | `/api/admin/payments/gateways` | List payment gateways | `routes/admin/payments.routes.ts:13` |
| POST | `/api/admin/payments/gateways` | Create gateway | `routes/admin/payments.routes.ts:47` |
| PUT | `/api/admin/payments/gateways/:id` | Update gateway | `routes/admin/payments.routes.ts:88` |
| PATCH | `/api/admin/payments/gateways/:id/toggle` | Toggle gateway | `routes/admin/payments.routes.ts:118` |
| DELETE | `/api/admin/payments/gateways/:id` | Delete gateway | `routes/admin/payments.routes.ts:140` |
| GET | `/api/admin/payments/transactions` | List transactions | `routes/admin/payments.routes.ts:160` |
| POST | `/api/admin/payments/refund/:txId` | Refund payment | `routes/admin/payments.routes.ts:177` |

### Admin Members (`/api/admin/members`)

| Method | Path | Description | File |
|--------|------|-------------|------|
| GET | `/api/admin/members` | List members | `routes/admin/members.routes.ts:12` |
| GET | `/api/admin/members/stats/overview` | Member stats | `routes/admin/members.routes.ts:69` |
| GET | `/api/admin/members/:id` | Get member details | `routes/admin/members.routes.ts:90` |

### Admin Carts (`/api/admin/carts`)

| Method | Path | Description | File |
|--------|------|-------------|------|
| GET | `/api/admin/carts` | List all carts | `routes/admin/carts.routes.ts:13` |
| GET | `/api/admin/carts/stats/overview` | Cart stats | `routes/admin/carts.routes.ts:109` |
| GET | `/api/admin/carts/payment-issues` | Carts with payment issues | `routes/admin/carts.routes.ts:159` |
| GET | `/api/admin/carts/:id` | Get cart details | `routes/admin/carts.routes.ts:217` |
| DELETE | `/api/admin/carts/:id` | Delete cart | `routes/admin/carts.routes.ts:309` |

### Admin System (`/api/admin/system`)

| Method | Path | Description | File |
|--------|------|-------------|------|
| GET | `/api/admin/system/status` | System status | `routes/admin/system.routes.ts:41` |
| GET | `/api/admin/system/resources` | Resource usage | `routes/admin/system.routes.ts:56` |
| POST | `/api/admin/system/restart/:service` | Restart service | `routes/admin/system.routes.ts:84` |
| GET | `/api/admin/system/backups` | List backups | `routes/admin/system.routes.ts:99` |
| POST | `/api/admin/system/backups` | Create backup | `routes/admin/system.routes.ts:137` |
| POST | `/api/admin/system/backups/:id/restore` | Restore backup | `routes/admin/system.routes.ts:219` |
| DELETE | `/api/admin/system/backups/:id` | Delete backup | `routes/admin/system.routes.ts:283` |
| GET | `/api/admin/system/db/status` | Database status | `routes/admin/system.routes.ts:322` |
| GET | `/api/admin/system/db/tables` | Database tables | `routes/admin/system.routes.ts:346` |
| GET | `/api/admin/system/db/connections` | DB connections | `routes/admin/system.routes.ts:386` |
| GET | `/api/admin/system/redis/status` | Redis status | `routes/admin/system.routes.ts:401` |
| POST | `/api/admin/system/redis/flush` | Flush Redis | `routes/admin/system.routes.ts:428` |
| GET | `/api/admin/system/workers` | Worker processes | `routes/admin/system.routes.ts:453` |
| POST | `/api/admin/system/workers/scale` | Scale workers | `routes/admin/system.routes.ts:466` |
| GET | `/api/admin/system/logs/:service` | Service logs | `routes/admin/system.routes.ts:484` |
| POST | `/api/admin/system/chaos/kill/:service` | Chaos testing | `routes/admin/system.routes.ts:499` |
| POST | `/api/admin/system/redis/failover` | Redis failover | `routes/admin/system.routes.ts:516` |
| GET | `/api/admin/system/audit-log` | Audit log | `routes/admin/system.routes.ts:537` |
| GET | `/api/admin/system/integrations` | Integrations status | `routes/admin/system.routes.ts:545` |

---

## Health & Monitoring (No Auth)

| Method | Path | Description | File |
|--------|------|-------------|------|
| GET | `/health` | Basic health check | `routes/health.routes.ts:20` |
| GET | `/health/detailed` | Detailed health check | `routes/health.routes.ts:27` |
| GET | `/health/ready` | Readiness probe | `routes/health.routes.ts:34` |
| GET | `/health/live` | Liveness probe | `routes/health.routes.ts:41` |
| GET | `/metrics` | Prometheus metrics | `app.ts:161` |

---

**Total: ~190 endpoints across 42 route files**

| Category | Count |
|----------|-------|
| Authentication & Sessions | 23 |
| Cart & Checkout | 21 |
| Payments | 8 |
| Orders | 9 |
| Products & Catalog | 6 |
| Layouts & CMS | 5 |
| User Modules (Address/Wallet/Tickets) | 25 |
| Reviews | 8 |
| Recommendations & Blog | 5 |
| Search & SEO | 3 |
| Admin Dashboard (Sales/Exec/Ops/Finance/Customer) | 38 |
| Admin Operations (Tickets/Payments/Members/Carts/System) | 36 |
| Internal (Docker/Cache/DB/Metrics) | 14 |
| Health & Monitoring | 5 |
