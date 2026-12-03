# Redis & Sentinel Hardening

- Bind Redis and Sentinel exclusively to the internal Docker bridge subnet (`172.20.0.0/16`).
- Enforce `requirepass`, `sentinel auth-user` + `sentinel auth-pass`, and per-product ACL key/channel prefixes (`px:*` / `&px:*` for PixelStack, `art:*` / `&art:*` for Artemify).
- Note: Tenant-level isolation should further namespace keys as `px:<tenant_id>:*` and `art:<tenant_id>:*`.
- Disable dangerous commands (`FLUSHALL`, `FLUSHDB`, `CONFIG`, `DEBUG`, `SHUTDOWN`) for application users.
- Note: Active Compose services mount `database-infrastructure/redis/sentinel*.conf`; sync or render these directives into the mounted files via `envsubst` before enabling `user default off`.

## Verification

```sh
# Confirm unauthenticated access is rejected:
redis-cli -h 127.0.0.1 -p 6379 PING
# Expected: (error) NOAUTH Authentication required.
```
