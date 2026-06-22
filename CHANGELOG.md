# Changelog

All notable changes to PixelStack Enterprise are documented in this file.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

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
