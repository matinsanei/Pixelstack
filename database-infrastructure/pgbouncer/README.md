# Hardened PgBouncer

## Activation

The `pgbouncer` service in `docker-compose.yml` already:

1. mounts `pgbouncer.hardened.ini` as `/etc/pgbouncer/pgbouncer.ini`,
2. runs `entrypoint.sh`, which writes `/tmp/userlist.txt` containing only the
   `pgbouncer_auth` password from `PGBOUNCER_AUTH_PASSWORD`,
3. starts `pgbouncer` with that config.

Client passwords are never stored in PgBouncer: `auth_type = scram-sha-256`
plus `auth_query = SELECT usename, passwd FROM pgbouncer_get_auth($1)` reads
verifiers live from PostgreSQL. The `pgbouncer_auth` role and
`pgbouncer_get_auth()` function are created by
`postgres/init/00-isolate-schemas.sql.tpl`.

Environment variables (all default to `POSTGRES_PASSWORD` for zero-env boots):

| Variable | Role |
|----------|------|
| `POSTGRES_PASSWORD` | `pixelstack` superuser |
| `SVC_SALEOR_PASSWORD` | `svc_saleor` |
| `SVC_PIXELSTACK_API_PASSWORD` | `svc_pixelstack_api` |
| `SVC_AR_CMS_PASSWORD` | `svc_ar_cms` |
| `SVC_ARTEMIFY_PASSWORD` | `svc_artemify` |
| `SVC_AUTHELIA_PASSWORD` | `svc_authelia` |
| `PGBOUNCER_AUTH_PASSWORD` | `pgbouncer_auth` |

## Existing clusters

The isolation SQL only runs on a fresh PostgreSQL volume. For an existing
database, run it manually once:

```sh
docker exec -e PGHOST=127.0.0.1 -e PGPASSWORD="$POSTGRES_PASSWORD" postgres-primary \
  /docker-entrypoint-initdb.d/00-isolate-schemas.sh
```

## Transaction pooling

`pool_mode = transaction` means clients must:

- not rely on server-side prepared statements (libpq `prepareThreshold=0`, or
  PgBouncer `max_prepared_statements` where supported),
- avoid session-level `SET` for state that must persist across statements,
- avoid session advisory locks outside a single transaction.

Together with `database-infrastructure/postgres/config/pg_hba.conf` this
removes the `local all all trust` rule (SCRAM is required on every hop) and
sets a per-role `search_path`, so unqualified queries resolve to the isolated
schema.

## TLS

PostgreSQL and PgBouncer currently run inside the private Docker network
without TLS. To enable transport encryption, provision certificates and
uncomment the `client_tls_*` / `server_tls_*` block in
`pgbouncer.hardened.ini` (and set `ssl = on` in the PostgreSQL config with the
same certificate paths).
