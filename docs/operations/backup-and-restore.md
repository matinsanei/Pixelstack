# PixelStack Full Backup & Server Wipe — Nov 12, 2026

The VPS (`pixelstack-server` → 45.139.10.75, root) was handed back to the provider on 2026-11-12.
**Everything** was backed up to local disk BEFORE the wipe. Artemis was taken down for a while, hence this.

> SSH access: `ssh pixelstack-server` (configured in `~/.ssh/config`, key `~/.ssh/id_ed25519_server`).
> After the handover this host will no longer be usable — the backups below are the only copy.

## Where the backups live (local machine)

| Path | Size | Contents |
|------|------|----------|
| `~/backups/pixelstack-full-2026-11-12/db/` | 5.2M | `pg_dump -Fc` custom-format dumps + globals |
| `~/backups/pixelstack-full-2026-11-12/minio/` | 1.1G | Raw tar of all 8 MinIO erasure-coded volumes (all 6 buckets, 1401 objects) |
| `~/backups/pixelstack-full-2026-11-12/volumes/` | 97M | Redis, authentik, stoat/rabbit, mongodump, payload media, artemis state |
| `~/backups/pixelstack-full-2026-11-12/code/` | 873M | Full `/opt/pixelstack` tar (code + ALL `.env` secrets, no node_modules/.next/.git) |
| `~/backups/pixelstack-full-2026-11-12/root-home/` | 21K | Server `/root` essentials (git-credentials, ssh keys, .mc, docker config, bash history, old backups) |
| `~/backups/artemis/` | 125K | Artemis-only early backup (subset of the full one, kept for convenience) |

There is also `~/backups/pixelstack-full-2026-11-12/backup.log` (server-side backup log).

## Databases inside `db/`

| File | Source container | DB |
|------|------------------|----|
| `primary_pixelstack_db.dump` | pixelstack_postgres_primary | pixelstack_db (main app: orders, carts, payments…) |
| `primary_strapi_core_db.dump` | pixelstack_postgres_primary | strapi_core_db |
| `primary_payload_cms_db.dump` | pixelstack_postgres_primary | payload_cms_db |
| `saleor_saleor.dump` | pixelstack_saleor_db | saleor |
| `saleor_saleor_shop2.dump` | pixelstack_saleor_db | saleor_shop2 |
| `globals.sql` / `saleor_globals.sql` | both servers | roles, passwords, ownership |

Credentials (also in `code/pixelstack_code.tar → pixelstack/.env` and `saleor/.env` files):
- Primary PG: user `pixelstack` / pass `pixelstack_secure_password_2025`, DB `pixelstack_db`
- Saleor PG: user `saleor` / pass `strongSaleorPassword123`
- MinIO root: `pixelstack` / `pixelstack_minio_2025`

## MinIO buckets (inside `minio/`)

Buckets: `gifts`, `hub-media`, `hub-private`, `payload-uploads`, `saleor-media`, `saleor-media-shop2`.
Backed up as RAW volume tars (erasure-coded XL format, NOT plain files):
`minio_1_data_1.tar` … `minio_4_data_2.tar` (4 nodes × 2 drives).

**Restore rule:** MinIO distributed mode requires the SAME topology (4 servers × 2 drives).
Recreate the volumes with the exact same names and untar into each:

```bash
for v in 1 2 3 4; do
  docker volume create pixelstack_minio_${v}_data_1
  docker volume create pixelstack_minio_${v}_data_2
done
# extract each tar into the volume, e.g.:
docker run --rm -v pixelstack_minio_1_data_1:/d -v ~/backups/pixelstack-full-2026-11-12/minio:/b alpine sh -c 'tar xf /b/minio_1_data_1.tar -C /d'
# repeat for all 8 tars
```

## Other volumes (inside `volumes/`)

- `redis_master_data.tar`, `redis_replica_*_data.tar`, `redis_sentinel_*_data.tar` — main Redis cluster
- `saleor_redis_data.tar` — Saleor Redis
- `authentik-postgres-data.tar`, `authentik-redis-data.tar` — authentik
- `stoat_mongo.archive.gz` — mongodump of stoat/revolt mongo (`mongorestore --archive --gzip < stoat_mongo.archive.gz`)
- `stoat_rabbit_data.tar` — RabbitMQ
- `payload_media.tar` — payload media
- `artemis_rotated_keys.tar` — Artemis rotated web API key
- `artemis_state.tar.gz` — Artemis full runtime state: `.artemis/` (generated components, plugin-registry, ai-sessions), `plugins/`, `generated-components/`, envs

## Code & secrets (inside `code/pixelstack_code.tar`)

The ENTIRE `/opt/pixelstack` directory tree, including:
- All services: `platform/` (custom-api, web, admin-vip), `cms-middleware/` (Artemis), `cms-enterprise/` (Strapi), `saleor-rust/`, `hub/`, `stoat/`, `k8s/`, `docs/`, `pixelstack-lite/` (untouched legacy)
- **All `.env` files** with every secret (root `.env`, `.env.resources`, database-infrastructure, artemis, stoat, lite)
- `private_key.pem` (Saleor JWT), `rsa_private_key.pem`, `pixelstart-dl.*.private-key.pem`
- Google OAuth client secrets, `traefik/letsencrypt/acme-hub.json` + certs, haproxy/varnish/nginx configs, `database-infrastructure/` (PG/Redis/MinIO configs), `scripts/`
- Old automatic backups in `backups/` (incl. `backups/postgres/*` dumps from Oct–Nov 2026)

Excluded from code tar (regenerable): `node_modules`, `.next`, `.turbo`, `.cache`, `dist`, `build`, `.git`, `traefik/logs`.

## Full restore order

1. Fresh server → install Docker + docker compose plugin.
2. Extract `code/pixelstack_code.tar` to `/opt/pixelstack` (creates the whole tree with all secrets).
3. Extract `root-home/root-root-backup.tar.gz` into `/root` (git-credentials, .mc, ssh known_hosts).
4. Recreate Postgres volumes if you want raw PG data instead of dumps: `pixelstack_postgres_primary_data`, `pixelstack_saleor_db_data` (alternatively restore from `db/*.dump` — preferred, cleaner).
5. Restore MinIO volumes (see above), Redis volumes, authentik/stoat/rabbit volumes (same name + untar pattern as MinIO).
6. `mongorestore` stoat mongo from `volumes/stoat_mongo.archive.gz`.
7. Untar `artemis_state.tar.gz` into `/opt/pixelstack/cms-middleware/apps/artemis-api/`.
8. `docker compose up -d --build` from `/opt/pixelstack`.
9. Postgres DBs (if NOT using raw volumes):
   ```bash
   psql -U pixelstack -d postgres -f globals.sql          # roles/passwords first
   pg_restore -U pixelstack -d pixelstack_db primary_pixelstack_db.dump
   pg_restore -U pixelstack -d strapi_core_db primary_strapi_core_db.dump
   pg_restore -U pixelstack -d payload_cms_db primary_payload_cms_db.dump
   psql -U saleor -d postgres -f saleor_globals.sql
   pg_restore -U saleor -d saleor saleor_saleor.dump
   pg_restore -U saleor -d saleor_shop2 saleor_saleor_shop2.dump
   ```
10. Postgres replica re-syncs automatically; Varnish/nginx caches rebuild; Redis data restored from tars.

## Known gotchas (from project docs)

- PgBouncer in transaction mode — `FOR UPDATE` only inside `db.transaction()`.
- Materialized views (`product_details_view`, `products_search_view`) are custom — they are IN the dumps; DROP them before any Saleor upgrade.
- Saleor version pinned to 3.23.20; webhooks on internal network (`HTTP_IP_FILTER_ENABLED=false`).
- Artemis runs via tsx; admin login path `/login`; ComponentMap static imports only.

## Server wipe (executed after backup)

Everything on the VPS was wiped: containers + all volumes + images, `/opt/*`, `/root` identity files
(ssh keys, git-credentials, .mc, docker config, history), `/home/ubuntu/.ssh`, `/var/log`, `/tmp`,
and free space was zero-filled to defeat file recovery. Wipe log: `/var/log/wipe.log` on the server
(will be gone with the server itself).
