# Frontend Pages — PixelStack Enterprise

## Route Tree

> **Base URL:** `https://pixelstack.cloud`

```
src/app/
├── layout.tsx                                    Root layout (html, body, fonts)
├── not-found.tsx                                 Global 404
├── loading.tsx                                   Global loading skeleton
├── error.tsx                                     Global error boundary
│
└── [locale]/                                     i18n dynamic segment (fa/en)
    ├── layout.tsx                                Locale layout (NextIntlProvider, RTL)
    ├── not-found.tsx                             Locale 404
    ├── error.tsx                                 Locale error boundary
    │
    │──────────────────────────────────────────────
    │  (main)  —  Storefront
    │──────────────────────────────────────────────
    │
    ├── (main)/
    │   ├── layout.tsx                            Header + Footer + CartProvider
    │   ├── page.tsx                              Homepage
    │   │                                        → https://pixelstack.cloud/fa
    │   │                                        → https://pixelstack.cloud/en
    │   │
    │   ├── products/
    │   │   └── page.tsx                          Product listing
    │   │                                        → https://pixelstack.cloud/fa/products
    │   │
    │   ├── product/
    │   │   └── [id]/
    │   │       ├── page.tsx                      Product detail
    │   │       │                               → https://pixelstack.cloud/fa/product/123
    │   │       └── [slug]/
    │   │           └── page.tsx                  Product detail (SEO)
    │   │                                       → https://pixelstack.cloud/fa/product/123/blue-widget
    │   │
    │   ├── categories/
    │   │   ├── layout.tsx                        Filter sidebar layout
    │   │   ├── template.tsx                      Client-side transition wrapper
    │   │   └── page.tsx                          Category listing
    │   │                                        → https://pixelstack.cloud/fa/categories
    │   │
    │   ├── cart/
    │   │   └── page.tsx                          Shopping cart
    │   │                                        → https://pixelstack.cloud/fa/cart
    │   │
    │   ├── compare/
    │   │   └── page.tsx                          Product comparison
    │   │                                        → https://pixelstack.cloud/fa/compare
    │   │
    │   ├── blog/
    │   │   ├── page.tsx                          Blog listing
    │   │   │                                   → https://pixelstack.cloud/fa/blog
    │   │   └── [postSlug]/
    │   │       └── page.tsx                      Blog post detail
    │   │                                       → https://pixelstack.cloud/fa/blog/my-post
    │   │
    │   ├── dashboard/
    │   │   ├── layout.tsx                        Dashboard sidebar layout
    │   │   └── page.tsx                          User dashboard
    │   │                                        → https://pixelstack.cloud/fa/dashboard
    │   │
    │   ├── invoice-preview/
    │   │   └── page.tsx                          Invoice preview
    │   │                                        → https://pixelstack.cloud/fa/invoice-preview
    │   │
    │   ├── about/
    │   │   └── page.tsx                          About us
    │   │                                        → https://pixelstack.cloud/fa/about
    │   ├── support/
    │   │   └── page.tsx                          Support
    │   │                                        → https://pixelstack.cloud/fa/support
    │   ├── help/
    │   │   └── page.tsx                          Help center
    │   │                                        → https://pixelstack.cloud/fa/help
    │   ├── faq/
    │   │   └── page.tsx                          FAQ
    │   │                                        → https://pixelstack.cloud/fa/faq
    │   ├── privacy/
    │   │   └── page.tsx                          Privacy policy
    │   │                                        → https://pixelstack.cloud/fa/privacy
    │   ├── terms/
    │   │   └── page.tsx                          Terms of service
    │   │                                        → https://pixelstack.cloud/fa/terms
    │   ├── cookies/
    │   │   └── page.tsx                          Cookie policy
    │   │                                        → https://pixelstack.cloud/fa/cookies
    │   │
    │   └── [...slug]/
    │       └── page.tsx                          CMS dynamic pages
    │                                           → https://pixelstack.cloud/fa/about-us
    │                                           → https://pixelstack.cloud/fa/shipping-policy
    │                                           → https://pixelstack.cloud/en/about-us
    │
    │──────────────────────────────────────────────
    │  (auth)  —  Auth & Admin
    │──────────────────────────────────────────────
    │
    ├── (auth)/
    │   ├── layout.tsx                            Minimal layout (no header/footer)
    │   │
    │   ├── auth/
    │   │   ├── layout.tsx                        Auth nested layout
    │   │   ├── page.tsx                          Auth root
    │   │   │                                   → https://pixelstack.cloud/fa/auth
    │   │   ├── login/
    │   │   │   └── page.tsx                      Login form
    │   │   │                                   → https://pixelstack.cloud/fa/auth/login
    │   │   ├── register/
    │   │   │   └── page.tsx                      Registration form
    │   │   │                                   → https://pixelstack.cloud/fa/auth/register
    │   │   ├── verify-email/
    │   │   │   └── page.tsx                      Email verification
    │   │   │                                   → https://pixelstack.cloud/fa/auth/verify-email
    │   │   └── callback/
    │   │       └── page.tsx                      OAuth callback
    │   │                                       → https://pixelstack.cloud/fa/auth/callback?token=...
    │   │
    │   ├── complete-profile/
    │   │   └── page.tsx                          Complete user profile
    │   │                                       → https://pixelstack.cloud/fa/complete-profile
    │   ├── account-confirm/
    │   │   └── page.tsx                          Account confirmation
    │   │                                       → https://pixelstack.cloud/fa/account-confirm
    │   │
    │   └── admin/
    │       └── products/
    │           └── page.tsx                      Admin product management
    │                                           → https://pixelstack.cloud/fa/admin/products
    │
    │──────────────────────────────────────────────
    │  Top-level  —  Checkout & Orders
    │──────────────────────────────────────────────
    │
    ├── checkout/
    │   └── payment/
    │       └── page.tsx                          Checkout payment step
    │                                           → https://pixelstack.cloud/fa/checkout/payment
    │
    ├── order-success/
    │   └── page.tsx                              Order confirmation
    │                                           → https://pixelstack.cloud/fa/order-success
    │
    ├── payment/
    │   └── failed/
    │       └── page.tsx                          Payment failure
    │                                           → https://pixelstack.cloud/fa/payment/failed
    │
    └── dashboard/
        └── orders/
            └── [orderId]/
                └── page.tsx                      Order detail
                                             → https://pixelstack.cloud/fa/dashboard/orders/abc-123
```

## Dead Files

```
src/app/categories/
└── layout.tsx          # ⚠️  ORPHANED — no page.tsx, never mounts. Safe to delete.
```

## Summary

| Section | Pages | Routes |
|---------|------:|--------|
| `(main)` Storefront | 19 | Homepage, products, cart, blog, dashboard, CMS pages, info pages |
| `(auth)` Auth & Admin | 7 | Login, register, verify, callback, profile, admin |
| Top-level Checkout/Orders | 4 | Payment, success, failed, order detail |
| **Total** | **31** | |

## Special Files

| Type | Count | Files |
|------|------:|-------|
| `layout.tsx` | 8 | Root, `[locale]`, `(main)`, `(auth)`, `auth`, `categories`, `dashboard`, `categories(root)` |
| `template.tsx` | 1 | `categories` (client transition) |
| `loading.tsx` | 1 | Root |
| `error.tsx` | 2 | Root, `[locale]` |
| `not-found.tsx` | 2 | Root, `[locale]` |

## Route Groups Explained

- **`(main)`** — Public storefront with Header + Footer + CartProvider. Catch-all `[...slug]` handles CMS-driven pages.
- **`(auth)`** — Minimal layout for login/register flows and admin panel. No storefront chrome.
- **Top-level** — `checkout`, `order-success`, `payment`, `dashboard/orders` sit outside route groups for direct access without storefront chrome.
