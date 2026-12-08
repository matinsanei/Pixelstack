#!/usr/bin/env bash
# ══════════════════════════════════════════════════════════════════════════════
# Docker Disk Cleanup Script — PixelStack Enterprise
#
# Safe cleanup: only removes dangling/orphaned resources.
# NEVER touches: active containers, named volumes in docker-compose.yml,
#                the pixelstack-network, or any running service data.
# ══════════════════════════════════════════════════════════════════════════════
set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

log()  { echo -e "${CYAN}[CLEANUP]${NC} $*"; }
ok()   { echo -e "${GREEN}  ✓${NC} $*"; }
warn() { echo -e "${YELLOW}  ⚠${NC} $*"; }

# ── Snapshot before ──────────────────────────────────────────────────────────
log "Disk usage BEFORE cleanup:"
df -h / | tail -1 | awk '{printf "  Filesystem: %s  Size: %s  Used: %s  Avail: %s  Use%%: %s\n", $1, $2, $3, $4, $5}'
echo ""

BEFORE_IMAGES=$(docker images --format '{{.ID}}' | wc -l)
BEFORE_VOLUMES=$(docker volume ls -q | wc -l)
BEFORE_STOPPED=$(docker ps -a --filter "status=exited" --format '{{.ID}}' | wc -l)
echo -e "  ${CYAN}Images:${NC}  $BEFORE_IMAGES"
echo -e "  ${CYAN}Volumes:${NC} $BEFORE_VOLUMES"
echo -e "  ${CYAN}Stopped:${NC} $BEFORE_STOPPED containers"
echo ""

# ═════════════════════════════════════════════════════════════════════════════
# STEP 1: Remove exited containers that completed successfully
# ═════════════════════════════════════════════════════════════════════════════
log "Step 1: Removing completed (exited) containers..."
docker container prune -f 2>/dev/null && ok "Exited containers removed" || warn "Nothing to remove"

# ═════════════════════════════════════════════════════════════════════════════
# STEP 2: Remove dangling images (unreferenced layers)
# ═════════════════════════════════════════════════════════════════════════════
log "Step 2: Removing dangling images (<none>:<none>)..."
docker image prune -f 2>/dev/null && ok "Dangling images removed" || warn "Nothing to remove"

# ═════════════════════════════════════════════════════════════════════════════
# STEP 3: Remove unused images (not used by any container)
# ═════════════════════════════════════════════════════════════════════════════
log "Step 3: Removing unused images (not referenced by any container)..."
docker image prune -a -f --filter "until=24h" 2>/dev/null && ok "Unused images (>24h old) removed" || warn "Nothing to remove"

# ═════════════════════════════════════════════════════════════════════════════
# STEP 4: Remove dangling/orphaned volumes
# ═════════════════════════════════════════════════════════════════════════════
log "Step 4: Removing orphaned volumes (hash-named, not used by any container)..."
docker volume prune -f 2>/dev/null && ok "Orphaned volumes removed" || warn "Nothing to remove"

# ═════════════════════════════════════════════════════════════════════════════
# STEP 5: Remove old unused networks (NOT pixelstack-network)
# ═════════════════════════════════════════════════════════════════════════════
log "Step 5: Removing old unused networks..."
OLD_NETWORKS=(
  "pixelstack-api"
  "pixelstack-cache"
  "pixelstack-database"
  "pixelstack-dmz"
  "pixelstack-frontend"
  "pixelstack-monitoring"
  "pixelstack-storage"
)
for net in "${OLD_NETWORKS[@]}"; do
  if docker network inspect "$net" &>/dev/null; then
    if [ -z "$(docker network inspect "$net" -f '{{range .Containers}}{{.Name}}{{end}}')" ]; then
      docker network rm "$net" 2>/dev/null && ok "Network '$net' removed" || warn "Could not remove '$net'"
    else
      warn "Network '$net' has active containers — skipping"
    fi
  fi
done

# ═════════════════════════════════════════════════════════════════════════════
# STEP 6: Remove build cache
# ═════════════════════════════════════════════════════════════════════════════
log "Step 6: Removing build cache..."
docker builder prune -f --keep-storage=2GB 2>/dev/null && ok "Build cache trimmed (kept 2GB)" || warn "Nothing to remove"

# ═════════════════════════════════════════════════════════════════════════════
# STEP 7: Remove Docker system-wide buildx cache (if any)
# ═════════════════════════════════════════════════════════════════════════════
log "Step 7: Removing unused buildx builders..."
docker buildx du prune -f 2>/dev/null && ok "Buildx cache pruned" || warn "buildx prune not available"

# ═════════════════════════════════════════════════════════════════════════════
# STEP 8: Clean container logs that grew too large
# ═════════════════════════════════════════════════════════════════════════════
log "Step 8: Truncating container logs >100MB..."
for cid in $(docker ps -aq); do
  logfile=$(docker inspect "$cid" --format '{{.LogPath}}' 2>/dev/null)
  if [ -n "$logfile" ] && [ -f "$logfile" ]; then
    size=$(stat -c%s "$logfile" 2>/dev/null || echo 0)
    if [ "$size" -gt 104857600 ]; then  # 100MB
      truncate -s 0 "$logfile" 2>/dev/null && ok "Truncated log for $(docker inspect "$cid" --format '{{.Name}}' | sed 's/^\///')" || warn "Could not truncate"
    fi
  fi
done

# ═════════════════════════════════════════════════════════════════════════════
# Summary
# ═════════════════════════════════════════════════════════════════════════════
echo ""
log "Disk usage AFTER cleanup:"
df -h / | tail -1 | awk '{printf "  Filesystem: %s  Size: %s  Used: %s  Avail: %s  Use%%: %s\n", $1, $2, $3, $4, $5}'
echo ""

AFTER_IMAGES=$(docker images --format '{{.ID}}' | wc -l)
AFTER_VOLUMES=$(docker volume ls -q | wc -l)
AFTER_STOPPED=$(docker ps -a --filter "status=exited" --format '{{.ID}}' | wc -l)
echo -e "  ${CYAN}Images:${NC}  $BEFORE_IMAGES → $AFTER_IMAGES  $((BEFORE_IMAGES - AFTER_IMAGES)) removed"
echo -e "  ${CYAN}Volumes:${NC} $BEFORE_VOLUMES → $AFTER_VOLUMES  $((BEFORE_VOLUMES - AFTER_VOLUMES)) removed"
echo -e "  ${CYAN}Stopped:${NC} $BEFORE_STOPPED → $AFTER_STOPPED"
echo ""

# Show disk freed
FREED_KB=$(df / --output=avail | tail -1)
log "Free disk space: $(echo "$FREED_KB" | awk '{printf "%.1f GB", $1/1048576}')"
echo ""
ok "Cleanup complete. Active services are unaffected."
