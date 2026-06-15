# Cart System — Technical Reference

## Architecture Overview

All cart operations go through a single unified API (`/api/cart`). The routing is based on authentication state:

- **Authenticated users** → PostgreSQL local cart (`pixelstack_db.carts`)
- **Guest users** → PostgreSQL local cart (`pixelstack_db.carts`) keyed by a UUID session cookie

Both paths use the same service (`cartLocal.service.ts`) and the same DB table. Saleor GraphQL is only involved at checkout time.

```
Browser
  │
  ├─ POST /api/cart/items (guest)
  │    optionalAuth → generates guestSessionId cookie → cartLocal.service (PG) → <30ms
  │
  ├─ POST /api/cart/items (logged-in)
  │    optionalAuth → JWT verified → cartLocal.service (PG) → <30ms
  │
  └─ POST /api/cart/checkout (logged-in)
       reads local cart → single checkoutCreate mutation (Saleor) → clears local cart
```

---

## Database

### Table: `carts` (pixelstack_db)

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | auto |
| `user_id` | uuid FK nullable | references `users.id`, null for guests |
| `guest_id` | varchar(36) unique nullable | UUID from `guestSessionId` cookie |
| `items` | jsonb | `[{ variantId, quantity, addedAt }]` |
| `last_activity` | timestamp | |
| `created_at` | timestamp | |
| `updated_at` | timestamp | |

Every user/guest has exactly one cart row. Items are stored as a JSONB array (not rows), so add/update/remove are single `UPDATE` statements — typically <5ms.

### Materialized View: `product_details_view` (saleor_db)

Used by `GET /api/cart` to enrich items with product name, image, price. **This view is NOT auto-created** when you spin up a fresh `saleor-db` container — see [Fresh Environment Setup](#fresh-environment-setup) below.

---

## Cookies

| Cookie | Set by | Lifetime | Purpose |
|---|---|---|---|
| `guestSessionId` | `optionalAuth.middleware` on first guest request | 30 days | Identifies guest cart in PG |

No Saleor `checkoutId` cookie is used anymore.

---

## API Reference

Base path: `/api/cart`

All endpoints return:
```json
{ "success": true/false, "data": { ... }, "message": "..." }
```

---

### `GET /api/cart`

Returns the current cart with enriched product info.

**Auth:** optional (Bearer JWT or guestSessionId cookie)

**Response:**
```json
{
  "success": true,
  "data": {
    "isGuest": true,
    "userId": null,
    "items": [
      {
        "variantId": "401",
        "quantity": 5,
        "addedAt": "2026-06-15T16:25:58.615Z",
        "product": {
          "id": 164,
          "name": "Gift card 50",
          "slug": "gift-card-50",
          "image": "https://media.pixelstack.cloud/saleor-media/...",
          "price": 50,
          "currency": "USD"
        }
      }
    ]
  }
}
```

---

### `POST /api/cart/items`

Adds an item. If the `variantId` already exists, increments quantity.

**Auth:** optional

**Body:**
```json
{ "variantId": "401", "quantity": 1, "channel": "default-channel" }
```

**Response:**
```json
{
  "success": true,
  "data": {
    "items": [{ "variantId": "401", "quantity": 1, "addedAt": "..." }],
    "message": "Item added to cart successfully"
  }
}
```

**Latency:** ~20–50ms (PostgreSQL only)

---

### `PATCH /api/cart/items/:variantId`

Updates the quantity of a specific variant. Set `quantity: 0` to remove.

**Auth:** optional

**Body:**
```json
{ "quantity": 5 }
```

Note: `lineId` is no longer required (was needed for the old Saleor-based guest cart).

---

### `DELETE /api/cart/items/:variantId`

Removes a specific variant from the cart.

**Auth:** optional

**Body:** empty or `{}`

---

### `POST /api/cart/checkout`

**Auth:** required (Bearer JWT)

Reads the user's local cart, creates a single Saleor `checkoutCreate` mutation with all lines, clears the local cart, and returns the Saleor checkout object.

**Body:**
```json
{ "channel": "default-channel" }
```

**Response:**
```json
{
  "success": true,
  "data": {
    "checkoutId": "Q2hlY2tvdXQ6...",
    "itemsCount": 2,
    "cart": { "id": "...", "token": "...", "lines": [ ... ] }
  }
}
```

**Latency:** ~2–3s (one Saleor GraphQL mutation — network bound)

---

### `POST /api/cart/guest-checkout`

**Auth:** none (uses `guestSessionId` cookie)

Same as `/checkout` but for guests. Pushes the local guest cart to Saleor, clears it, and deletes the `guestSessionId` cookie.

---

### `POST /api/cart/migrate`

**Auth:** required

Merges the guest cart (identified by `guestSessionId` cookie or `req.body.guestId`) into the authenticated user's cart, then deletes the guest cart row and clears the cookie. Call this after login if the user had a guest cart.

---

## Key Files

| File | Role |
|---|---|
| [src/api/cartUnified.controller.ts](../platform/apps/api/src/api/cartUnified.controller.ts) | HTTP handlers |
| [src/api/cartUnified.routes.ts](../platform/apps/api/src/api/cartUnified.routes.ts) | Express router |
| [src/services/cartLocal.service.ts](../platform/apps/api/src/services/cartLocal.service.ts) | All PG cart operations |
| [src/services/cart-service/cart-item.service.js](../platform/apps/api/src/services/cart-service/cart-item.service.js) | Saleor GraphQL mutations (checkout only) |
| [src/middlewares/optionalAuth.middleware.ts](../platform/apps/api/src/middlewares/optionalAuth.middleware.ts) | JWT + guestSessionId cookie |
| [src/db/schema.ts](../platform/apps/api/src/db/schema.ts) | Drizzle schema for `carts` table |
| [drizzle/0001_spotty_richard_fisk.sql](../platform/apps/api/drizzle/0001_spotty_richard_fisk.sql) | Migration: added `guest_id`, made `user_id` nullable |

---

## Fresh Environment Setup

When you `docker compose up -d` on a clean machine with empty databases:

### pixelstack_db (local PG)

Run Drizzle migrations — this creates all tables including `carts` with `guest_id`:

```bash
cd platform/apps/api
npm run db:migrate
```

### saleor_db (Saleor PG)

The `product_details_view` materialized view **does not exist** in a fresh Saleor DB — Saleor's own migrations don't create it. You need to run the init script manually once after Saleor has run its own migrations:

```bash
docker exec -i pixelstack_saleor_db psql -U saleor -d saleor \
  < platform/apps/api/src/db/init-scripts/saleor-views.sql
```

Then refresh the view whenever Saleor product data changes:

```sql
REFRESH MATERIALIZED VIEW CONCURRENTLY product_details_view;
```

> Until this view exists, `GET /api/cart` will fail with a query error. Add/update/remove still work since they don't query the view.
