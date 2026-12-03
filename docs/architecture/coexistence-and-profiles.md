# PixelStack & Artemify Coexistence Architecture

This repository hosts two distinct products that share a single hardened infrastructure core:

## 1. Domain Boundaries

| Layer | Services | Responsibility |
| :--- | :--- | :--- |
| **Shared Core (`core`)** | PostgreSQL (`PgBouncer`), Redis Sentinel, MinIO, Traefik, Single SSO (`Authelia` + `LLDAP`), `ar-cms` (`platform/apps/cms`) | Identity, multi-tenant storage, schema CMS, TLS ingress |
| **PixelStack (`commerce`)** | `saleor-rust`, `platform/apps/api`, `platform/apps/storefront` (Astro), `platform/apps/admin-vip` | B2B/B2C catalog, cart, 4-step checkout, wallet, orders |
| **Artemify (`artemify`)** | `hub`, `stoat`, `rt.v1` realtime WebSocket gateway, Artemis SDUI plugins | Social feeds, rooms/chat, server-driven UI plugins |

## 2. Isolation Rules

- **PostgreSQL:** Logical databases/schemas (`saleor`, `pixelstack_api`, `ar_cms`, `artemify`, `auth`) with bounded `PgBouncer` pools.
- **Redis:** Strict keyspace ACLs (`px:<tenant>:*` vs `art:<tenant>:*`).
- **MinIO:** Dedicated bucket prefixes and IAM policies per product/tenant.
- **Edge Routing:** HTTP storefront traffic passes through Varnish/Nginx-Brotli; `wss://rt.<domain>/ws` bypasses Varnish directly to the Artemify realtime gateway.
- **Canonical CLI:** `pixelstack` at repository root is the single supported entrypoint (`ignite.sh` and `pixelstart-cli/` are legacy).
