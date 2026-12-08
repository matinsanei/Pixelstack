# Payment & Checkout — Failure Runbook

> Every scenario that can go wrong, what happens, and how the system handles it.
> Maintained alongside `PAYMENT-TAX-AND-CHECKOUT.md` (architecture) and
> `PAYMENT-TAX-AND-CHECKOUT.md` (data flow). **Philosophy: we don't prevent
> every failure — we make every failure recoverable and never let money get
> lost silently.**

---

## 1. The money-safety invariants

These hold no matter what goes wrong:

1. **Saleor is the single source of truth for money.** The amount charged at the
   gateway is `checkout.totalPrice.gross` from a Saleor checkout created *at the
   payment click* (snapshot) — never a locally recomputed total.
2. **No local money math at the payment boundary.** Tax/net/gross are computed by
   Saleor; locally we only read and pass through.
3. **A payment is finalized exactly once.** Idempotency guards (`clientReferenceId`,
   transaction `FOR UPDATE` + status claim, `saleor_order_id` claim) prevent
   double-processing.
4. **If money was taken but the order can't be finalized, the money comes back.**
   `PAID_BUT_SALEOR_FAILED` → wallet credit (no rollback, history preserved).
5. **The ledger matches what the gateway actually transacts.** Amounts are integer
   Rials everywhere (`Math.round`), so there is no fractional drift.
6. **Nothing is hardcoded** — currency comes from the Saleor channel, propagated
   through the materialized views → API → frontend.

---

## 2. The payment lifecycle (current, Saleor-First)

```
User clicks "Pay"  →  POST /api/payments/checkout
  • lock local cart FOR UPDATE
  • checkoutCreate(lines)  →  Saleor reserves stock (when enabled) + computes total
  • set email / customer / address / delivery method
  • read checkout.totalPrice.gross  →  order.total_amount = integer Rials
  • insert local order (+ saleor_checkout_id) + order_items
  • initiatePayment  →  payment_transactions.amount = integer → ZarinPal request.json
  → redirect user to ZarinPal

ZarinPal payment → callback GET /payments/callback/:gateway
  • paymentService.handleCallback: lock tx FOR UPDATE, verify with ZarinPal,
    amount-mismatch guard, mark order paid
  • checkoutComplete the SAME Saleor checkout (no re-create)
  • on success: set saleor_order_id, clear saleor_checkout_id,
    remove paid lines from local cart
  • on failure: PAID_BUT_SALEOR_FAILED + wallet credit (see §3.3)
```

---

## 3. Failure modes and mitigations

### 3.1 Split-brain — two systems computing money differently
**What:** Node.js recomputed tax + totals locally; if Saleor's tax rules changed,
ZarinPal invoices drifted from Saleor's accounting.

**Fix (Saleor-First):** `POST /api/payments/checkout` no longer computes totals.
It creates the Saleor checkout, reads `checkout.totalPrice.gross`, and uses that
exact value. Tax/net/gross display is still computed for the UI via
`services/tax.util.js`, but the **money that moves is Saleor's**.
`payment.routes.ts` → checkout handler.

### 3.2 Over-selling — stock runs out between add-to-cart and payment
**What:** User pays, then `checkoutComplete` fails with `INSUFFICIENT_STOCK`
(someone bought the last unit in the meantime). Money taken, no order.

**Fixes:**
1. **Stock reservation (digikala-style soft lock):** enable
   `reserve_stock_duration_anonymous_user` + `reserve_stock_duration_authenticated_user`
   in Saleor Dashboard → **Configuration → Site settings → Stock** (seconds, e.g.
   `900`). Saleor then reserves stock atomically at `checkoutCreate` and releases it
   automatically via its Celery task after the duration.
2. **Surface the error before the gateway:** if `checkoutCreate` returns
   `INSUFFICIENT_STOCK`, we return a clean `409` ("One or more items are out of
   stock") and the user is **never redirected to ZarinPal** — no money is taken.
   `payment.routes.ts` → wrapped `createCheckoutWithLines`.

### 3.3 Money taken but Saleor order failed (PAID_BUT_SALEOR_FAILED)
**What:** ZarinPal confirms payment, but `checkoutComplete` (after 3 retries) still
fails — network, bug, or stock race.

**Fix (never rollback):**
- `payment_transactions.status = 'paid_but_saleor_failed'`, `orders.payment_status`
  same — history preserved.
- **Authenticated user:** `walletService.credit(userId, { amount, category:'refund',
  referenceId: orderId })` — the money is auto-returned to the wallet.
- **Guest:** logged + flagged for manual admin refund (no wallet).
- Redirect to `/payment/failed?reason=paid_but_saleor_failed` with a clear bilingual
  message.
`payment.routes.ts` → callback fallback block.

### 3.4 Duplicate callback (gateway retries / user refresh)
**What:** ZarinPal (or the user) hits the callback twice; the order must not be
completed twice.

**Fixes (layered idempotency):**
- `handleCallback` locks the transaction `FOR UPDATE` and checks
  `status IN ('success','failed')` → returns early.
- The order is claimed via `saleor_order_id = 'pending'` before checkoutComplete;
  a second claim is rejected.
- ZarinPal verify `code=101` (already verified) is treated as success.
`payment.service.ts` → `handleCallback`; `payment.routes.ts` → callback.

### 3.5 Multi-tabber — user edits the cart while a payment is in flight
**What:** Tab A opens ZarinPal for a 2M checkout; Tab B adds items (cart becomes
3M). The user pays 2M.

**Why it's safe:** the Saleor checkout is a **snapshot** created at the payment
click — Tab B's local-cart change doesn't touch it, so the paid total is stable
and `checkoutComplete` succeeds at 2M.

**Extra hardening added:** after a successful `checkoutComplete`, the **paid lines
are removed from the local cart** (so they can't be re-ordered); items added in
another tab during payment are kept for the next purchase.
`cartLocal.service.ts` → `removeCartVariantIds`; `payment.routes.ts` → callback.

### 3.6 Rounding drift — fractional totals vs integer Rials
**What:** Saleor works in Decimals; ZarinPal transacts whole Rials. A fractional
total could cause the gateway to charge `round(total)` while the ledger/verify
used the raw value → drift.

**Why it's safe:** the channel is **IRR** (ISO 4217 → 0 decimals), so Saleor
produces integer totals already. As a hard guarantee, the **gateway amount and
Saleor's `amountCharged` both use `Math.round(order.total_amount)`**, so the
ledger, gateway request/verify and Saleor record can never diverge by a fraction.
`payment.service.ts` → `initiatePayment`; `payment.routes.ts` → callback.

### 3.7 Amount mismatch guard
**What:** a gateway reports a paid amount different from what we stored.

**Fix:** `handleCallback` compares the gateway amount with
`payment_transactions.amount`; a delta > 0.01 marks the transaction **failed**
(money taken but order not created → reconciled manually / covered by the
wallet fallback). `payment.service.ts`.

### 3.8 Payment initiation failure
**What:** `request.json` to ZarinPal fails after the order row was inserted.

**Fix:** the local order (history + items + order) is rolled back **and the Saleor
checkout is deleted** so no orphan checkout lingers. `payment.routes.ts` →
`.catch` on `initiatePayment`.

### 3.9 Stale price at payment time (TOCTOU)
**What:** the price shown in the cart differs from what's charged.

**Why it's safe now:** the charged amount comes from a **fresh Saleor checkout**
created at the payment click — not from a cached enrichment. The cart display is
an estimate; the authoritative amount (and what ZarinPal shows) is Saleor's.

### 3.10 Currency mismatches (USD vs IRR)
**What:** prices were hardcoded USD in ~18 frontend formatters and defaulted to
USD in the API.

**Fix:** currency now flows **only from the Saleor channel** (view → API →
frontend `formatMoney`). No component hardcodes USD/IRR; when absent, a price
renders as a plain locale-aware number. `lib/format-money.ts` + all formatters.
Also: `payment_transactions.currency` default dropped, gateway
`supported_currencies` default `[]` (all allowed).

### 3.11 Tax split-brain across surfaces
**What:** product page, cart, checkout and the gateway computed tax independently.

**Fix:** a single `services/tax.util.js` (`computeLinePricing`) drives net/gross/tax
for product details, cart totals and the payment boundary — all from Saleor's own
tax config (rate per country, `prices_entered_with_tax`, `charge_taxes`).

### 3.12 Category / subcategory not detected
**What:** products in subcategories were invisible under their parent; parent
filters returned nothing.

**Fix:** views expose `category_path` (root→leaf via treebeard `lft/rght`); search
filters are subtree-aware; the filter sidebar renders a collapsible tree with
aggregated counts. `view-ddl.ts`, `productsSearch.service.js`, `CategoryTree.tsx`.

### 3.13 OTP reversed in RTL + Persian digits rejected
**What:** the 6 OTP boxes rendered right-to-left in `fa` (scrambling the code), and
the `\d` regex rejected Persian digits.

**Fix:** OTP boxes are forced `dir="ltr"` (stable left→right in every locale);
Persian/Arabic digits are normalized to ASCII for both phone and code, on the
frontend (`lib/digits.ts`) and backend (`user.controller.js` `toEnDigits`).
`PhoneVerificationForm.tsx`.

### 3.14 Phone already registered (unique violation)
**What:** verifying a phone that belongs to another account raised a raw
Drizzle `23505` → ugly 500.

**Fix:** the check now inspects `dbError.cause.code === '23505'` (Drizzle wraps the
pg error there) and returns a clean `409` with a clear message.
`user.controller.js` → `handleVerifyPhoneOtp`.

### 3.15 Gateway not configured
**What:** `payment_gateways` is empty → `GET /api/payments/gateways` returns `[]`
and `initiatePayment` fails with "Payment gateway not found".

**Note:** the Saleor-side orchestration is token-based
(`SALEOR_PAYMENT_APP_TOKEN` extension); the local `payment_gateways` table is the
registry that must contain an active `zarinpal` row for online charging. Seeding is
a deploy step, not code.

### 3.16 Abandoned payment
**What:** user goes to ZarinPal and never returns.

**Handled by Saleor:** the checkout's stock reservation expires after the configured
duration and stock is released automatically. No code needed.

### 3.17 Stuck orders (paid but never completed in Saleor)
**What:** any order that ended in an inconsistent state (paid, no Saleor order).

**Fix:** a reconciliation cron (`reconciliation.service.ts`) finds
`payment_status='paid'` orders without a Saleor order, retries `checkoutComplete`
(or the transaction injection), and moves permanently-failing rows to a dead-letter
table for admin review. Dashboard: `GET /api/reconciliation`.

---

## 4. Key code map

| Concern | File |
|---|---|
| Saleor-First checkout + callback + fallback | `src/api/payment.routes.ts` |
| Payment lifecycle (verify, amount guard, initiate, refund) | `src/services/payment/payment.service.ts` |
| Gateways (registry, ZarinPal/COD/mock) | `src/services/payment/gateway-registry.ts`, `gateways/` |
| Reconciliation cron | `src/services/payment/reconciliation.service.ts` |
| Shared tax math | `src/services/tax.util.js` |
| Views (tax + category_path) | `src/db/view-ddl.ts` |
| Cart totals (tax) + clear paid lines | `src/api/cartUnified.controller.ts`, `src/services/cartLocal.service.ts` |
| OTP RTL + digits | `apps/web/.../PhoneVerificationForm.tsx`, `src/lib/digits.ts` |
| Currency formatter | `apps/web/src/lib/format-money.ts` |

---

## 5. Ops checklist (before production)

1. **Saleor Dashboard → Site settings → Stock:** set both reservation durations
   (e.g. `900` s) for the soft-lock; confirm the channel is **IRR**.
2. **Seed `payment_gateways`** with an active `zarinpal` row.
3. **Env:** `SALEOR_ADMIN_AUTH_TOKEN`, `SALEOR_PAYMENT_APP_TOKEN`,
   `ZARINPAL_MERCHANT_ID`, `ZARINPAL_SANDBOX`, `SALEOR_WEBHOOK_SECRET`.
   For local testing: `OTP_DEBUG_MODE=true` logs OTP codes.
4. **Verify end-to-end** with a real product in the IRR channel:
   cart shows `IRR` amounts → pay in ZarinPal sandbox → callback creates the
   Saleor order → paid lines removed from the cart.
5. **Test the fallbacks:** (a) drain stock → clean 409 before the gateway;
   (b) force `checkoutComplete` to fail → `paid_but_saleor_failed` + wallet credit.
