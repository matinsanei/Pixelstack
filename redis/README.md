# Redis & Sentinel Hardening

## What is active

`docker-compose.yml` starts every Redis master/replica through
`redis/redis-entrypoint.sh`, which renders `redis/redis.acl.template` into a
private ACL file and starts Redis with `--aclfile`. Sentinels start through
`redis/sentinel-entrypoint.sh`, which renders `redis/sentinel.conf` from the
runtime secrets.

Runtime variables (all fall back to `REDIS_PASSWORD`):

| Variable | Used by |
|----------|---------|
| `REDIS_PASSWORD` | Redis default user, sentinel auth |
| `REDIS_PIXELSTACK_PASSWORD` | `pixelstack_app` ACL user |
| `REDIS_ARTEMIFY_PASSWORD` | `artemify_app` ACL user |
| `REDIS_SENTINEL_PASSWORD` | Sentinel `requirepass` and `sentinel_health` |

Use URL-safe secrets (e.g. `openssl rand -hex 32`); the entrypoints render
them with `sed`.

## Configuration

- Redis/Sentinel ports are published only on `127.0.0.1`.
- Sentinel keeps the established master name `mymaster` so existing clients
  and health checks continue to work, enables `protected-mode` and hostname
  resolution, and authenticates to Redis as `sentinel_health`.
- `pixelstack_app` / `artemify_app` restrict keys and Pub/Sub channels to
  `px:*` / `art:*`, and block `FLUSHALL`, `FLUSHDB`, `CONFIG`, `DEBUG`,
  `SHUTDOWN`.
- Tenant isolation target: namespace keys as `<product>:<tenant_id>:*` and
  issue tenant-scoped ACL users. `user default` stays enabled until every
  service is migrated; set it to `off` afterwards.

## Verification

```sh
# No password → rejected
redis-cli -h 127.0.0.1 -p 6379 PING          # (error) NOAUTH
# Default user works
redis-cli -a "$REDIS_PASSWORD" PING           # PONG
# Product user cannot touch the other product's keys
redis-cli -a "$REDIS_PIXELSTACK_PASSWORD" GET art:tenant:1:x   # NOPERM
# Sentinel requires auth and sees the master
redis-cli -a "$REDIS_SENTINEL_PASSWORD" -p 26379 sentinel masters
```
