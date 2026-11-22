# Payment System Documentation

## Overview

PixelStack uses a custom payment flow with **ZarinPal** (Iranian payment gateway). The payment is handled externally by the Custom API, then synced to Saleor Dashboard via a Payment App with `HANDLE_PAYMENTS` permission.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Browser (Next.js)                        │
│  Checkout → Address → Phone → Delivery → Payment Selection     │
└─────────────────────────────┬───────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     Custom API (Node.js)                         │
│                                                                 │
│  1. POST /api/payments/checkout                                 │
│     → Creates local order in pixelstack_db                      │
│     → Creates Saleor checkout (checkoutCreate)                  │
│     → Sets email + addresses on checkout                        │
│     → Calls ZarinPal API → gets authority URL                   │
│     → Returns redirect URL to browser                           │
│                                                                 │
│  2. Browser → ZarinPal Gateway → User pays                      │
│                                                                 │
│  3. ZarinPal → GET /api/payments/callback/zarinpal               │
│     → Verifies payment (ZarinPal verify API)                    │
│     → Updates local order to "paid"                             │
│     → Creates Saleor customer (user-{id}@pixelstack.cloud)      │
│     → Attaches customer to checkout                             │
│     → Injects payment (transactionCreate)                       │
│     → Completes checkout (checkoutComplete) → Saleor Order      │
│     → Redirects to /order-success                               │
└─────────────────────────────────────────────────────────────────┘
```

---

## Database Changes

### `pixelstack_db` (Custom API)

| Table | Change | Purpose |
|-------|--------|---------|
| `users` | Added `saleor_connected` (boolean, default false) | Track if user has Saleor account |
| `carts` | Added `metadata` (jsonb) | Store email, address, delivery method |
| `carts` | `user_id` made nullable | Support guest carts |
| `orders` | `user_id` made nullable | Support guest orders |
| `payment_gateways` | New table | ZarinPal gateway config |
| `payment_transactions` | New table | Payment transaction tracking |
| `payment_webhooks` | New table | Webhook event logging |

### `saleor` (Saleor DB)

| Table | Change | Purpose |
|-------|--------|---------|
| `app_app` | New app `PixelStack Payment` | Payment App with HANDLE_PAYMENTS |
| `app_app_permissions` | Added permission 426 (HANDLE_PAYMENTS) | Allow transactionCreate |
| `plugins_pluginconfiguration` | Added `mirumee.payments.dummy` | Dummy plugin for checkout |

---

## Environment Variables

```yaml
# docker-compose.yml → custom-api → environment
- SALEOR_PAYMENT_APP_TOKEN=qFAUKcbN01rArGSlw4db8RCrNIqjEr
- PAYMENT_CALLBACK_URL=https://api.pixelstack.cloud
- LOG_LEVEL=debug
```

---

## Saleor Dashboard Setup

### 1. Create Payment App

1. Go to **Saleor Dashboard → Extensions → Installed**
2. Click **"Install Extension"** or **"Create App"**
3. Name: `PixelStack Payment`
4. Permissions: [YES] Handle payments, [YES] Handle checkouts
5. Save → Copy **Auth Token**

### 2. Configure Environment Variable

```yaml
# docker-compose.yml
- SALEOR_PAYMENT_APP_TOKEN=your_token_here
```

### 3. Disable Email Confirmation (for synthetic users)

1. Go to **Saleor Dashboard → Settings → Site Settings**
2. Find **Customer Accounts** section
3. Disable **"Enable account confirmation by email"**

### 4. Verify

Run a test payment. Check API logs:
```
[PaymentCallback] Saleor transaction injected: ...
[PaymentCallback] Saleor order #XXX created for order ...
```

Check **Saleor Dashboard → Orders** for the new order.

---

## Customer/User System

### Synthetic Email Strategy

Each user gets a synthetic email in Saleor based on their Custom API userId:

```
userId: d1be67ab-4060-4c86-a2c5-fb7e50b6ca9b
→ email: user-d1be67ab4060@pixelstack.cloud
```

**Why?**
- No need to ask for email again (user already logged in)
- Works for all login methods (email, phone, Google)
- Each user gets a unique Saleor customer
- Real email/phone stays in Custom API only

### User Creation Flow

```
1. User logs in (any method)
2. Payment callback → ensureSaleorCustomer(userId)
3. Check users.saleor_connected flag
   → If false: accountRegister (public mutation) + flag = true
   → If true: skip creation
4. Attach customer to Saleor checkout
5. Complete checkout → Order created
```

### Login Methods

| Method | Status | User Data |
|--------|--------|-----------|
| Email + Password | Active | userId, email, firstName, lastName |
| Phone + Password | Active | userId, phone, firstName, lastName |
| Phone OTP | Disabled | — |
| Google OAuth | Active (dev) | userId, email, firstName |
| Guest | Active | email from checkout form |

---

## Payment Flow (Step by Step)

### Step 1: Checkout Creation

```
POST /api/payments/checkout
Body: { gatewaySlug: "zarinpal", currency: "IRR", shippingAddress: {...} }

→ Creates order in orders table
→ Creates order_items
→ Creates Saleor checkout with items (checkoutCreate)
→ Sets email on checkout (checkoutEmailUpdate)
→ Sets billing + shipping addresses
→ Calls ZarinPal API with amount in IRR
→ Returns redirect URL to browser
```

### Step 2: User Pays on ZarinPal

```
Browser → ZarinPal gateway → User enters card info → Pays
→ ZarinPal redirects back to callback URL
```

### Step 3: Payment Verification

```
GET /api/payments/callback/zarinpal?txId=xxx&Authority=yyy&Status=OK

→ Verifies payment with ZarinPal API
→ Updates local order to "paid"
→ Creates Saleor customer (synthetic email)
→ Attaches customer to checkout
→ Injects payment via transactionCreate (amount from Saleor checkout total)
→ Completes checkout (checkoutComplete) → Saleor Order created
→ Redirects to /order-success
```

---

## GraphQL Mutations Used

| Mutation | Permission | Purpose |
|----------|-----------|---------|
| `checkoutCreate` | Public | Create checkout with items |
| `checkoutEmailUpdate` | Public | Set customer email |
| `checkoutBillingAddressUpdate` | Public | Set billing address |
| `checkoutShippingAddressUpdate` | Public | Set shipping address |
| `accountRegister` | Public | Create Saleor customer |
| `checkoutCustomerAttach` | Public | Attach customer to checkout |
| `transactionCreate` | **HANDLE_PAYMENTS** | Inject verified payment |
| `checkoutComplete` | Public | Convert checkout → Order |

---

## Dashboard Pages

### Customer Dashboard

| Page | Route | Features |
|------|-------|----------|
| Order List | `/en/dashboard/orders` | List all orders with status, date, total |
| Order Detail | `/en/dashboard/orders/[orderId]` | Items, address, timeline, payment info |
| Order Success | `/en/order-success` | Payment confirmation with details |
| Payment Failed | `/en/payment/failed` | Error info with retry option |

### Admin Dashboard (Saleor)

| Page | Route | Features |
|------|-------|----------|
| Orders | `Saleor Dashboard → Orders` | Full order management |
| Order Detail | Click order → Full details | Fulfill, ship, track, refund |
| Extensions | `Saleor Dashboard → Extensions` | Payment App management |

---

## File Structure

```
platform/apps/api/src/
├── api/
│   └── payment.routes.ts          # Payment endpoints (checkout, callback, gateways)
├── services/
│   ├── payment/
│   │   ├── payment.service.ts     # Payment orchestration
│   │   ├── payment.utils.ts       # Utility functions
│   │   ├── gateway-registry.ts    # Gateway loading & caching
│   │   └── gateways/
│   │       ├── zarinpal.gateway.ts # ZarinPal adapter
│   │       ├── mock.gateway.ts     # Mock for testing
│   │       └── cod.gateway.ts      # Cash on delivery
│   ├── saleor-user.service.ts     # Synthetic user creation
│   ├── cartLocal.service.ts       # Local cart management
│   └── cart-service/
│       ├── queries.js             # GraphQL mutations
│       ├── checkout-complete.service.js
│       └── cart-item.service.js

platform/apps/web/src/
├── app/[locale]/
│   ├── checkout/payment/
│   │   ├── page.tsx               # Checkout page wrapper
│   │   └── CheckoutClient.tsx     # 4-step checkout flow
│   ├── order-success/page.tsx     # Payment success page
│   ├── payment/failed/page.tsx    # Payment failed page
│   └── dashboard/orders/
│       ├── page.tsx               # Order list (redirect)
│       ├── [orderId]/page.tsx     # Order detail page
│       └── components/
│           └── UserOrders.tsx     # Order list component
├── core/providers/
│   └── CartContext.tsx            # Cart state management
├── app/api/
│   ├── cart/                      # Cart API routes
│   └── payments/
│       ├── checkout/route.ts      # Payment checkout proxy
│       └── gateways/route.ts      # Gateway list proxy
└── shared/types/
    ├── cart.ts                    # Cart type definitions
    └── index.ts                   # Shared types (Order, CartData)
```

---

## Troubleshooting

| Error | Cause | Fix |
|-------|-------|-----|
| `HANDLE_PAYMENTS` permission denied | Token doesn't have permission | Re-create app with Handle Payments checked |
| `Currency needs to be the same` | IRR vs USD mismatch | Checkout uses channel currency (USD) |
| `Billing address is not set` | Address update failed | Check postal code format (10 digits for IR) |
| `Checkout email must be set` | Email not set before complete | Email is set automatically from cart metadata |
| `Cart is empty` at checkout | Missing Authorization header | Ensure fetch sends Bearer token |
| `This phone number is already registered` | Phone unique constraint | Use different phone number |
| `accountRegister redirectUrl required` | Missing redirectUrl | Pass `redirectUrl: "https://pixelstack.cloud"` |
| `MANAGE_USERS` permission denied | Using payment app token for user creation | Use public `accountRegister` mutation |
| Order shows $0.00 | Enrichment failed | Check Saleor DB connection (`product_details_view`) |
| Order shows wrong customer | Synthetic email not created | Check `ensureSaleorCustomer` logs |

---

## Key Decisions

1. **Synthetic emails** instead of real emails — privacy + works for all login methods
2. **`transactionCreate`** instead of `transactionInitialize` — bypasses Payment App webhook requirement
3. **Local order system** as source of truth — Saleor is for dashboard visibility only
4. **`optionalAuthMiddleware`** for checkout — supports both logged-in and guest users
5. **Price stored in cart items** — fallback when Saleor DB enrichment fails
6. **Backend-computed totals** — no price calculation on frontend (security)

---

## Security

**[Full Security Audit](../security/payment-security-audit.md)** — Comprehensive vulnerability analysis with priority fix recommendations.
