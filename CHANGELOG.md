# Changelog

All notable changes to PixelStack Enterprise are documented in this file.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [Unreleased] — 2026-08-18

### Security & Auth
- **Anti-rotation rate limiting** — New Redis-backed `authIpLimiter` (8 attempts/15min per IP) across all credential routes: rotating the email/phone can no longer bypass a lockout (every attempt drains the same IP bucket, shared across cluster workers). Layered with per-email `authRateLimit` account lockout and a new per-IP `googleAuthLimiter` (30/15min) on the Google OAuth redirect + callback (`rate-limiter.middleware.ts`, `app.ts`).
- **Auth hardening** — Layered OTP/email rate limits, no empty user before code verify, tightened cookie expiry.
- **LDAP / Authelia directory** — LLDAP user directory + Authelia LDAP backend + panel access management; ldapjs v3 `exop` signature fix and `createClient` default-export fallback.
- **Verified change-credential endpoints** — `POST /api/me/password/send-code`, `/api/me/password`, `/api/me/email/*`, `/api/me/phone/*` (Redis one-time codes + pending-value, transaction-scoped password change that revokes all other sessions). `POST /api/sessions/revoke-all` keeps the current session. Fixed registration/phone-initiate race (`SQLSTATE23505` idempotent instead of 500).
- **RBAC role management** — `roles` + `user_roles` tables (Drizzle migration 0011), CRUD endpoints, auto-seed on deploy via migrate entrypoint, admin role-management UI wired up, error-handling edge cases fixed.

### Database HA & Infra
- **Database high availability** — Replica circuit breaker, dynamic replicas, primary retry; manual DB failover (`promote` script + emergency runbook + CLI).
- **SelfHeal fixes** — Runs once in the cluster master, tolerates `CREATE TABLE` races, RBAC seed included.
- **Traefik** — Limits raised to 2 CPU/1 GB; k6 load-test scripts added.

### Web — Product & Commerce
- **Saleor discount pricing + quantity limit** — The storefront now shows real Saleor discounts end-to-end: the materialized views carry BOTH the selling price (`discounted_price_amount`, falling back to `price_amount`) and the undiscounted base (`price_amount`); product cards, product page, and cart/checkout render the base as a muted strikethrough with the final selling price emphasized (plus the existing discount badge). Fixes a latent bug where listing prices arrived as strings (blank cards / wrong discount math). Saleor's **"Limit quantity per checkout"** is now enforced server-side on cart add + update (409) AND client-side: the `+` stepper disables at the cap on the product page and in the cart, with a bilingual hint. New view columns `min_price_amount`/`max_price_amount`/`max_quantity_limit_per_customer` + per-variant `price_amount`/`quantity_limit_per_customer` in `variants_json`; `getEnrichedProducts` exposes compare-at + limit to the cart.
- **Saleor publication controls** — All three Saleor channel-listing toggles now actually work in the storefront: **"Published since / Schedule for later"** (products with a future `published_at` are invisible until the date — filtered at the materialized-view level, so they 404 and never appear in listings), **"Available for purchase since / Schedule for later"** (published but not-yet-purchaseable products show a "Coming soon" badge, add-to-cart is disabled client-side AND rejected server-side with 409), and **"Show in listings"** (products with `visible_in_listings=false` disappear from category/collection/search/suggestions/filters/recommendations but remain reachable by direct URL). New view columns `published_at`/`available_for_purchase_at`/`visible_in_listings`; `isAvailableForPurchase` exposed in the product detail + storefront.
- **Saleor "Show gross prices" toggle support** — Product page + cart/checkout now respect Saleor's `displayGrossPrices`: toggle ON → main price is gross (tax included, no tax block); toggle OFF → main price is net with a smaller separate VAT row (rate %, VAT amount, total incl. tax). Single source of truth in `src/config/pricing.ts`; cart API now exposes `displayGrossPrices`; variant prices scale through the base net/gross ratio.
- **Toman display currency** — Storefront now shows prices in **Toman (IRT)** instead of Rial (IRR): prices stay stored/charged in Rial, a single `src/config/currency.ts` drives the conversion (÷10) + localized label, so a future currency change is one edit. Applied to `formatMoney`, cart/checkout, product cards, product detail, search suggestions, wallet, DailyDeals, SEO schema, and NewProducts (no more double "Toman" suffix).
- **Canonical product URLs** — `/product/[id]/[slug]` with Saleor Global ID routing + SEO guard; legacy `[slug]` route removed (no more route-matcher conflict).
- **Product page redesign** — Sticky gallery, purchase bar, enterprise info hierarchy.
- **Server-driven VAT on product page** — Tax block inline beside the price (`justify-between`) from Saleor detail data; removed hardcoded VAT math from cards.
- **Checkout fixes** — Clearer bilingual address inputs, checkout OTP gate fixed, lazy Saleor customer restored, double-checkout hardened, deviceId sent on phone login, checkout phone verified.
- **Saleor currency everywhere** — Sticky footer, cart tab in mobile nav, suggestions, product cards.

### Web — UI/UX & i18n
- **RTL/UX polish across the storefront** — CMS blocks (HeroSection, CategoryShowcase, CategoryGrid, ImageFeaturesSection, FeaturedProducts, HotDeals, DailyDeals, NewProducts) follow the page locale: logical CSS properties (`me/ms/start/end`), `dir` + Embla direction from locale, RTL-flipped carousel nav chevrons and "view all" arrows.
- **Enterprise Marquee rewrite** — GPU-accelerated rAF loop (zero re-renders), seamless looping, pointer drag, pause on hover, IntersectionObserver, `prefers-reduced-motion`, keyboard nudging, seamless RTL/LTR.
- **Mobile bottom nav** — Modernized glass footer with real live cart count, nav prefetch for instant SPA-like transitions, purple cart badge, hidden global scrollbar.
- **Register success state** — Confirmation shown instead of auto-login redirect.
- **Content & rebranding** — About/footer/legal pages rebranded for Ghaem Plastic, support page redesigned (warehouse + sales cards, complaint form), 4 SaaS pages removed, FAQ/compare localized, footer categories + featured Blog/FAQ, WhatsApp dropped in favor of Telegram, footer EN labels no longer wrap.
- **Language switcher** — Fixed to exact 36×36/37×34 px spec.
- **Translation keys** — New `cart.*` and `product.related` keys in `fa`/`en`; warehouse support phone updated to `03132285053`.

### Performance
- **Enterprise image optimizer** — Server-side optimizer for every remote image + qualities allowlist (90/92/95) so product pages no longer show broken images.
- **Lighthouse (mobile)** — 8 design-safe fixes (LCP/CLS/TBT/bundle), LCP priority + defer below-fold JS, LCP-blocking splash removed from non-home pages.
- **Full page cache chain** — Varnish + CDN + browser re-enabled; product detail cached at 6 layers.
- **RTL gradient mirroring** — Hero-title and Blog-card gradients mirrored in fa.

### Other
- **`gitattributes`** — Line endings normalized to LF across the repo.

---

## [Unreleased] — 2026-06-23

### Added
- **Security Audit Report** (`docs/security-audit-report.md`) — Full audit of Custom API auth layer covering 10 vulnerabilities (4 Critical, 2 High, 2 Medium, 2 Low) and 13 passed security tests.
- **Product Listing UI Overhaul** — Redesigned filter sidebar, sort dropdown, product card grid/list views, and skeleton loading states in the web storefront (`platform/apps/web/src/app/(main)/products/`).
- **Product Search & Details Backend Improvements** — Refactored search service and product details service with improved filtering and caching logic.
- **Rate Limiter Enhancements** — Updated rate-limiter middleware with improved throttling behavior.
- **CMS Strapi Updater** — Updated `.strapi-updater.json` configuration.

### Security Findings (Documented)
| Severity | ID | Description | Status |
|----------|----|-------------|--------|
| CRITICAL | C1 | Superuser hardcoded password bypass in `config/index.ts` | Open |
| CRITICAL | C2 | Refresh token cookie missing `Secure` flag | Open |
| CRITICAL | C3 | Registration activates account without email verification | Open |
| CRITICAL | C4 | Race condition on concurrent registration (no mutex) | Open |
| HIGH | H1 | Timing attack enables email enumeration via login | Open |
| HIGH | H2 | Superuser token `userId: "superuser"` causes DB 500 error | Open |
| MEDIUM | M1 | Docker routes missing `authMiddleware` (inaccessible) | Open |
| MEDIUM | M2 | OAuth login method detection leaks account type | Open |
| LOW | L1 | `X-XSS-Protection: 0` (disabled for legacy browsers) | Open |
| LOW | L2 | JWT tokens may leak in DEBUG-level logs | Open |

### Changed
- `platform/apps/api/src/app.ts` — Updated internal routes configuration.
- `platform/apps/api/src/middleware/rate-limiter.middleware.ts` — Improved rate limiting logic.
- `platform/apps/api/src/services/productDetails.service.js` — Refactored product details service.
- `platform/apps/api/src/services/productsSearch.service.js` — Refactored search service.
- `platform/apps/api/src/api/products.controller.js` — Updated product controller with new filtering support.
- `platform/apps/web/src/app/(main)/products/ProductListingClient.tsx` — Redesigned product listing client.
- `platform/apps/web/src/app/(main)/products/components/` — Updated all product UI components (FilterChips, FilterSection, FilterSidebar, ProductCardGrid, ProductCardList, ProductCardListSkeleton, ProductCardSkeleton, ProductGrid, SortDropdown).

---

## [0.9.0] — 2026-06-22

### Added
- Enterprise footer pages with light/dark mode support.
- Server-side rendering for footer pages (performance optimization).
- Missing `resolved` status key in status page.

### Fixed
- Footer page rendering issues.
- Status page missing status key.

### Changed
- Converted footer pages to React Server Components.
- Optimized browserslist configuration.

---

## [0.8.0] — 2026-06-21

### Added
- HeroGrid promo cards redesigned to split layout with improved UX.
- LCP performance analysis report (`docs/`).

### Fixed
- Firefox carousel lag (removed unnecessary React.memo).
- Image preload URL mismatch.
- CSS containment improvements.

### Changed
- Improved image quality settings.
- Optimized loading spinner performance.
- Redesigned HeroGrid component layout.

---

*Changelog maintained by PixelStack Enterprise team.*
