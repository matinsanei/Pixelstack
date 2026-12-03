# Redis & Sentinel Hardening

- Bind Redis and Sentinel exclusively to the internal Docker bridge subnet (`172.20.0.0/16`).
- Enforce `requirepass`, `sentinel auth-pass`, and per-product ACL key prefixes (`px:*` for PixelStack, `art:*` for Artemify).
- Disable dangerous commands (`FLUSHALL`, `FLUSHDB`, `CONFIG`, `DEBUG`, `SHUTDOWN`) for application users.

## Verification

```sh
# Confirm unauthenticated access is rejected:
redis-cli -h 127.0.0.1 -p 6379 PING
# Expected: (error) NOAUTH Authentication required.
```
