#!/bin/sh
# Render the Sentinel template with runtime passwords, then start Sentinel.
set -eu

: "${REDIS_PASSWORD:?REDIS_PASSWORD is required}"
: "${REDIS_SENTINEL_PASSWORD:=$REDIS_PASSWORD}"

template=/etc/redis/sentinel.conf.template
out=/tmp/sentinel.conf

sed \
  -e "s|__REDIS_PASSWORD__|$REDIS_PASSWORD|g" \
  -e "s|__REDIS_SENTINEL_PASSWORD__|$REDIS_SENTINEL_PASSWORD|g" \
  "$template" > "$out"

exec redis-sentinel "$out"
