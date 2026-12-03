#!/bin/sh
# Render the Redis ACL template with runtime passwords, then start Redis.
# Passwords are expected to be URL-safe (e.g. `openssl rand -hex 32`).
set -eu

: "${REDIS_PASSWORD:?REDIS_PASSWORD is required}"
: "${REDIS_PIXELSTACK_PASSWORD:=$REDIS_PASSWORD}"
: "${REDIS_ARTEMIFY_PASSWORD:=$REDIS_PASSWORD}"
: "${REDIS_SENTINEL_PASSWORD:=$REDIS_PASSWORD}"

template=/etc/redis/users.acl.template
out=/tmp/users.acl

sed \
  -e "s|__REDIS_PASSWORD__|$REDIS_PASSWORD|g" \
  -e "s|__REDIS_PIXELSTACK_PASSWORD__|$REDIS_PIXELSTACK_PASSWORD|g" \
  -e "s|__REDIS_ARTEMIFY_PASSWORD__|$REDIS_ARTEMIFY_PASSWORD|g" \
  -e "s|__REDIS_SENTINEL_PASSWORD__|$REDIS_SENTINEL_PASSWORD|g" \
  "$template" > "$out"
chmod 600 "$out"

exec redis-server --aclfile "$out" "$@"
