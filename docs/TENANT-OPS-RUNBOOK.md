# Tenant Ops Runbook — Phase-1 Multi-Tenancy Deployment

> Target: the production server (`45.139.10.75` stack). All commands run on the
> server unless marked LOCAL. Never run these against the Lite project.

## 0. Principles (read once)

1. **Migrations/DDL run as the owner** (`pixelstack`). **The API runtime connects
   as `app_user`** (least privilege). RLS is bypassed unconditionally by
   superusers and `BYPASSRLS` roles — running the API as owner makes every
   `tenant_isolation` policy decorative. This split is permanent.
2. **Order matters:** roles → grants → migrate → restart API. Never restart the
   API on new code before the migration is applied (new columns are `NOT NULL`
   with defaults — old code tolerates them, but RLS `FORCE` without the
   tenant interceptor would return empty tables).
3. **PgBouncer stays in transaction mode.** The tenant interceptor uses
   `SET LOCAL` inside transactions — the only pooling-safe primitive. Never
   add bare `SET` session defaults for tenancy.

## 1. Create the runtime role (once per cluster)

Roles and grants replicate from primary to replica automatically — run once,
on the primary, as owner:

```bash
# Generate a strong password OUTSIDE git, store it in the server .env as APP_DB_PASSWORD
openssl rand -base64 32

# Apply (psql available on the server / postgres container)
psql -h postgres-primary -U pixelstack -d pixelstack_db \
  -v app_password="$APP_DB_PASSWORD" \
  -f platform/apps/api/src/db/init-scripts/tenant-roles.sql
```

Verify:

```sql
SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = 'app_user';
-- expect: false | false
```

## 2. PgBouncer — allow `app_user`

- Add `app_user` + `APP_DB_PASSWORD` to the PgBouncer auth source
  (`userlist.txt` or `auth_query`, whichever the deployment uses).
- No pool-mode change: transaction mode stays. No `server_reset_query`
  change needed (`SET LOCAL` is transaction-scoped by definition).
- Reload (not restart) PgBouncer, then test a pooled login:
  `psql -h pgbouncer -U app_user -d pixelstack_db -c 'SELECT current_user;'`

## 3. Apply migration 0024 (as owner)

```bash
# From platform/apps/api on the server:
pnpm db:migrate   # applies drizzle/0024_* (shop_id columns + RLS FORCE + policies)
```

Verify RLS (as owner — catalog checks work for any role):

```sql
SELECT count(*) FROM pg_policies WHERE policyname = 'tenant_isolation';
-- expect: 26
SELECT tablename FROM pg_tables t JOIN pg_class c
  ON c.relname = t.tablename AND c.relnamespace = 'public'::regnamespace
WHERE t.schemaname='public' AND t.rowsecurity AND NOT c.relforcerowsecurity
  AND t.tablename NOT IN ('spatial_ref_sys');
-- expect: only platform-global tables (app_settings, payment_gateways, roles, ...)
```

Spot-check enforcement as the runtime role (must return ZERO rows without context):

```bash
psql -h pgbouncer -U app_user -d pixelstack_db \
  -c "SELECT count(*) FROM users;"   # expect: 0 (fail-closed, RLS active)
```

## 4. Switch the API runtime to `app_user`

Server `.env` (all API containers/workers):

```env
POSTGRES_USER=app_user
POSTGRES_PASSWORD=<APP_DB_PASSWORD>   # same value as step 1
```

Rolling restart: `docker compose up -d custom-api` (workers pick up together;
15-min access tokens stay valid across the restart — secret unchanged).

Verify:

```bash
curl -s http://127.0.0.1:3000/health | head -c 200
curl -s "http://127.0.0.1:3000/api/shops/resolve?host=typo.artemify.cloud"
# expect: { ..., "known": false }
curl -s -o /dev/null -w "%{http_code}\n" -X OPTIONS \
  -H "Origin: https://shop1.artemify.cloud" \
  -H "Access-Control-Request-Method: GET" \
  http://127.0.0.1:3000/api/shops/resolve
# expect: 204 with Access-Control-Allow-Origin echoed
```

Then: log in via the panel, open a shop page, log out, and confirm a replayed
access token is rejected after logout (revocation needs Redis — see §6).

## 4b. Deploy ordering rule — Varnish AFTER web-frontend (Oct 2026 incident)

Varnish resolves backend hostnames ONCE at VCL load. Recreating
web-frontend afterwards (new container IP) leaves Varnish dialing a stale
IP: `503 Backend fetch failed` on every request, all backends sick, while
direct `curl web-frontend:3000/health` is 200. `depends_on: service_healthy`
only orders first start, not later recreates.

Enforced in `./pixelstack up|restart` (core_refresh_varnish): web-frontend
healthy first, then `up -d --force-recreate --no-deps varnish-cache` last.
If you deploy with raw `docker compose` instead of the CLI, do the same
order manually. Symptom check: `varnishadm backend.list` all sick +
`varnishlog` shows `FetchError ... errno 110 (timed out)`.

## 5. Rollback (if anything misbehaves)

Rollback is code+env together (one `docker compose up -d` with the previous
image + `POSTGRES_USER=pixelstack`). Notes:

- RLS policies stay in place — harmless: the owner bypasses them, behavior is
  exactly pre-Phase-1.
- Do NOT drop the `shop_id` columns on rollback (data loss risk + old code
  ignores unknown columns). Forward-fix instead.
- Revoked jtis in Redis expire on their own (TTL = token remainder).

## 6. Redis dependency map (for incidents)

| Feature | Without Redis | Effect |
|---|---|---|
| Token revocation check | fail-open (`false`) | revoked tokens accepted until expiry; session-row deletion still enforced on refresh/logout paths that touch the DB |
| Rate limiting (`eval` fails) | fail-open (`next()`) | no limiting (pre-existing behavior) |
| Revoke-on-logout write | returns `false`, logged | access token valid until its 15-min expiry; refresh killed via session-row delete |

## 7. JWT secret rotation

See `docs/JWT-SECRET-ROTATION-RUNBOOK.md`. TL;DR: set `*_PREVIOUS`, swap to new
secret, wait 30 days (max refresh life), unset `*_PREVIOUS`.

## 8. Provisioning a real second shop (dedicated Saleor worker)

Prerequisites: server on latest `main` (supervisor code + migration 0025
applied), worker image pulled, `SALEOR_DB_PASSWORD` known.

```bash
# 0. One-time: pull the worker image (supervisor never surprise-pulls)
docker pull ghcr.io/matinsanei/saleor-rustify:latest

# 1. Register the shop id (static seed; runtime nodes overlay it)
# .env: SHOPS_JSON=[{"id":"shop2","channelSlug":"shop2-channel","domains":[]}]
# Then: docker compose up -d custom-api   (picks up SHOPS_JSON + socket mount)

# 2. Provision (takes minutes: DB + Django migrations + health gate).
# Returns 202 immediately; poll until status=active:
curl -s -X POST -H "Authorization: Bearer <PLATFORM_ADMIN_TOKEN>" \
  https://api.artemify.cloud/api/admin/saleor-nodes/shop2/ensure
curl -s -H "Authorization: Bearer <PLATFORM_ADMIN_TOKEN>" \
  https://api.artemify.cloud/api/admin/saleor-nodes/shop2 | jq .node.status
# expect: provisioning -> active

# 3. Verify hard isolation (the whole point):
# 3a. Unregistered shop fails closed (never shares the default engine):
curl -s "http://127.0.0.1:3000/api/shops/resolve?host=ghost.artemify.cloud"
# 3b. Each engine has its OWN database:
docker exec pixelstack_saleor_shop2 wget -q -O - http://localhost:8000/health
# 3c. Products created in shop2's dashboard never appear in shop1's storefront.

# 4. Rollback for one shop (database is KEPT):
curl -s -X POST -H "Authorization: Bearer <PLATFORM_ADMIN_TOKEN>" \
  https://api.artemify.cloud/api/admin/saleor-nodes/shop2/stop
# Full delete (data loss!): DROP DATABASE saleor_shop2 on saleor-db +
# DELETE FROM saleor_nodes WHERE shop_id='shop2' (as owner).
```

Capacity guardrails: `SALEOR_MAX_WORKERS` (default 15) refuses provisioning
past the box budget — raise it only with more RAM + `max_connections`.
Per-shop pool cap `SALEOR_SHOP_POOL_MAX` (default 5). See the capacity math
in the multi-tenancy plan (round 4 notes).

## 9. Per-shop auth isolation + hub accounts (Oct 2026)

**Invariant (enforced by query construction, RLS is only the backstop):**
a phone/email registered on shop A is INVISIBLE on shop B — separate rows
(`UNIQUE(shop_id,email)`, `UNIQUE(shop_id,phone)`, migration 0027), separate
logins, separate OTP namespaces (`code:<shop>:<id>`). Cross-shop login is
impossible, not just forbidden.

**Shop-admin login:**
`POST /api/auth/shop/login { shop, identifier, password }` — names the shop
explicitly, runs inside that shop's context, requires a `shop_members` row
with role owner|admin|manager. Token carries `shop=<id>`.
Self-service surface: `/api/shop-admin/catalog` + `/api/shop-admin/:shopId/members`
(auth + shopAdminMiddleware; caller selectors bind to the token shop —
another shop's id is a 403). Shop-admin clients MUST send their shop
(`x-pixelstack-shop` header or `?shop=`), otherwise the token↔shop gate 403s.

**Hub accounts (pseudo-tenant `shop_id='hub'`, disjoint from all shops):**
- `POST /api/hub/auth/send { email }` → OTP mail (needs SMTP: `EMAIL_HOST/USER/PASS/FROM`; without it → 503 + logged).
- `POST /api/hub/auth/verify { email, code }` → hub session (cookies + accessToken).
- Google hub login: hub sets `hub_oauth=1` cookie → callback mints hub session → `/dashboard`.
- `GET /api/hub/me`, `GET /api/hub/my-applications` (hub token).
- `GET /api/hub/plans` (migration 0028 seeds starter/growth/business — edit prices in SQL).
- `POST /api/hub/apply` accepts `planSlug`; approve grants OWNER to the applicant's hub account + mails the decision.

**Deploy notes:** apply migrations through 0028; CORS must allow `https://artemify.cloud`
with credentials (hub dashboard fetches the API cross-origin); hub login mails
come from the platform SMTP env (no per-shop override for scope `hub`).

## 10. Provisioning flow v2 (wizard → terminal → shop panel)

**Product kinds:** `shop` (full commerce: Saleor worker+DB+channel) vs
`pages` (page-builder only, no worker). Chosen in `/apply`, changeable while
pending (`PATCH /api/hub/my-applications/:id/requirements` with
`{kind, requirements:{dailyUsers, loginTypes[], theme, logoUrl}}`).

**Flow:** admin `POST /api/admin/hub-applications/:id/approve` runs the
engine (202 + poll): requirements → precheck (capacity gate FIRST — the API
refuses before touching anything when the box is full) → dns → node/site →
MANUAL pauses (channel, admin-token, webhook — terminal shows exact
instructions) → tls → finalize (owner grant + bilingual notify).
Operator resumes with `POST .../:id/step-done {step, note}`.
Every transition is a `provision_events` row; the hub terminal tails
`GET /api/hub/provision/:id/stream` (SSE, own applications only).

**Auto-subdomains cost ZERO DNS records** — `*.artemify.cloud` wildcard
already resolves (verified). The 200-record budget only matters for custom
BYOD domains.

**Cloudflare API token** (custom domains only — subdomains need nothing):
dash.cloudflare.com → My Profile → API Tokens → Create Token → use the
"Edit zone DNS" template → Zone Resources: Include → Specific zone →
`artemify.cloud`. Permissions needed: `Zone / DNS / Edit` + `Zone / Zone /
Read`, this zone only. Copy once → server env `CLOUDFLARE_API_TOKEN`
(+ `CLOUDFLARE_ZONE_ID`), restart custom-api. Without it: approvals with a
custom domain fail at the dns step with a clear event (subdomain flow is
unaffected).

**Secrets manager:** `HUB_SECRETS_KEY` (openssl rand -hex 32) in server env
+ offline backup. Shop owners set env from the shop panel
(`/hub/shops/:slug` → Secrets); values AES-256-GCM encrypted, names listed,
values only via audited reveal. Master rotation:
`POST /api/shop-admin/secrets/rotate-master {oldKey,newKey}` (platform),
then replace env + restart.

**First user + recovery:** applicant creates the shop-local owner at the
shop panel (`first-user`, sets password — hub login never works on shops).
Lost access → owner issues single-use token (`recovery/issue`, shown once)
→ `recovery/redeem {token,newPassword}` sets a new password (burn-on-use,
7-day expiry).

## 11. Instant provisioning (no approval gate)

`POST /api/hub/apply` provisions IMMEDIATELY (Lovable-style): terms
checkbox required server-side (`termsAccepted`), then status
`provisioning` + background engine run + terminal stream. There is no
pending/human gate by design.

Abuse containment (all automatic):
- 5 applications/hour/IP (existing limiter) + max 3 live applications per
  contact email (new) — one actor cannot fill the box.
- Engine capacity gate refuses BEFORE touching anything when full.
- Auto-subdomains spend ZERO DNS records (wildcard); no per-shop cost.

Runtime shop registry (`shop_registry` table, migration 0030): the engine
auto-registers every provisioned shop (domains, channel, mode) — no
restart, no SHOPS_JSON edit. Static SHOPS_JSON wins on collision. Workers
refresh from DB at boot + every 60s. Host convention
`<slug>.artemify.cloud` resolves registered shops; unknown slugs stay
unknown (store-not-found), never default-silent.

Edge routing: `web-wildcard` Traefik router (`HostRegexp`, priority 1 —
explicit hosts ALWAYS win) sends all auto-subdomains to the storefront,
which resolves the shop by host. Custom domains still need their own DNS
records + verification (Cloudflare token, section 10).

Admin `approve` is now a manual RETRY/resume trigger (failed runs skip
`done` steps). First-run path needs no human at all.

## 12. Plans, quotas, pages storefronts

**Free tier:** `free` plan (price 0, migration 0031) is the funnel — ONE live
free shop per contact email (enforced in POST /apply, paid plans unlimited).
Undecided (NULL plan) applications stay operator-assigned.

**Media quota:** 10 GiB per account email across all their shops
(`MEDIA_QUOTA_BYTES` overrides; paid tiers raise it later), accounted from
`media_assets.size` and enforced in `storeUpload` (per-file graceful error,
no route change needed). Usage meter: `GET /api/hub/shops/:slug/media-usage`
+ bar in the shop panel.

**Pages shops** (kind=pages, mode=catalog): no worker, no checkout. The
storefront hides commerce nav (products/categories links + cart) via
`useShop().mode` — visitors never land on dead Saleor pages. Saleor
dashboard link is hidden for them in the shop panel too.

## 13. CMS access (Payload multi-tenant — Strapi is OUT)

Shops get content login on PAYLOAD (`@payloadcms/plugin-multi-tenant`,
tenant-scoped collections, roles). Per shop: one Payload TENANT
(slug/domain/plan/ownerInfo/saleor channel) + one USER (applicant email,
role tenant-admin, tenants[] membership). Login is Payload-native at
`https://cms.artemify.cloud/admin` — NO Authelia on /admin anymore
(removed from compose: a second LDAP gate would force two identities for
zero gain; the plugin enforces isolation per tenant).

Provisioning: engine `cms-access` step (non-fatal) + panel create/change
(POST /api/hub/shops/:slug/cms). Passwords: Payload bcrypt + vault mirror
(CMS_ADMIN_PASSWORD) for panel reveal. Plaintext shown ONCE.

Prereqs (server env): PAYLOAD_SERVICE_EMAIL/PASSWORD = a SUPER-ADMIN
Payload user (tenant/user creation is super-admin-only; 403s surface in
the terminal with this hint). Do NOT use the preview service account
unless it is super-admin.

Strapi leftovers (layout/blog/category read path still calls STRAPI_*):
tracked cleanup, NOT removed yet — the write/admin path is Payload.
