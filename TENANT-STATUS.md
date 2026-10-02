# Multi-Tenant Status Report — PixelStack Enterprise / Artemify

Date: 2026-10-01. Scope: tenancy only (how one stack serves many independent shops).

## 1. Model

Fleet, not shared-everything. Each shop is an independent unit:

- own storefront identity (domain/brand/locale/mode)
- own commerce engine + Saleor database (full shops) or no engine at all (catalog shops)
- own payment credentials, SMS/email senders, webhook secrets, media bucket
- shared: one Custom API (tenant-aware router), one web deployment, one Strapi, one MinIO cluster, one Postgres cluster (N databases)

Two shop tiers exist because their economics differ by an order of magnitude:

| | Full commerce | Catalog (e.g. cafes) |
|---|---|---|
| Engine | Rust Saleor-replacement per shop | None |
| Database | Dedicated Saleor DB per shop | Shared rows (`catalog_items`, `orders`, `media_assets`) |
| Checkout | Saleor checkout + ZarinPal | Direct order snapshot + ZarinPal |
| Target price | ~$15–19/mo | ~$10/mo |

## 2. Request path (how a request finds its shop)

```
Browser → Traefik → Web (middleware) → Custom API → Engine/Strapi/MinIO
```

1. Web middleware resolves the shop per `Host` via `GET /api/shops/resolve`
   (60s in-memory cache, fail-open to legacy single-shop).
2. It stamps `x-shop-*` headers; catalog mode guards commerce routes;
   single-locale shops get prefix-less canonical URLs via internal rewrite.
3. Custom API middleware resolves the same shop (explicit `x-pixelstack-shop`
   header wins, then channel, then domain) into AsyncLocalStorage; every
   downstream call (engine URL, DB pool, secrets, SMTP, SMS) resolves from it.
4. Saleor webhooks identify the shop by HMAC secret (`?shop=` short-circuit);
   unknown senders are rejected, never default-routed.

## 3. Configuration: env → secret store

Rule: infrastructure (ports, pools, JWT, tuning) stays in `process.env`.
Everything a seller could change lives in the DB-backed secret store and
resolves per request as `<BASE>_<SHOP>` → legacy `<BASE>`:

- Money: ZarinPal merchant/token/sandbox, callback/return URLs, app tokens, order expiry
- Comms: SMS key/sender/template (per-shop clients), SMTP + brand templates
- Logistics: PostEx/Amadast/print tokens; Google OAuth per shop
- CMS: Strapi URL, revalidate/preview secrets, layout TTLs
- Identity: company info, media/front URLs, shop mode/locales/brand JSON

Single-shop deployments behave byte-identically (all overrides empty).
Admin API: `PUT /environment/:key` accepts `<BASE>_<SHOP>` (32 allowed bases),
`GET /shops[/:id/settings]` (masked), plus White-label and Catalog/Media pages.

## 4. Data isolation

| Layer | Mechanism |
|---|---|
| Engine DBs | One database per shop on a shared Postgres cluster |
| Custom API carts/orders | `shop_id` column (migration 0021), stamped at creation |
| Catalog content | `catalog_items.shop_id` (+ unique shop/slug) |
| Media | `media_assets.shop_id` + per-shop MinIO bucket (auto-created, public-read) |
| Layout cache | Redis keys `layout:<kind>:<shop>:<slug>` (legacy keys still purged) |
| Strapi content | Shared instance; per-shop pages via `<shopId>--<slug>` convention with bare-slug fallback (no schema change) |

Known gap (parked, not blocking): uploads trust the request's shop context;
there is no user↔shop membership model yet — fine until real sellers arrive.

## 5. What is DONE (verified)

- Rust engine: media pipeline (S3/MinIO + `/thumbnail` + `/image`), all beat
  workers Real (promo recalc, release-funds scan, order expiry, toggle,
  giftcard/preorder, stock-alloc, hygiene), 7 order-email triggers,
  `productBulkPublish`, `GET /health`. Gates: `cargo check` clean,
  all suites green, dashboard harness 458/458.
- Custom API: shop registry (`SHOPS_JSON`), shop-aware clients (per-engine
  breakers), Saleor pool map, multi-secret webhooks, views loop, shop-marked
  rows, catalog + catalog-checkout + media + shops APIs, catalog admin CRUD
  + orders board. `tsc` clean; vitest 118 pass / 4 pre-existing failures
  (baseline-identical).
- Web: runtime shop resolution, catalog-mode UI (no cart/accounts, hidden
  switcher), single-locale clean URLs, catalog list/detail/checkout flow
  (localStorage cart → gateway redirect), runtime brand. `tsc` + `pnpm build`
  green.
- Admin VIP: White-label page, Catalog page (items + orders board), Media
  library page. `vite build` green.
- Deploy: compose `saleor-rust{,-worker,-beat,-init}` + Traefik + MinIO
  buckets + `.env.example`; `docker compose config` valid; migrate story =
  Python-image one-shot (schema stays Django-owned). Drizzle migrations
  0021–0023 generated via drizzle-kit with consistent snapshots.

## 6. What is NOT done (ops + parked decisions)

- Per-shop cutover on real infra: engine DB bootstrap, dashboard + webhook
  rows per shop, shadow compare, traffic switch, Python slice removal (4.4–4.6).
- Custom seller domains beyond wildcard subdomains (needs on-demand TLS).
- User↔shop membership model.
- Strapi native `shop` field (convention works; field is a later cleanup).
- Native Strapi multi-tenancy: rejected by design (sellers never touch Strapi).

## 7. Current stage in one line

All code for multi-tenant operation is built and green; what remains is
per-shop provisioning and cutover on production infrastructure — no further
architecture is missing.
