# PixelStack Web Storefront

The storefront of the PixelStack enterprise stack and Artemify — a Next.js 16 App Router
application that renders a fully server-driven UI: Artemis defines the page
layouts, the custom API enriches them with Saleor-Rust commerce data,
and this client assembles and caches the result.

Next.js 16, React 19, Tailwind CSS, Estedad + Inter typefaces, dark-first
theme. Served behind Varnish + NGINX with ISR-safe cache headers.

## Rendering model

```
Browser -> Traefik -> HAProxy -> Varnish -> NGINX -> web :3001
                                                    |
                                         Custom API :3000
                                         /            \
                              Artemis Core        Saleor-Rust GraphQL
                                         \             /
                                           Artemis :3100
                                               |
                                 COMPONENT_MAP (static imports)
```

Layout blocks come from the CMS engine as `componentId + props`. The registry at
`src/modules/cms/registry/ComponentMap.tsx` resolves them with **static
imports only** (no `next/dynamic` - prevents double-renders on mobile). Dynamic browser
`eval` is deprecated and retired in favor of pre-compiled components and the Artemis WASM sandbox.

## Feature modules

| Module | Scope |
|---|---|
| products | Detail pages, variant selectors, wishlist, reviews, compare |
| cart | Sticky checkout, voucher input, cart context |
| dashboard | Orders, wallet, addresses, settings for signed-in users |
| social | Feed, explore, profiles, thread with rich message bodies |
| cms | Registry-backed server-driven blocks (hero grid, category showcase, ...) |

## Cache chain

Effective cache lives in six layers, tuned in `next.config.ts`:

`L1 NodeCache (60s) -> L2 Redis (600s) -> layout Redis (600s) -> ISR
(s-maxage=300, stale-while-revalidate=3600) -> Varnish (5m) -> browser`

Product pages ISR-with-SWR; static assets get versioned long-cache; images
ride the Next.js optimizer with a 30-day TTL.

## Getting started

```bash
pnpm install
pnpm dev                  # Turbopack dev server on :3001
pnpm build                # production build
pnpm lint                 # ESLint
```

Configuration templates: `.env.production.example`,
`.env.whitelabel.example`. Local env files are untracked; see the templates
for the supported variables.

## Conventions

- Static imports for every CMS block; no dynamic block loading.
- Persian/Farsi strings never enter code comments - English-only comments.
- All external fetches carry timeout + retry + connection guard, matching
  the API-side conventions.

## License

Proprietary - all rights reserved. Access requires PixelStack Labs
membership; see the org-level license agreement.
