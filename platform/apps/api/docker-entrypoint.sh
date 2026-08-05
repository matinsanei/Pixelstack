#!/bin/sh
set -e

# ===================================================================
# PixelStack Custom API — entrypoint
# Self-heals host-owned bind mounts so the app (nodejs, uid 1001)
# never hits EACCES on the shared backup directory, then drops
# privileges and starts the server.
# ===================================================================

# 1. Shared backup directory (/opt/pixelstack/backups) is a HOST bind
#    mount owned by root. Fix ownership on EVERY start — the app runs
#    as nodejs (1001) and must be able to create timestamped subdirs.
if [ -d /opt/pixelstack/backups ] || mkdir -p /opt/pixelstack/backups 2>/dev/null; then
  chown -R 1001:1001 /opt/pixelstack/backups 2>/dev/null || true
fi

# 2. Same treatment for any other root-owned app writable dirs.
for d in /opt/pixelstack /app/generated-components; do
  [ -d "$d" ] && chown -R 1001:1001 "$d" 2>/dev/null || true
done

# 3. Drop privileges and run the API (the app itself stays unprivileged).
exec su-exec nodejs node dist/server.js
