# PixelStack & Artemify Coexistence Architecture

This repository hosts two products that share one infrastructure core. This
document is the source of truth for **domain ownership** and for the Compose
**profiles** used to boot subsets of the stack.

## 1. Domain Ownership

| Profile | Ownership | Compose services | Source |
| :--- | :--- | :--- | :--- |
| `core` | Shared platform: identity, state, storage, edge | `traefik`, `time-sync`, `host-sysctl`, `nexus`, `lldap`, `postgres-primary`, `postgres-replica-1/2`, `pgbouncer`, `redis-master`, `redis-replica-1/2`, `redis-sentinel-1/2/3`, `minio-1..4`, `minio-lb`, `createbuckets`, `saleor-db`, `saleor-redis`, `stoat-mongo`, `stoat-rabbit`, `mailpit`, `postgres-backup` | `database-infrastructure/`, `redis/`, `minio/`, `traefik/`, `lldap/` |
| `commerce` | PixelStack: catalog, cart, checkout, wallet, orders, storefront, admin | `custom-api-init`, `custom-api`, `web-frontend`, `admin-frontend`, `saleor-api`, `saleor-rust-init`, `saleor-rust`, `saleor-rust-worker`, `saleor-rust-beat`, `saleor-worker`, `saleor-beat`, `saleor-dashboard`, `haproxy-lb`, `varnish-cache`, `nginx-static` | `platform/apps/api`, `platform/apps/web`, `platform/apps/admin-vip`, `saleor-rust/` |
| `artemify` | Artemify: social feeds, CMS/SDUI, realtime, TURN | `hub`, `social-rust`, `realtime`, `plugin-guard`, `artemis-api`, `artemis-frontend`, `stoat-api`, `stoat-events`, `coturn` | `hub/`, `social-rust/`, `cms-middleware/`, `platform/apps/api` (realtime) |

### Frontend roles

- **`platform/apps/web` → `web-frontend`** is the active storefront
  (Next.js 16 App Router, port 3001). Ingress routes HTTP traffic through
  `haproxy-lb → varnish-cache → nginx-static → web-frontend`.
- **`platform/apps/admin-vip` → `admin-frontend`** is the multi-tenant admin SPA.
- There is **no Astro storefront** in this repository. Older references to
  `platform/apps/storefront` describe a removed/nonexistent app; do not plan
  around it.

## 2. Compose Profiles

The base `docker-compose.yml` keeps services unprofiled so the default
`docker compose up` behavior is unchanged. Strict subsets are produced with the
overlay that assigns a profile to **every** service:

```sh
overlay=docker-compose.profiles.override.example.yml

# shared data plane only
docker compose -f docker-compose.yml -f $overlay --profile core up -d

# data plane + PixelStack commerce/storefront
docker compose -f docker-compose.yml -f $overlay --profile core --profile commerce up -d

# data plane + Artemify social/realtime
docker compose -f docker-compose.yml -f $overlay --profile core --profile artemify up -d

# everything (both products on one host)
docker compose -f docker-compose.yml -f $overlay \
  --profile core --profile commerce --profile artemify up -d
```

Every dependency of a profiled service is either in the same profile or in
`core`, so `core` + one product always resolves its `depends_on` graph. The
overlay covers all services; there are no unprofiled background services.

## 3. Target Isolation & Hardening Rules

- **PostgreSQL:** Current: `postgres-primary` (`pixelstack_db`) via PgBouncer,
  `saleor-db` separate. Target: logical schemas `saleor`, `pixelstack_api`,
  `ar_cms`, `artemify`, `auth` with least-privilege roles and bounded PgBouncer
  pools per service.
- **Redis:** Current: password auth plus per-product ACL users
  (`px:*`/`&px:*`, `art:*`/`&art:*`). Target: tenant-scoped keys
  (`<product>:<tenant_id>:*`) and one ACL user per tenant.
- **MinIO:** Current: shared root credentials. Target: per-product IAM users
  and bucket prefixes/policies.
- **Edge routing:** HTTP storefront traffic passes through
  `haproxy-lb → varnish-cache → nginx-static`; `wss://rt.<domain>/ws` routes
  directly to `realtime`, bypassing Varnish.
- **CLI:** `./pixelstack` at the repository root is the only supported
  bootstrap CLI. `ignite.sh` is a deprecation wrapper that forwards to it, and
  `pixelstart-cli/` is archived under `archive/legacy-cli/` (reference only).
