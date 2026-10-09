# Theme System Roadmap — Checklist (3 phases)

> TEMPORARY FILE — delete after all phases complete.

## Phase 1 — Frontend decoupling (Ghaem Plast cleanup)

### P0 — Hardcoded identity → per-shop
- [x] `branding.ts` fallbacks neutral (no Artemify defaults)
- [x] FloatingSupportButton phone per-shop (no `03132285053`)
- [x] Footer address/description per-shop (no Vali-Asr text)
- [x] Footer Google Maps coords per-shop
- [x] SEO description uses `branding.seo` (no hardcoded plastic copy)
- [x] Enamad per-shop (no hardcoded `48285212`)
- [x] OrganizationSchema defaults neutral
- [x] Homepage telephone/instagram hardcoded → per-shop
- [x] 404 page brand neutral (no `© آرتمیفای`)
- [x] Saleor/API URL fallbacks neutral
- [x] Legacy `ghaemplast.com` env examples cleaned

### P1 — Translations → CMS
- [x] footer/about/faq/terms/privacy/support namespaces moved to InformationPages
- [x] Frontend keeps neutral commerce keys only
- [x] EmptyCart category link neutral

### P2 — Auth per-shop
- [x] Login methods configurable per shop (email-only / OTP / both)
- [x] Checkout phone-OTP step per-shop toggle
- [x] Remove build-time auth booleans

### P3 — Currency/locale per-shop
- [x] Currency config per shop (default IRT, extensible)
- [x] Pricing/tax assumptions per shop
- [x] Invoice prefix + Jalali formatting per shop locale
- [x] Remove hardcoded `fa-IR` formatting (locale-driven)
- [x] Delivery/payment copy per shop (no hardcoded Tipax/ZarinPal text)

## Phase 2 — Theme system (single build + per-shop tokens)

### Token layer
- [x] Expand `Tenants.branding` → full token object (palette, fonts, radius, spacing)
- [x] Inject tokens as CSS vars per shop (generalize `--shop-primary`)
- [x] No rebuild needed for rebrand

### Block schema contract (Shopify-style)
- [ ] JSON schema per block (`settings[]`: color/range/select/image/…)
- [ ] Auto-generate Payload editor form from schema
- [x] Single registry source (slug → component), remove triple-string drift
- [x] CI test: every CMS slug has mapper + ComponentMap key
- [x] Register missing `card` + `categoriesBlock`, retire dead `blog-section`

### Variants + section settings
- [ ] `variant` select per block (e.g. hero split/centered)
- [x] Shared section fields (padding, bg, hide-on-mobile, anchor)
- [x] Backfill variants for existing 17 blocks

## Phase 3 — Marketplace (only what earns its keep)

### Plugin marketplace (Artemis)
- [ ] Connect block settings schema to Artemis `configSchema`
- [x] Versioned plugin packaging + per-shop install
- [x] Component picker in Payload (dropdown, no free-text IDs)

### Theme presets
- [x] Preset = JSON (tokens + section order + demo content)
- [x] Preset picker at shop creation
- [x] Ship 2–3 starter presets

### Quality gate
- [x] Lighthouse CI gate (perf ≥60 / a11y ≥90) for storefront
- [x] Screenshot spec for presets

### Explicitly NOT building
- [ ] ~~Liquid support~~
- [ ] ~~Shopify theme ZIP import~~
- [ ] ~~8-level nested blocks~~
- [ ] ~~AI block generator~~
