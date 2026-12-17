#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
# Automated Backup Script for Database Infrastructure
# Backup PostgreSQL, Redis, ClickHouse, MinIO
# ═══════════════════════════════════════════════════════════════════

set -eo pipefail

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

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}🔄 Starting backup process...${NC}"

# Create backup directories
mkdir -p "${BACKUP_DIR}/postgres"
mkdir -p "${BACKUP_DIR}/redis"
mkdir -p "${BACKUP_DIR}/clickhouse"
mkdir -p "${BACKUP_DIR}/minio"

# ═══════════════════════════════════════════════════════════════════
# PostgreSQL Backup
# ═══════════════════════════════════════════════════════════════════
echo -e "${YELLOW}📦 Backing up PostgreSQL...${NC}"

docker exec pixelstack_postgres_primary pg_dump \
  -U pixelstack \
  -Fc \
  pixelstack_db > "${BACKUP_DIR}/postgres/pixelstack_db_${DATE}.dump"

# Backup globals (users, roles)
docker exec pixelstack_postgres_primary pg_dumpall \
  -U pixelstack \
  --globals-only > "${BACKUP_DIR}/postgres/globals_${DATE}.sql"

echo -e "${GREEN}✅ PostgreSQL backup completed${NC}"

# ═══════════════════════════════════════════════════════════════════
# Redis Backup
# ═══════════════════════════════════════════════════════════════════
echo -e "${YELLOW}📦 Backing up Redis...${NC}"

# Trigger SAVE
docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD}" pixelstack_redis_master redis-cli SAVE > /dev/null

# Copy RDB file
docker cp pixelstack_redis_master:/data/dump.rdb \
  "${BACKUP_DIR}/redis/redis_${DATE}.rdb"

echo -e "${GREEN}✅ Redis backup completed${NC}"

# ═══════════════════════════════════════════════════════════════════
# ClickHouse Backup
# ═══════════════════════════════════════════════════════════════════
echo -e "${YELLOW}📦 Backing up ClickHouse...${NC}"

# Export all databases
docker exec pixelstack_clickhouse_shard1 clickhouse-client \
  --query="SHOW DATABASES" | while read -r db; do
    if [ "$db" != "system" ] && [ "$db" != "information_schema" ] && [ "$db" != "INFORMATION_SCHEMA" ]; then
      echo "  Backing up database: $db"
      mkdir -p "${BACKUP_DIR}/clickhouse/${db}"
      docker exec pixelstack_clickhouse_shard1 clickhouse-client \
        --query="SHOW TABLES FROM \`$db\`" | while read -r tbl; do
          docker exec pixelstack_clickhouse_shard1 clickhouse-client \
            --query="SELECT * FROM \`$db\`.\`$tbl\` FORMAT Native" > \
            "${BACKUP_DIR}/clickhouse/${db}/${tbl}_${DATE}.native"
        done
    fi
  done

echo -e "${GREEN}✅ ClickHouse backup completed${NC}"

# ═══════════════════════════════════════════════════════════════════
# MinIO Backup (Metadata)
# ═══════════════════════════════════════════════════════════════════
echo -e "${YELLOW}📦 Backing up MinIO metadata...${NC}"

# Note: For full MinIO backup, use mc mirror or similar tools
# This is a basic metadata backup
docker cp pixelstack_minio_1:/data1/.minio.sys \
  "${BACKUP_DIR}/minio/minio_metadata_${DATE}" 2>/dev/null || true

echo -e "${GREEN}✅ MinIO metadata backup completed${NC}"

# ═══════════════════════════════════════════════════════════════════
# Compress Backups
# ═══════════════════════════════════════════════════════════════════
echo -e "${YELLOW}🗜️  Compressing backups...${NC}"

cd "${BACKUP_DIR}"
tar -czf "full_backup_${DATE}.tar.gz" \
  postgres redis clickhouse minio

# Remove uncompressed files
rm -rf postgres redis clickhouse minio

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
