# PixelStack Enterprise — Commerce & Payment Architecture

> Complete technical reference for the shopping, cart, checkout, and payment gateway systems.

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Architecture Diagram](#architecture-diagram)
3. [Shopping Flow](#shopping-flow)
4. [Cart System (Local)](#cart-system-local)
5. [Checkout Flow](#checkout-flow)
6. [Modular Payment Gateway System](#modular-payment-gateway-system)
7. [Backend API Reference](#backend-api-reference)
8. [Database Schema](#database-schema)
9. [Frontend Components](#frontend-components)
10. [Deployment & Testing](#deployment--testing)

---

## System Overview

PixelStack is an enterprise e-commerce platform built on a **dual-cart architecture**:

| Layer | Technology | Purpose |
|---|---|---|
| **Local Cart** | PostgreSQL + Express | Fast add/update/remove (~30ms) |
| **Saleor** | GraphQL + PostgreSQL | Product catalog, order management, checkout creation |

The local cart stores items in a PostgreSQL `carts` table. Saleor is only called at actual checkout — not on every cart operation. This achieves ~30ms response times for all cart operations vs 2-5s for Saleor GraphQL.

### Key Principles

- **Guest-first**: Every visitor gets a cart (identified by `guestSessionId` cookie)
- **Seamless merge**: When a guest logs in, their cart merges into the user cart
- **Enriched responses**: Every API response includes full product info (name, image, price)
- **Gateway-agnostic payments**: Modular adapter pattern — any payment provider can be plugged in

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                        BROWSER                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────────────┐  │
│  │ Products │  │   Cart   │  │        Checkout           │  │
│  │  Page    │  │   Page   │  │  Address → Phone → Pay    │  │
│  └────┬─────┘  └────┬─────┘  └────────────┬─────────────┘  │
│       │              │                     │                │
└───────┼──────────────┼─────────────────────┼────────────────┘
        │              │                     │
   ┌────▼──────────────▼─────────────────────▼────────┐
   │              NEXT.JS BFF (API Routes)             │
   │  /api/cart/*  /api/payments/*  /api/auth/*        │
   │  Forwards cookies, Set-Cookie, proxies requests   │
   └────┬──────────────┬─────────────────────┬────────┘
        │              │                     │
   ┌────▼──────────────▼─────────────────────▼────────┐
   │              CUSTOM-API (Express)                  │
   │                                                   │
   │  ┌─────────────┐  ┌──────────────┐  ┌──────────┐ │
   │  │ CartUnified │  │   Payment    │  │   Auth   │ │
   │  │ Controller  │  │   Service    │  │ Service  │ │
   │  └──────┬──────┘  └──────┬───────┘  └────┬─────┘ │
   │         │                 │                │       │
   │  ┌──────▼──────┐  ┌──────▼───────┐  ┌────▼─────┐ │
   │  │ cartLocal   │  │   Gateway    │  │  User    │ │
   │  │  Service    │  │   Registry   │  │  Model   │ │
   │  └──────┬──────┘  └──────┬───────┘  └──────────┘ │
   │         │                 │                        │
   │    ┌────▼────┐    ┌──────▼──────────────────┐     │
   │    │ carts   │    │ payment_gateways         │     │
   │    │ table   │    │ payment_transactions     │     │
   │    └─────────┘    │ payment_webhooks          │     │
   │                   └──────────────────────────┘     │
   └──────────────────────┬─────────────────────────────┘
                          │
         ┌────────────────┼────────────────┐
         │                │                │
    ┌────▼────┐     ┌─────▼─────┐    ┌────▼──────┐
    │ Saleor  │     │ PostgreSQL│    │   Redis   │
    │  API    │     │  (pixel)  │    │  Sentinel │
    └─────────┘     └───────────┘    └───────────┘
```

---

## Shopping Flow

### 1. Browse Products

```
User → /products → ProductCardList → /product/:slug
```

- Products are fetched from Saleor via the custom API
- Product data is cached (Varnish + ISR)
- Images served from MinIO via Traefik

### 2. Add to Cart

```
ProductDetailClient → useCart().addToCart() → POST /api/cart/items
```

**Frontend** (`ProductDetailClient.tsx`):
```tsx
await addToCart(selectedVariant.id, qty, channelSlug);
```

**Request**:
```json
POST /api/cart/items
{
  "variantId": "UHJvZHVjdFZhcmlhbnQ6MzI1",
  "quantity": 1,
  "channel": "default-channel"
}
```

**BFF** (`app/api/cart/items/route.ts`): Proxies to backend, forwards cookies.

**Backend** (`cartUnified.controller.ts` → `cartLocal.service.ts`):
1. Finds or creates cart for the user/guest
2. Adds item to PostgreSQL `carts.items` JSON array
3. Enriches items with product info from Saleor DB
4. Returns enriched items array

**Response**:
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "variantId": "UHJvZHVjdFZhcmlhbnQ6MzI1",
        "quantity": 1,
        "product": {
          "id": 127,
          "name": "White Plimsolls",
          "slug": "white-plimsolls",
          "image": "https://media.pixelstack.cloud/...",
          "price": 80,
          "currency": "USD"
        }
      }
    ]
  }
}
```

### 3. Update Quantity

```
ShoppingCartClient → useCart().updateQuantity() → PATCH /api/cart/items/:variantId
```

**Request**:
```
PATCH /api/cart/items/UHJvZHVjdFZhcmlhbnQ6MzI1
{ "quantity": 3 }
```

### 4. Remove Item

```
ShoppingCartClient → useCart().removeFromCart() → DELETE /api/cart/items/:variantId
```

---

## Cart System (Local)

### Storage

Cart data lives in PostgreSQL `carts` table:

| Column | Type | Description |
|---|---|---|
| id | uuid | Cart ID |
| userId | uuid (nullable) | Linked user (null for guests) |
| guestId | varchar (nullable) | Guest session ID |
| items | jsonb | `[{ variantId, quantity, addedAt }]` |
| lastActivity | timestamp | Auto-updated on each access |

### Enrichment

When the frontend requests cart items, the backend enriches them by querying Saleor's PostgreSQL directly:

```sql
SELECT pv.id AS variant_id, p.name, p.slug, p.thumbnail_url, p.min_price
FROM product_productvariant pv
JOIN product_details_view p ON pv.product_id = p.id
WHERE pv.id = ANY(ARRAY[variant_ids])
```

### Guest Session Flow

1. Browser requests `/api/cart` → no `guestSessionId` cookie
2. Backend's `optionalAuth` middleware creates new guest ID → sets `Set-Cookie: guestSessionId=xxx`
3. BFF forwards `Set-Cookie` header to browser via `forwardCookies()` helper
4. Browser stores cookie → subsequent requests include it
5. Guest items stored under `guestId` column

### Guest → User Merge

When a guest logs in:
1. Frontend calls `POST /api/cart/migrate`
2. Backend merges guest cart items into user cart
3. Guest cart row is deleted
4. Guest cookie is cleared

### Files

| File | Purpose |
|---|---|
| `api/src/api/cartUnified.controller.ts` | REST endpoints for cart operations |
| `api/src/api/cartUnified.routes.ts` | Express router definitions |
| `api/src/services/cartLocal.service.ts` | PostgreSQL CRUD + enrichment |
| `api/src/types/cart.types.ts` | TypeScript interfaces |
| `web/src/core/providers/CartContext.tsx` | React context for cart state |
| `web/src/app/(main)/cart/ShoppingCartClient.tsx` | Cart page UI |
| `web/src/app/api/cart/_helpers.ts` | BFF cookie forwarding |

---

## Checkout Flow

### Steps

```
1. Cart Page → Click "Proceed to Checkout"
2. /checkout/payment
   Step 1: Shipping Address (form)
   Step 2: Phone Verification (OTP)
   Step 3: Delivery Method Selection
   Step 4: Payment Method Selection
3. "Pay and Complete Order" → POST /api/cart/checkout
4. Backend creates Saleor checkout via GraphQL
5. Redirect to gateway payment page
6. Gateway callback → POST /payments/callback/:gateway
7. Transaction verified → Order confirmed
```

### Saleor Checkout Creation

At the final step, the custom API creates a Saleor checkout:

```graphql
mutation CheckoutCreate($input: CheckoutCreateInput!) {
  checkoutCreate(input: $input) {
    checkout { id token }
    errors { field message }
  }
}
```

**Optimized**: Only requests `id` and `token` (not nested lines/products). This reduced response time from 4.95s to 0.22s.

---

## Modular Payment Gateway System

### Design Pattern: Strategy + Registry

```
PaymentService (orchestrator)
  └─ GatewayRegistry (loads from DB, caches 5min)
       ├─ MockGatewayAdapter
       ├─ CodGatewayAdapter
       ├─ StripeGatewayAdapter (planned)
       └─ ZarinPalGatewayAdapter (planned)
```

### Adding a New Gateway

1. **Create adapter** in `services/payment/gateways/`:
```typescript
export class MyGateway implements PaymentGatewayAdapter {
  readonly slug = 'my-gateway';

  async createTransaction(input, config) {
    // Call gateway API
    return { transactionId, redirectUrl, status: 'processing' };
  }

  async verifyTransaction(input, config) {
    // Verify payment
    return { status: 'success', gatewayTxId };
  }
}
```

2. **Register** in `gateway-registry.ts`:
```typescript
const ADAPTER_LOADERS = {
  'my-gateway': async () => (await import('./gateways/my.gateway.js')).MyGateway,
};
```

3. **Deploy** — gateway is auto-detected from DB `payment_gateways` table.

4. **Configure** via admin API:
```bash
curl -X POST /api/admin/payments/gateways \
  -d '{"slug":"my-gateway","name":"My Gateway","config":{"apiKey":"..."}}'
```

### Gateway Adapter Interface

```typescript
interface PaymentGatewayAdapter {
  readonly slug: string;
  createTransaction(input, config): Promise<PaymentResult>;
  verifyTransaction(input, config): Promise<VerifyResult>;
  refundTransaction?(input, config): Promise<RefundResult>;
  healthCheck?(config): Promise<boolean>;
}
```

### Payment Flow by Gateway Type

**Redirect-based** (ZarinPal, most Iranian gateways):
```
1. POST /payments/initiate → backend creates tx, calls adapter
2. Adapter returns redirectUrl
3. Frontend: window.location.href = redirectUrl
4. User pays on gateway site
5. Gateway redirects to /payments/redirect/:txId
6. Backend verifies via adapter → updates order status
```

**Embedded** (Stripe):
```
1. POST /payments/initiate → adapter returns clientSecret
2. Frontend: Stripe Elements renders card form
3. stripe.confirmPayment() → Stripe calls webhook
4. POST /payments/webhook/stripe → backend verifies
```

**Cash on Delivery**:
```
1. POST /payments/initiate → adapter returns status=pending
2. No redirect → frontend goes to /payment/success
3. Payment confirmed when order is delivered
```

---

## Backend API Reference

### Cart Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/cart` | Optional | Get current cart |
| POST | `/api/cart/items` | Optional | Add item to cart |
| PATCH | `/api/cart/items/:variantId` | Optional | Update item quantity |
| DELETE | `/api/cart/items/:variantId` | Optional | Remove item |
| POST | `/api/cart/clear` | Optional | Clear cart |
| POST | `/api/cart/checkout` | Required | Create Saleor checkout |
| POST | `/api/cart/guest-checkout` | Optional | Guest checkout |
| POST | `/api/cart/migrate` | Required | Merge guest → user cart |

### Payment Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/payments/gateways` | Optional | List available gateways |
| POST | `/api/payments/initiate` | Required | Start payment |
| GET | `/api/payments/redirect/:txId` | None | User redirect after payment |
| POST | `/api/payments/callback/:slug` | None | Gateway callback |
| POST | `/api/payments/webhook/:slug` | None | Gateway webhook |
| GET | `/api/payments/status/:txId` | Required | Transaction status |

### Admin Payment Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/admin/payments/gateways` | List all gateways |
| POST | `/api/admin/payments/gateways` | Create gateway |
| PUT | `/api/admin/payments/gateways/:id` | Update gateway |
| PATCH | `/api/admin/payments/gateways/:id/toggle` | Enable/disable |
| DELETE | `/api/admin/payments/gateways/:id` | Deactivate |
| GET | `/api/admin/payments/transactions` | List transactions |
| POST | `/api/admin/payments/refund/:txId` | Refund |

---

## Database Schema

### `carts`
```
id: uuid PK
userId: uuid FK (nullable)
guestId: varchar (nullable)
items: jsonb [{variantId, quantity, addedAt}]
lastActivity: timestamp
```

### `payment_gateways`
```
id: uuid PK
slug: varchar(50) UNIQUE
name: varchar(100)
config: jsonb {apiKey, merchantId, ...}
isActive: boolean
supportedCurrencies: jsonb
supports: jsonb {refund, partialRefund, recurring}
sortOrder: integer
```

### `payment_transactions`
```
id: uuid PK
orderId: uuid FK → orders
gatewayId: uuid FK → payment_gateways
gatewayTxId: varchar
amount: decimal(15,2)
currency: varchar(3)
status: enum(pending|processing|success|failed|refunded)
redirectUrl: text
gatewayResponse: jsonb
paidAt: timestamp
```

### `payment_webhooks`
```
id: uuid PK
gatewayId: uuid FK
transactionId: uuid FK
event: varchar(100)
payload: jsonb
```

### `orders`
```
id: uuid PK
userId: uuid FK
orderNumber: varchar(50) UNIQUE
status: enum(pending|confirmed|processing|shipped|delivered|cancelled|refunded)
paymentStatus: enum(unpaid|paid|partially_paid|refunded)
totalAmount: decimal(15,2)
paidAmount: decimal(15,2)
```

---

## Frontend Components

### Cart

| Component | File | Purpose |
|---|---|---|
| `CartProvider` | `core/providers/CartContext.tsx` | React context, all cart API calls |
| `ShoppingCartClient` | `app/(main)/cart/ShoppingCartClient.tsx` | Cart page with +/- and remove buttons |
| `CartItemCard` | (in ShoppingCartClient) | Individual item card with image, price, quantity controls |

### Checkout

| Component | File | Purpose |
|---|---|---|
| `CheckoutClient` | `app/checkout/payment/CheckoutClient.tsx` | 4-step checkout wizard |
| `ShippingAddressForm` | (in CheckoutClient) | Address input form |
| `PhoneVerificationForm` | `app/checkout/payment/PhoneVerificationForm.tsx` | OTP verification |
| `DeliveryMethods` | (in CheckoutClient) | Shipping method selection |
| `PaymentMethods` | (in CheckoutClient) | Payment method selection |
| `OrderSummary` | (in CheckoutClient) | Price breakdown sidebar |

### Payment (Planned)

| Component | Purpose |
|---|---|
| `PaymentMethodCard` | Generic gateway card |
| `RedirectPayment` | For redirect-based gateways |
| `StripePayment` | Stripe Elements (embedded) |
| `CodPayment` | Cash on Delivery confirmation |
| `/payment/success` | Return page after payment |
| `/payment/failed` | Failed payment page |

---

## Deployment & Testing

### Quick Test — Mock Gateway

```bash
# 1. List gateways
curl -sk http://localhost:3000/api/payments/gateways

# 2. Initiate payment (need a valid orderId)
curl -sk -X POST http://localhost:3000/api/payments/initiate \
  -H 'Content-Type: application/json' \
  -d '{"orderId":"<uuid>","gatewayId":"mock"}'

# 3. Simulate callback
curl -sk -X POST http://localhost:3000/api/payments/callback/mock \
  -H 'Content-Type: application/json' \
  -d '{"txId":"<uuid>","status":"success"}'

# 4. Check status
curl -sk http://localhost:3000/api/payments/status/<txId>
```

### Docker Services

| Service | Port | Purpose |
|---|---|---|
| `pixelstack_custom_api` | 3000 | Backend API |
| `pixelstack_web_frontend` | 3001 | Next.js frontend |
| `pixelstack_postgres_primary` | 5432 | PostgreSQL (pixelstack_db) |
| `pixelstack_saleor_db` | — | PostgreSQL (saleor) |
| `pixelstack_redis_master` | 6379 | Redis |
| `pixelstack_haproxy-lb` | — | Load balancer |
| `pixelstack_varnish-cache` | — | HTTP cache |
| `pixelstack_traefik` | 443 | Reverse proxy + SSL |

---

*Generated by MiMoCode — June 16, 2026*
