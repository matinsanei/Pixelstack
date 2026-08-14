# Payment, Tax & Checkout — Architecture and Failure Modes

> Maintained by PixelStack Engineering. Read this before touching any payment,
> tax, or checkout code. All money math must stay consistent across every layer.

---

## 1. Big picture (data flow)

```
Browser (Next.js storefront)
   │  GET /api/cart            (displays net subtotal + tax + shipping + total)
   ▼
Custom API (Node/Express)  ── local cart in Postgres (JSONB items)
   │  POST /api/payments/checkout
   │     • lock cart FOR UPDATE
   │     • enrich lines from Saleor materialized views (price + tax config)
   │     • compute per-line net/tax/gross  →  tax.util.computeLinePricing()
   │     • subtotal = Σ net · qty
   │     • tax      = Σ taxAmount · qty
   │     • total    = subtotal + tax + shipping
   │     • INSERT orders (subtotal, tax_amount, total_amount) + order_items (tax_rate)
   │     • paymentService.initiatePayment → payment_transactions.amount = total_amount
   ▼
Payment gateway (ZarinPal)  ← Amount = round(total_amount)
   │   customer pays  →  callback GET /payments/callback/:gateway
   ▼
Custom API callback
   • verifyTransaction vs payment_transactions.amount  (mismatch > 0.01 → FAILED)
   • on success:
   │    create Saleor checkout (lazy)  → set customer/address/delivery
   │    TRANSACTION_CREATE (amountCharged = order.total_amount)
   │    checkoutComplete  →  Saleor Order  (Saleor computes its OWN final tax)
   ▼
Saleor Order  (final source of truth for the commerce record)
```

Key architectural point: **the payment amount is computed locally** (from Saleor's
tax data via the materialized views) because Saleor does not expose a
standalone "quote" — totals only exist on a checkout object, and this stack
deliberately creates the Saleor checkout **lazily, after payment**, so failed
payments never leave an abandoned Saleor checkout.

---

## 2. All payment-related paths/APIs

**Only ONE of these is the real online (ZarinPal) payment path:** `POST
/api/payments/checkout`. Everything else is either the COD branch, plumbing
around the gateway, or admin-only. Roles below are verified against `app.ts`
mounting (`/cart`, `/payments`, `/orders`).

| Method & path | Purpose | Role |
|---|---|---|
| `GET /api/cart` | Cart totals (subtotal, tax, taxRate, shipping, total) | Storefront (reads cart) |
| `POST /api/cart/items` / `PATCH\|DELETE .../items/:variantId` | Add/update/remove lines | Storefront |
| `POST /api/payments/checkout` | **Online payment (ZarinPal)** — creates local order + initiates gateway payment | **Storefront — the only real online path** |
| `POST /api/cart/checkout` | **Cash on Delivery (COD)** — pushes the cart to Saleor as a checkout; no gateway call | Storefront — only when a customer picks "پرداخت در محل" |
| `POST /api/cart/guest-checkout` | Guest version of the above | Storefront |
| `GET /api/payments/gateways` | List active payment methods shown in the checkout UI | Supporting |
| `GET /api/payments/callback/:gatewaySlug` (+ POST) | ZarinPal redirects the user here after payment; verifies + creates the Saleor order | Supporting (plumbing) |
| `GET /api/payments/redirect/:txId` | User redirect after gateway | Supporting |
| `GET /api/payments/status/:txId` | Transaction status (order-success page) | Supporting |
| `POST /api/payments/webhook/:gatewaySlug` | Server-side webhook → same handler as callback | Supporting |
| `POST /api/payments/init` | Initiate payment for an existing order | Admin only |
| `POST /api/orders` (module) | Admin order CRUD (create/update/cancel) — **not** the storefront payment | Admin only |

**Legacy / dead code (not mounted):** `cart.controller.js` + `cart.service.js`
GraphQL checkout flow is only reachable via `cartUnified.controller.ts`'s
`createSaleorCheckout`. The old `cart.api.service.ts` / `OrderSummary.tsx` /
`CartItem.tsx` on the frontend are unused.

### Payment orchestration: two layers

**Layer 1 — Saleor-side orchestration (token-based).** The Saleor checkout,
order creation and the payment transaction are driven by an **extension
token** (`SALEOR_PAYMENT_APP_TOKEN`). In the payment callback the Custom API
queries/mutates Saleor's GraphQL with that token (`TRANSACTION_CREATE_MUTATION`,
`checkoutComplete`, `checkout…Update`, …). This is the "extension that queries
Saleor" layer — it is independent of the local gateway list.

**Layer 2 — Charging adapters (local registry).** Which adapter actually
*charges* the customer (ZarinPal / COD / Mock) is resolved by
`services/payment/gateway-registry.ts`, which loads **active rows from the
`payment_gateways` table** (`is_active=true`) and instantiates the matching
adapter. ZarinPal's credentials (`ZARINPAL_MERCHANT_ID`, `ZARINPAL_SANDBOX`,
`ZARINPAL_ACCESS_TOKEN`) come from env as a **fallback** when the DB `config`
column is empty — but a row in `payment_gateways` is still **required** for the
adapter to be registered at all.

| Adapter | slug | Charging |
|---|---|---|
| ZarinPal | `zarinpal` | Real online gateway — `request.json` (Amount = `round(total)`), `verify.json`, reverse refund. Used by `POST /api/payments/checkout`. Config: DB `config` → env `ZARINPAL_*` fallback. |
| Cash on Delivery | `cod` | **پرداخت در محل (COD)** — no external API; transaction `pending` until delivery. Used by `POST /api/cart/checkout`; the storefront always shows it as a hardcoded radio. |
| Mock | `mock` | Test only. |

**Current live state (verified on the server):** the `payment_gateways` table
is **empty** and `GET /api/payments/gateways` returns `[]`, while the
`ZARINPAL_*` env vars are set. This means:
- the Saleor-side orchestration (Layer 1, token) is ready, but
- **no online charging adapter is registered** (Layer 2) — `POST
  /api/payments/checkout` with `gatewaySlug=zarinpal` currently fails with
  "Payment gateway not found".

So the `payment_gateways` table is **not** "the payment-method system" — the
orchestration is token-based. It is, however, the registry that must contain a
`zarinpal` row (`is_active=true`) before the online method can be offered to
customers and charged.

---

## 3. Tax math (single source of truth)

All net/gross/tax is computed by `services/tax.util.js` → `computeLinePricing(entered, tax)`:

```
rate            = tax.rate/100            (0 when chargeTaxes=false or no rate)
pricesEnteredWithTax=false →  net = entered;   gross = net × (1+rate)
pricesEnteredWithTax=true  →  gross = entered; net   = gross ÷ (1+rate)
taxAmount       = gross − net
```

- `entered` = the variant listing price (`min_price`), same value Saleor uses.
- `tax` object comes from the materialized views (`tax_rate`,
  `charge_taxes`, `prices_entered_with_tax`, `display_gross_prices`,
  `tax_country`), resolved per product tax-class + channel default country.
- Used by: `productDetails.service.js` (page), `cartUnified.controller.ts`
  (cart totals), `payment.routes.ts` (order + gateway amount).
- **Nothing is hardcoded** — rate/country/flags all come from Saleor's own
  tables. If the channel `default_country` has no matching rate in
  `tax_taxclasscountryrate`, `tax_rate` is NULL → no tax is shown or charged.

---

## 4. Dangerous scenarios & failure modes

### 4.1 Amount mismatch guard (`payment.service.ts` `handleCallback`)
On a successful verify the system compares the gateway-reported amount with
`payment_transactions.amount`:

```ts
if (Math.abs(gatewayAmount - dbAmount) > 0.01) {
  // mark transaction FAILED (money was taken, order is NOT created)
}
```

- For ZarinPal, `verifyResult.amount` is the **stored** amount, so this guard
  is effectively a safety net, not a trigger. For COD it is skipped.
- **The real risk this protects against:** a gateway that reports a paid
  amount different from what we stored → the payment is marked **failed even
  though the customer paid**, and no Saleor order is created. That is the
  "money taken but no order" state that requires manual reconciliation.

### 4.2 ZarinPal integer rounding (silent discrepancy)
ZarinPal transacts in whole Rials. `zarinpal.gateway.ts` sends
`amount = Math.round(order.total_amount)`. Tax produces fractional totals
(e.g. 36 → gross 39.6). The customer is charged `round(39.6) = 40` but the DB
records `39.6`. The ~0.4 difference is **silently absorbed** (not an error),
but the ledger shows slightly less than what was actually paid. When prices
switch to real IRR amounts this rounding should be applied once, at a single
point, so `payment_transactions.amount`, the ZarinPal request/verify, and the
order total all agree on the same integer.

### 4.3 Stale-cache price / TOCTOU (what the user saw ≠ what is charged)
The amount charged is derived from `product_details_view` prices at **payment
time**. Several layers can be stale:

| Layer | Staleness window |
|---|---|
| Materialized view | Refresh only on API startup + Saleor product webhook. A price change in Saleor is not visible until one of those runs. |
| API cart enrichment cache | `saleor:products:{channel}:{variantIds}` L1 180s / L2 300s |
| Cart response cache (frontend CartContext) | Session/client cache, TTL ~5 min |
| Product page cache | ISR 300s + Varnish 5 min |

Consequences:
- **Undercharge:** if the backend enrichment cache is stale (old price) at
  payment time, the customer is charged the old, lower price. No error — just
  revenue loss.
- **Surprise overcharge:** if the frontend shows a cached old price but the
  backend (cache expired) charges the new price, the customer is sent to
  ZarinPal with a higher amount than they saw. The verify still passes (paid
  == stored) — so no failure, but a trust/UX problem.
- **Best practice:** re-validate the order total against a fresh price right
  before initiating payment, and/or surface any delta to the user before
  redirecting to the gateway.

### 4.4 Products with different tax classes/rates
Each line computes its own tax via `computeLinePricing` and the totals sum
per-line amounts, so mixed rates (e.g. 10% and 0%) are handled **without
error**. `taxRate` returned by the cart is the highest rate, for display only —
the money total is the sum of per-line `taxAmount`. There is no aggregate-rate
mistake.

### 4.5 Local total vs Saleor's final order total
The **paid** amount = local `orders.total_amount` (net + local tax + shipping).
The **Saleor order** (created by `checkoutComplete` in the callback) is priced
by Saleor with **its own** tax config. They agree when:
- the same flat rate applies (both read `tax_taxclasscountryrate` for the
  channel country), and
- shipping is treated the same (Saleor may tax shipping / use its own
  delivery-method price, which can differ from the frontend-selected
  `deliveryMethod.price.amount`).

If they diverge, `amountCharged` reported to Saleor = local total while the
Saleor order total is Saleor's → a **reconciliation mismatch** between what
the customer paid and what the Saleor order says. This is the "paid less than
required" class of problem. To make it bulletproof the Saleor checkout would
need to be created **before** payment and its `totalPrice.gross` used as the
gateway amount (deliberately not done — see §1; it would leave abandoned
checkouts).

### 4.6 Payment fails after money is taken
Any failure between the gateway success and order finalization (verify error,
`checkoutComplete` failing on insufficient stock / missing delivery method /
expired checkout) leaves a **paid local order with no Saleor order**. The
callback retries `checkoutComplete` up to 3×, but permanent failures need a
reconciliation job (the 5-minute cron mentioned in CLAUDE.md) and a dead-letter
path.

---

## 5. Saleor checkout lifecycle (as used here)

Saleor has no named state machine for a checkout; it is an **ephemeral,
mutable draft** that becomes an **Order** only via `checkoutComplete`:

```
checkoutCreate (lines, channel)
   → optional: email / shippingAddress / billingAddress
   → checkoutDeliveryMethodUpdate (when shipping is required)
   → transactionCreate (attach a payment transaction, optional)
   → checkoutComplete  ──►  Order (final)
```

- **No stock reservation** at `checkoutCreate` unless the channel configures
  `reserveStockForCheckout`; otherwise stock is validated at `checkoutComplete`
  (error `INSUFFICIENT_STOCK`).
- **Abandoned checkouts** are ephemeral — Saleor expires/cleans them up
  automatically; they are not orders and don't reserve inventory.
- `checkoutComplete` can fail with (among others): `INSUFFICIENT_STOCK`,
  `NO_SHIPPING_METHOD`, `SHIPPING_ADDRESS_REQUIRED`, `CHECKOUT_NOT_FULLY_PAID`,
  `INVALID`, `CHANNEL_INACTIVE`.
- In this stack the checkout is created **lazily inside the payment callback**
  (§1), so a failed/cancelled payment never creates one. The only path that
  creates a checkout eagerly is the COD `POST /api/cart/checkout`, which in the
  current frontend flow redirects to order-success without completing it — a
  possible dangling checkout.

---

## 6. Recommendations

1. **Seed `payment_gateways`** (zarinpal / cod / mock) with the right
   `supported_currencies`, then gateways appear in the storefront.
2. **Fix currency for IRR** — prices are entered in USD values but sent to
   ZarinPal labeled IRR with no conversion. Decide net/gross display and do the
   conversion at one boundary.
3. **Re-verify price freshness** at `POST /api/payments/checkout` (bypass the
   enrichment cache or compare against a fresh view read) and surface any delta.
4. **Make the gateway amount integer-consistent** (store what ZarinPal actually
   transacts) to remove the silent rounding gap.
5. If full Saleor-authoritative pricing is required, create the Saleor
   checkout pre-payment and drive the gateway amount from
   `checkout.totalPrice.gross` — accepting abandoned checkouts in exchange.
