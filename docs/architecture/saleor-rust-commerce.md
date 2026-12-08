# Saleor-Rust Commerce Architecture and Handshake

> Service: `saleor-rust`  
> Ecosystem: PixelStack Enterprise / Artemify Platform  
> Status: Production-Ready (High-Performance Rust Rewrite)

---

## 1. Architectural Evolution

Standard Saleor runs on Python 3 and Django, accompanied by Celery workers and Beat schedulers. In single-server and high-density multi-tenant environments, standard Saleor incurs significant operational overhead:
- High baseline memory consumption (typically 1.5 GB to 3.0 GB RAM for Python runtime + Celery workers).
- High cold-start latencies and serialization overhead under burst traffic.

To resolve these constraints, the core commerce engine was rewritten in Rust (`saleor-rust`):
- **Memory Footprint:** Operates within a ~150 MB - 300 MB footprint (over 85% memory reduction).
- **Extreme Throughput:** Native compiled concurrency via Tokio asynchronous runtime.
- **GraphQL Compatibility:** Full compatibility with existing BFF GraphQL queries and mutations (`checkoutCreate`, `transactionCreate`, `checkoutComplete`).

---

## 2. Dynamic Token Rotation & Ephemeral Handshake

### 2.1 The Problem
Previously, connecting the BFF (`custom-api`) to Saleor required manually generating a Saleor App token in the Django admin dashboard and hardcoding it into `SALEOR_PAYMENT_APP_TOKEN` in `.env`. If database seeds rotated or the container rebuilt, the token invalidated, breaking checkout and payment callbacks.

### 2.2 The Zero-Config Handshake Solution
Implemented in commits `98e08ebf`, `d515d22e`, and `73e8036a` via `scripts/generate-saleor-token.mjs`:

```
┌──────────────────┐               ┌──────────────────┐               ┌──────────────────┐
│    Custom API    │               │  Handshake Script│               │   Saleor-Rust    │
│      (BFF)       │               │ (Token Rotator)  │               │   (Commerce)     │
└────────┬─────────┘               └────────┬─────────┘               └────────┬─────────┘
         │                                  │                                  │
         │  1. Container boots              │                                  │
         │─────────────────────────────────>│                                  │
         │                                  │  2. Probes database & discovers  │
         │                                  │     active commerce credentials  │
         │                                  │─────────────────────────────────>│
         │                                  │                                  │
         │                                  │  3. Issues or rotates App token  │
         │                                  │     with HANDLE_PAYMENTS         │
         │                                  │<─────────────────────────────────│
         │                                  │                                  │
         │  4. Injects ephemeral token      │                                  │
         │     into memory / volume         │                                  │
         │<─────────────────────────────────│                                  │
         │                                  │                                  │
         │  5. Direct GraphQL mutations execute transparently                  │
         │────────────────────────────────────────────────────────────────────>│
```

Key Handshake Mechanisms:
1. **Automated Discovery:** The handshake script analyzes database state, identifies service roles, and issues a dedicated App token with `HANDLE_PAYMENTS` and `HANDLE_CHECKOUTS` permissions.
2. **Ephemeral Injection:** The token is made available to `custom-api` without requiring static `.env` file modification.
3. **Secret Rotation:** When credentials rotate, the handshake script renegotiates the token transparently, eliminating manual DevOps intervention.

---

## 3. Data Ingestion via Materialized Views

Catalog read operations bypass GraphQL runtime queries and read directly from PostgreSQL materialized views:
- `product_details_view`: Contains denormalized product variants, attributes, media arrays, base prices, discounted prices, and publication dates.
- `products_search_view`: Backed by a PostgreSQL GIN index (`search_vector`) providing instant search autocomplete and faceted filtering.
- **Cache Invalidation:** Webhooks from Saleor-Rust (`POST /api/webhooks/saleor/product`) trigger non-blocking concurrent refreshes of the materialized views (`REFRESH MATERIALIZED VIEW CONCURRENTLY`).

---

## 4. Checkout and Payment Pipeline

```
Cart (Local DB) ──> Create Saleor Checkout ──> Payment Verification (ZarinPal)
                                                       │
                                                       ▼
Saleor Order Generated <── checkoutComplete <── transactionCreate
```

1. **Cart Snapshot:** Cart items are snapshotted in local PostgreSQL with `FOR UPDATE` transaction locking.
2. **Checkout Creation:** `custom-api` invokes `checkoutCreate` against `saleor-rust`.
3. **Payment Capture:** Payment is verified via gateway API.
4. **Transaction Injection:** `transactionCreate` records the payment against the Saleor checkout using the dynamic App token.
5. **Order Finalization:** `checkoutComplete` creates the final order record, and the local order is linked to `saleor_order_id`.
