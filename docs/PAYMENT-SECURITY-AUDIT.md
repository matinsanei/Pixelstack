# Payment System — Security & Architecture Audit

## Executive Summary

This document is a comprehensive audit of the PixelStack payment system, covering security vulnerabilities, logic bugs, race conditions, and architectural concerns. Issues are ranked by severity: **CRITICAL**, **HIGH**, **MEDIUM**, **LOW**.

---

## 🔴 CRITICAL Issues

### 1. Guest Email Data Leakage (`payment.routes.ts:270`)

```javascript
const guestMeta = await db.execute(sql`
  SELECT metadata FROM carts WHERE guest_id IS NOT NULL LIMIT 1
`);
```

**Problem:** When a guest user checks out, this query returns the metadata of **any** guest cart that has a `guest_id`, not the current guest. One guest's email/address gets attached to another guest's order.

**Fix:** Filter by the current guest's ID:
```sql
SELECT metadata FROM carts WHERE guest_id = ${guestId} LIMIT 1
```

### 2. No Callback Signature Verification (`payment.routes.ts:196`)

```javascript
router.get('/callback/:gatewaySlug', async (req, res) => {
  // No HMAC/signature check on callbackData
```

**Problem:** Anyone can craft a callback URL with a valid `txId` and `Status=OK` to mark any transaction as successful without actually paying.

**Fix:** Verify ZarinPal's signature or at minimum check that the callback comes from ZarinPal's IP range.

### 3. No Idempotency Check on Callback (`payment.routes.ts:211`)

**Problem:** If ZarinPal sends the same callback twice (network retry), two Saleor orders could be created from one payment.

**Fix:** Check if `saleor_order_id` is already set before processing:
```javascript
if (order.saleor_order_id) {
  // Already processed, skip
  res.redirect(...);
  return;
}
```

---

## 🟠 HIGH Issues

### 4. Shipping Cost Never Added to Order (`payment.routes.ts:135`)

```javascript
const totalAmount = subtotal;
```

**Problem:** Shipping cost is ignored. Orders always show $0 shipping even if express shipping was selected.

**Fix:**
```javascript
const totalAmount = subtotal + shippingCost;
```

### 5. Order Items Insert Without Transaction (`payment.routes.ts:156-168`)

**Problem:** Each `order_items` INSERT is a separate query. If one fails mid-loop, the order exists but with partial items.

**Fix:** Wrap in a database transaction:
```javascript
await db.transaction(async (tx) => {
  await tx.insert(orders).values({...});
  for (const item of orderItems) {
    await tx.insert(orderItems).values({...});
  }
});
```

### 6. No Cart Locking — Race Condition (`payment.routes.ts:104-154`)

**Problem:** Two concurrent requests can both read the same cart, both create orders, and both clear the cart.

**Fix:** Use `SELECT ... FOR UPDATE` or a mutex:
```sql
SELECT * FROM carts WHERE user_id = $1 FOR UPDATE
```

### 7. ZarinPal Amount Could Be Zero (`zarinpal.gateway.ts:133`)

```javascript
const amountInRials = Math.round(input.amount * 10);
// If input.amount is 0 or NaN, amountInRials = 0
```

**Problem:** ZarinPal rejects amount=0, but the gateway returns a misleading error.

**Fix:** Validate amount before calling ZarinPal:
```javascript
if (!amountInRials || amountInRials < 100) {
  throw new Error('Invalid payment amount');
}
```

### 8. Predictable Saleor Password (`saleor-user.service.ts:78`)

```javascript
password: `pxs_${userId.replace(/-/g, '').slice(0, 16)}_!`
```

**Problem:** Anyone who knows the userId can calculate the Saleor password. If Saleor login is enabled, this is an account takeover risk.

**Fix:** Use a random password:
```javascript
import crypto from 'crypto';
password: `pxs_${crypto.randomBytes(16).toString('hex')}_!`
```

### 9. No Fetch Timeout on ZarinPal (`zarinpal.gateway.ts:76`)

**Problem:** If ZarinPal hangs, the Node.js worker blocks indefinitely. No `AbortSignal` or timeout.

**Fix:**
```javascript
const controller = new AbortController();
const timeoutId = setTimeout(() => controller.abort(), 10000);
const response = await fetch(url, { signal: controller.signal });
clearTimeout(timeoutId);
```

---

## 🟡 MEDIUM Issues

### 10. Hardcoded Redirect URLs (`payment.routes.ts:394,415,445`)

```javascript
res.redirect(`https://pixelstack.cloud/en/order-success?txId=${txId}`);
```

**Problem:** Breaks dev/staging. Should use `FRONTEND_URL` env var.

**Fix:**
```javascript
const FRONTEND_URL = process.env.FRONTEND_URL || 'https://pixelstack.cloud';
res.redirect(`${FRONTEND_URL}/en/order-success?txId=${txId}`);
```

### 11. Error Messages Leak Internal Details (`payment.routes.ts:20,39`)

```javascript
res.status(400).json({ error: error.message });
```

**Problem:** DB errors, stack traces, and internal details exposed to clients.

**Fix:** Map errors to safe messages:
```javascript
const safeMessages: Record<string, string> = {
  'Cart is empty': 'Cart is empty',
  'Gateway slug is required': 'Payment method is required',
};
res.status(400).json({ error: safeMessages[error.message] || 'An error occurred' });
```

### 12. PCI DSS Violation — Card PAN Exposed (`zarinpal.gateway.ts:159`)

```javascript
card_pan: result.data.card_pan
```

**Problem:** Full card number stored in raw response. Violates PCI DSS if logs are stored.

**Fix:** Mask immediately:
```javascript
card_pan: result.data.card_pan ? '****' + result.data.card_pan.slice(-4) : null
```

### 13. Guest Cart Email Leakage (`payment.routes.ts:270`)

Already covered in CRITICAL #1, but the email field specifically leaks PII across guests.

### 14. No Retry for Saleor Checkout Complete

**Problem:** If `checkoutComplete` fails (network timeout, Saleor error), the order is `paid` locally but no Saleor Order exists.

**Fix:** Add retry logic with exponential backoff:
```javascript
for (let attempt = 0; attempt < 3; attempt++) {
  try {
    await checkoutComplete(...);
    break;
  } catch (e) {
    if (attempt === 2) logger.error('CheckoutComplete failed after 3 attempts');
    await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
  }
}
```

### 15. COD Checkout Ignores Response (`CheckoutClient.tsx:633`)

```javascript
await fetch('/api/cart/checkout', { ... });
// Response never checked
router.push('/en/order-success');
```

**Problem:** Server errors silently ignored for COD.

### 16. Hardcoded Locale in Redirect (`CheckoutClient.tsx:638`)

```javascript
router.push('/en/order-success');
```

**Problem:** Ignores current locale, always redirects to `/en/`.

**Fix:** Use `useLocale()` or `router.push(`/${locale}/order-success`)`.

### 17. Shipping Address Not Added to Order (`payment.routes.ts:135`)

```javascript
shipping_address_id: NULL
```

**Problem:** The address is stored in `notes` JSON but never linked to a proper `addresses` record.

---

## 🟢 LOW Issues

### 18. PII in Logs (`saleor-user.service.ts:125`)

Email logged in plaintext. Should mask in production.

### 19. No Input Validation on Gateway Slug (`payment.routes.ts:91`)

Should validate against registered gateways before processing.

### 20. Cart Metadata Query Returns Any Guest (`payment.routes.ts:270`)

Already covered in CRITICAL #1.

---

## 📊 Architecture Summary

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Browser    │────▶│  Custom API  │────▶│   ZarinPal   │
│  (Next.js)   │◀────│  (Node.js)   │◀────│   Gateway    │
└──────────────┘     └──────┬───────┘     └──────────────┘
                            │
                     ┌──────▼───────┐     ┌──────────────┐
                     │ pixelstack_db│     │  Saleor DB   │
                     │ (PostgreSQL) │     │ (PostgreSQL)  │
                     └──────────────┘     └──────────────┘
                            │
                     ┌──────▼───────┐
                     │    Redis     │
                     │   (Cache)    │
                     └──────────────┘
```

### Data Flow
1. Browser → Custom API: `POST /api/payments/checkout`
2. Custom API → ZarinPal: Payment request
3. Browser → ZarinPal: User pays
4. ZarinPal → Custom API: `GET /callback/zarinpal`
5. Custom API → ZarinPal: Verify payment
6. Custom API → Saleor: Create checkout + transaction + complete
7. Custom API → Browser: Redirect to success page

### Key Files

| File | Purpose |
|------|---------|
| `payment.routes.ts` | Payment endpoints (checkout, callback, webhooks) |
| `payment.service.ts` | Payment orchestration |
| `zarinpal.gateway.ts` | ZarinPal API adapter |
| `saleor-user.service.ts` | Synthetic user creation |
| `CheckoutClient.tsx` | 4-step checkout UI |
| `order-success/page.tsx` | Payment success page |
| `payment/failed/page.tsx` | Payment failure page |
| `dashboard/orders/[orderId]/page.tsx` | Order detail page |

---

## 🔧 Priority Fix Order

| Priority | Issue | Effort |
|----------|-------|--------|
| 1 | Guest email leakage (#1) | 5 min |
| 2 | No idempotency check (#3) | 15 min |
| 3 | Shipping cost not added (#4) | 5 min |
| 4 | Order items without transaction (#5) | 30 min |
| 5 | Predictable password (#8) | 5 min |
| 6 | Cart race condition (#6) | 1 hour |
| 7 | Callback signature verification (#2) | 2 hours |
| 8 | No retry for checkoutComplete (#14) | 30 min |
| 9 | Hardcoded URLs (#10) | 10 min |
| 10 | Error message leakage (#11) | 20 min |
