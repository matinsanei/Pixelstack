# Saleor Payment App Setup

## Overview

PixelStack uses a custom payment flow with ZarinPal (Iranian payment gateway). To sync orders from the Custom API to Saleor Dashboard, a Payment App with `HANDLE_PAYMENTS` permission is required.

## How It Works

```
1. User pays via ZarinPal (outside Saleor)
2. Custom API receives callback → verifies payment
3. Custom API creates Saleor checkout (checkoutCreate)
4. Custom API sets email + addresses on checkout
5. Custom API injects payment via transactionCreate (using Payment App token)
6. Custom API completes checkout → Saleor Order created
```

## Setup Steps

### 1. Create Payment App in Saleor Dashboard

1. Go to **Saleor Dashboard → Extensions → Installed**
2. Click **"Install Extension"** or **"Create App"**
3. Set **Name**: `PixelStack Payment`
4. Under **Permissions**, check:
   - ✅ Handle payments
   - ✅ Handle checkouts
5. Click **Save**
6. Copy the **Auth Token** (shown once after creation)

### 2. Configure Environment Variable

Add the token to your `.env` file or `docker-compose.yml`:

```yaml
# docker-compose.yml → custom-api → environment
- SALEOR_PAYMENT_APP_TOKEN=your_token_here
```

Or in `.env`:
```
SALEOR_PAYMENT_APP_TOKEN=your_token_here
```

### 3. Verify

Run a test payment. Check the API logs for:
```
[PaymentCallback] Saleor transaction injected: ...
[PaymentCallback] Saleor order #XXX created for order ...
```

Check Saleor Dashboard → **Orders** for the new order.

## Architecture

| Component | Role |
|-----------|------|
| ZarinPal | Payment gateway (handles actual money) |
| Custom API | Orchestrates checkout flow, verifies payment |
| Saleor | Product catalog + Order dashboard |
| Payment App | Permission bridge (allows Custom API to write transactions) |

## Key Mutations Used

| Mutation | Permission | Purpose |
|----------|-----------|---------|
| `checkoutCreate` | Public | Create checkout with items |
| `checkoutEmailUpdate` | Public | Set customer email |
| `checkoutBillingAddressUpdate` | Public | Set billing address |
| `checkoutShippingAddressUpdate` | Public | Set shipping address |
| `transactionCreate` | **HANDLE_PAYMENTS** | Inject verified payment |
| `checkoutComplete` | Public | Convert checkout → order |

## Troubleshooting

| Error | Cause | Fix |
|-------|-------|-----|
| `HANDLE_PAYMENTS` permission denied | Token doesn't have permission | Re-create app with Handle Payments checked |
| `Currency needs to be the same` | IRR vs USD mismatch | Checkout uses channel currency (USD) |
| `Billing address is not set` | Address update failed | Check postal code format (10 digits for IR) |
| `Checkout email must be set` | Email not set before complete | Email is set automatically from cart metadata |
