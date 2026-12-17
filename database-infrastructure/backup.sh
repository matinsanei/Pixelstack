#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
# Automated Backup Script for Database Infrastructure
# Backup PostgreSQL, Redis, ClickHouse, MinIO
# ═══════════════════════════════════════════════════════════════════

set -euo pipefail
umask 077

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_DIR="${BACKUP_DIR:-${SCRIPT_DIR}/backups}"
mkdir -p "${BACKUP_DIR}"
BACKUP_DIR="$(cd "${BACKUP_DIR}" && pwd)"
if [ -z "${REDIS_PASSWORD:-}" ] && [ -f "${SCRIPT_DIR}/.env" ]; then
  _raw_redis_line="$(grep -E '^[[:space:]]*(export[[:space:]]+)?REDIS_PASSWORD=' "${SCRIPT_DIR}/.env" | tail -n 1 || true)"
  _raw_redis_val="${_raw_redis_line#*=}"
  case "$_raw_redis_val" in
    \"*) _raw_redis_val="${_raw_redis_val#\"}"; _raw_redis_val="${_raw_redis_val%%\"*}" ;;
    \'*) _raw_redis_val="${_raw_redis_val#\'}"; _raw_redis_val="${_raw_redis_val%%\'*}" ;;
    *) _raw_redis_val="${_raw_redis_val%%#*}"; _raw_redis_val="$(printf '%s' "$_raw_redis_val" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')" ;;
  esac
  REDIS_PASSWORD="$_raw_redis_val"
fi
REDIS_PASSWORD="${REDIS_PASSWORD:?REDIS_PASSWORD must be set}"
DATE=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=7

REDIS_PASSWORD="${REDIS_PASSWORD:-redis_secure_password_2025}"
CLICKHOUSE_PASSWORD="${CLICKHOUSE_PASSWORD:-clickhouse_secure_password}"
MINIO_ROOT_USER="${MINIO_ROOT_USER:-minioadmin}"
MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD:-minio_secure_password_2025}"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}🔄 Starting backup process...${NC}"

# Create isolated per-run staging directory
mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"
STAGING_DIR=$(mktemp -d "${BACKUP_DIR}/.staging_${DATE}.XXXXXX")
chmod 700 "${STAGING_DIR}"
trap 'rm -rf "${STAGING_DIR}"' EXIT
mkdir -p "${STAGING_DIR}/postgres" "${STAGING_DIR}/redis" "${STAGING_DIR}/clickhouse" "${STAGING_DIR}/minio"

# ═══════════════════════════════════════════════════════════════════
# PostgreSQL Backup
# ═══════════════════════════════════════════════════════════════════
echo -e "${YELLOW}📦 Backing up PostgreSQL...${NC}"

docker exec pixelstack_postgres_primary pg_dump \
  -U pixelstack \
  -Fc \
  pixelstack_db > "${STAGING_DIR}/postgres/pixelstack_db_${DATE}.dump"

# Backup globals (users, roles)
docker exec pixelstack_postgres_primary pg_dumpall \
  -U pixelstack \
  --globals-only > "${STAGING_DIR}/postgres/globals_${DATE}.sql"

echo -e "${GREEN}✅ PostgreSQL backup completed${NC}"

# ═══════════════════════════════════════════════════════════════════
# Redis Backup
# ═══════════════════════════════════════════════════════════════════
echo -e "${YELLOW}📦 Backing up Redis...${NC}"

# Trigger non-blocking BGSAVE and poll LASTSAVE until completion
REDIS_RUN_ID=$(docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD}" pixelstack_redis_master redis-cli INFO server | tr -d '\r' | awk -F: '/^run_id:/{print $2}')
if [ -z "${REDIS_RUN_ID}" ]; then
  echo "Failed to read Redis run_id before BGSAVE" >&2
  exit 1
fi
LAST_SAVE=$(docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD}" pixelstack_redis_master redis-cli LASTSAVE)
SAVE_STARTED_AT=$(date +%s)
BGSAVE_ATTEMPTS=0
BGSAVE_STARTED=0
BGSAVE_REPLY=""
while [ "${BGSAVE_ATTEMPTS}" -lt 5 ]; do
  BGSAVE_REPLY=$(docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD}" pixelstack_redis_master redis-cli BGSAVE 2>&1 || true)
  if printf '%s' "${BGSAVE_REPLY}" | grep -q "saving started"; then
    BGSAVE_STARTED=1
    break
  fi
  if printf '%s' "${BGSAVE_REPLY}" | grep -qiE "already in progress|append only file rewriting"; then
    BGSAVE_ATTEMPTS=$((BGSAVE_ATTEMPTS + 1))
    sleep 2
    continue
  fi
  break
done
if [ "${BGSAVE_STARTED}" -ne 1 ]; then
  # A refused BGSAVE (for example a save already running with an error state)
  # must not fall through to copying the old dump file.
  echo "Redis BGSAVE did not start: ${BGSAVE_REPLY}" >&2
  exit 1
fi

REDIS_BGSAVE_TIMEOUT=300
REDIS_BGSAVE_ELAPSED=0
BGSAVE_DONE=0
while [ "${REDIS_BGSAVE_ELAPSED}" -lt "${REDIS_BGSAVE_TIMEOUT}" ]; do
  CURRENT_SAVE=$(docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD}" pixelstack_redis_master redis-cli LASTSAVE)
  REDIS_INFO=$(docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD}" pixelstack_redis_master redis-cli INFO server persistence | tr -d '\r')
  CURRENT_RUN_ID=$(printf '%s\n' "${REDIS_INFO}" | awk -F: '/^run_id:/{print $2}')
  if [ "${CURRENT_RUN_ID}" != "${REDIS_RUN_ID}" ]; then
    echo "Redis restarted during BGSAVE (run_id changed from ${REDIS_RUN_ID} to ${CURRENT_RUN_ID}); aborting backup" >&2
    exit 1
  fi
  IN_PROGRESS=$(printf '%s\n' "${REDIS_INFO}" | awk -F: '/^rdb_bgsave_in_progress:/{print $2}')
  LAST_STATUS=$(printf '%s\n' "${REDIS_INFO}" | awk -F: '/^rdb_last_bgsave_status:/{print $2}')
  # Completion needs all three: no save running, the last save succeeded, and
  # the save timestamp belongs to this run. A fingerprint taken before our
  # trigger is not proof that this BGSAVE finished, and LASTSAVE has
  # whole-second resolution, so a save that finishes in the same second as the
  # trigger is accepted through the timestamp comparison.
  if [ "${IN_PROGRESS}" = "0" ] && [ "${LAST_STATUS}" = "ok" ] \
     && { [ "${CURRENT_SAVE}" != "${LAST_SAVE}" ] || [ "${CURRENT_SAVE}" -ge "${SAVE_STARTED_AT}" ]; }; then
    BGSAVE_DONE=1
    break
  fi
  sleep 1
  REDIS_BGSAVE_ELAPSED=$((REDIS_BGSAVE_ELAPSED + 1))
done

if [ "${BGSAVE_DONE}" -ne 1 ]; then
  echo "Redis BGSAVE timed out after ${REDIS_BGSAVE_TIMEOUT}s" >&2
  exit 1
fi

# Copy RDB file
docker cp pixelstack_redis_master:/data/dump.rdb \
  "${STAGING_DIR}/redis/redis_${DATE}.rdb"

echo -e "${GREEN}✅ Redis backup completed${NC}"

# ═══════════════════════════════════════════════════════════════════
# ClickHouse Backup
# ═══════════════════════════════════════════════════════════════════
echo -e "${YELLOW}📦 Backing up ClickHouse (single-shard scope: pixelstack_clickhouse_shard1)...${NC}"

# Export all user tables across non-system databases
docker exec pixelstack_clickhouse_shard1 clickhouse-client \
  --password="${CLICKHOUSE_PASSWORD}" \
  --query="SELECT database, name FROM system.tables WHERE database NOT IN ('system', 'INFORMATION_SCHEMA', 'information_schema') FORMAT TabSeparated" | \
  while IFS=$'\t' read -r db table; do
    [ -z "${db}" ] && continue
    echo "  Backing up table: ${db}.${table}"
    mkdir -p "${STAGING_DIR}/clickhouse/${db}"
    docker exec pixelstack_clickhouse_shard1 clickhouse-client \
      --password="${CLICKHOUSE_PASSWORD}" \
      --query="SELECT * FROM \`${db}\`.\`${table}\` FORMAT Native" > \
      "${STAGING_DIR}/clickhouse/${db}/${table}_${DATE}.native"
  done

echo -e "${GREEN}✅ ClickHouse backup completed${NC}"

# ═══════════════════════════════════════════════════════════════════
# MinIO Backup
# ═══════════════════════════════════════════════════════════════════
echo -e "${YELLOW}📦 Backing up MinIO buckets and objects...${NC}"

docker run --rm --network container:pixelstack_minio_1 \
  --user "$(id -u):$(id -g)" \
  -e HOME=/tmp \
  -e MC_CONFIG_DIR=/tmp/.mc \
  -e MINIO_ROOT_USER="${MINIO_ROOT_USER}" \
  -e MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD}" \
  -e DATE="${DATE}" \
  -v "${STAGING_DIR}/minio:/backup" \
  --entrypoint /bin/sh \
  minio/mc -c 'mc alias set pixelstack http://localhost:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" && mc mirror --overwrite pixelstack "/backup/minio_${DATE}"'

echo -e "${GREEN}✅ MinIO backup completed${NC}"

# ═══════════════════════════════════════════════════════════════════
# Compress Backups
# ═══════════════════════════════════════════════════════════════════
echo -e "${YELLOW}🗜️  Compressing backups...${NC}"

ARCHIVE_TMP="${BACKUP_DIR}/.full_backup_${DATE}.tar.gz.tmp"
ARCHIVE_FINAL="${BACKUP_DIR}/full_backup_${DATE}.tar.gz"
tar -czf "${ARCHIVE_TMP}" -C "${STAGING_DIR}" postgres redis clickhouse minio
chmod 600 "${ARCHIVE_TMP}"
mv -f "${ARCHIVE_TMP}" "${ARCHIVE_FINAL}"
rm -rf "${STAGING_DIR}"

echo -e "${GREEN}✅ Backup compressed${NC}"

# ═══════════════════════════════════════════════════════════════════
# Clean Old Backups
# ═══════════════════════════════════════════════════════════════════
echo -e "${YELLOW}🧹 Cleaning old backups (older than ${RETENTION_DAYS} days)...${NC}"

find "${BACKUP_DIR}" -name "full_backup_*.tar.gz" -mtime +${RETENTION_DAYS} -delete

echo -e "${GREEN}✅ Old backups cleaned${NC}"

# ═══════════════════════════════════════════════════════════════════
# Summary
# ═══════════════════════════════════════════════════════════════════
BACKUP_SIZE=$(du -sh "${BACKUP_DIR}/full_backup_${DATE}.tar.gz" | cut -f1)

echo ""
echo -e "${GREEN}═══════════════════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✨ Backup completed successfully!${NC}"
echo -e "${GREEN}═══════════════════════════════════════════════════════════════════${NC}"
echo ""
echo "📁 Backup location: ${BACKUP_DIR}/full_backup_${DATE}.tar.gz"
echo "📊 Backup size: ${BACKUP_SIZE}"
echo ""
echo "To restore:"
echo "  tar -xzf ${BACKUP_DIR}/full_backup_${DATE}.tar.gz"
echo "  # Then use restore commands for each service"
echo ""
