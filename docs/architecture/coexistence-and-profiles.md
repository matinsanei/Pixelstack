# PixelStack & Artemify Coexistence Architecture

This repository hosts two distinct products that share a single infrastructure core:

## 1. Domain Boundaries (Current Compose Topology)

| Layer | Services | Responsibility |
| :--- | :--- | :--- |
| **Shared Core (`core`)** | `postgres-primary` (`PgBouncer`), `redis-master` (Sentinel), `minio-1..4`/`minio-lb`, `traefik`, `lldap` | Identity directory, object storage, TLS ingress, shared state |
| **PixelStack (`commerce`)** | `saleor-rust`, `saleor-api`, `saleor-db`, `custom-api`, `custom-api-init`, `web-frontend` (Next.js / `platform/apps/storefront` Astro), `admin-frontend` | B2B/B2C catalog, cart, 4-step checkout, wallet, orders |
| **Artemify (`artemify`)** | `hub`, `stoat-api`, `stoat-events`, `realtime`, `artemis-api`, `social-rust` | Social feeds, rooms/chat, `rt.v1` WebSocket gateway, SDUI plugins |

## 2. Target Isolation & Hardening Rules

- **PostgreSQL:** Current deployment routes `postgres-primary` (`pixelstack_db`) via PgBouncer and `saleor-db` directly; target isolation splits logical schemas (`saleor`, `pixelstack_api`, `ar_cms`, `artemify`, `auth`) with bounded `PgBouncer` pools.
- **Redis:** Target keyspace and Pub/Sub ACLs (`px:<tenant>:*` / `&px:*` vs `art:<tenant>:*` / `&art:*`) once named ACL users are rolled out.
- **MinIO:** Target dedicated bucket prefixes and per-product IAM policies (replacing shared root credentials).
- **Edge Routing:** HTTP storefront traffic passes through Varnish/Nginx-Brotli; `wss://rt.<domain>/ws` bypasses Varnish directly to `realtime`.
- **Canonical CLI:** `pixelstack` at repository root is the single supported entrypoint (`ignite.sh` and `pixelstart-cli/` are legacy and scheduled for archival).
