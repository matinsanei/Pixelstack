#!/bin/bash
# ============================================================
# PixelStack Lite — Automated Database Backup
# Usage: ./backup.sh [full|incremental] [retention_days]
# ============================================================
set -euo pipefail

BACKUP_DIR="/app/data/backups"
PG_DATA="/var/lib/postgresql/data"
PG_USER="${POSTGRES_USER:-pixelstack}"
PG_PASS="${POSTGRES_PASSWORD:-pixelstack}"
DB_NAMES=("pixelstack_db" "strapi_core_db")
RETENTION_DAYS="${2:-30}"
BACKUP_TYPE="${1:-full}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
HOST_BACKUP_DIR="${HOST_BACKUP_DIR:-/var/lib/pixelstack-backups}"

mkdir -p "$BACKUP_DIR" "$HOST_BACKUP_DIR"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >&2; }

# ── Full backup (pg_dumpall) ────────────────────────────
full_backup() {
    local dump_file="$BACKUP_DIR/full_${TIMESTAMP}.sql.gz"

    log "Starting FULL backup → $dump_file"

    PGPASSWORD="$PG_PASS" su postgres -c "PGPASSWORD='$PG_PASS' /usr/lib/postgresql/16/bin/pg_dumpall -U $PG_USER" \
        | gzip -9 > "$dump_file"

    local size=$(du -h "$dump_file" | cut -f1)
    log "Full backup complete: $size"

    # Copy to host mount
    cp "$dump_file" "$HOST_BACKUP_DIR/" 2>/dev/null || true

    echo "$dump_file"
}

# ── Per-database backup (pg_dump) ──────────────────────
database_backup() {
    local db_name="$1"
    local dump_file="$BACKUP_DIR/${db_name}_${TIMESTAMP}.sql.gz"

    log "Backing up database: $db_name → $dump_file"

    PGPASSWORD="$PG_PASS" su postgres -c "PGPASSWORD='$PG_PASS' /usr/lib/postgresql/16/bin/pg_dump -U $PG_USER -Fc $db_name" \
        | gzip -9 > "$dump_file"

    local size=$(du -h "$dump_file" | cut -f1)
    log "  $db_name backup: $size"

    cp "$dump_file" "$HOST_BACKUP_DIR/" 2>/dev/null || true
    echo "$dump_file" >&2
}

# ── WAL archive backup (for point-in-time recovery) ────
wal_backup() {
    log "Archiving WAL files..."
    local wal_dir="$BACKUP_DIR/wal_${TIMESTAMP}"
    mkdir -p "$wal_dir"

    su postgres -c "/usr/lib/postgresql/16/bin/pg_archivecleanup /var/lib/postgresql/data/pg_wal 000000010000000000000001" 2>/dev/null || true

    cp "$PG_DATA/pg_wal/"*.gz "$wal_dir/" 2>/dev/null || true
    cp "$PG_DATA/pg_wal/"*.backup "$wal_dir/" 2>/dev/null || true
    log "WAL archive complete"
}

# ── Cleanup old backups ────────────────────────────────
cleanup() {
    log "Cleaning up backups older than $RETENTION_DAYS days..."

    local count=$(find "$BACKUP_DIR" -name "*.sql.gz" -mtime +$RETENTION_DAYS | wc -l)
    find "$BACKUP_DIR" -name "*.sql.gz" -mtime +$RETENTION_DAYS -delete
    find "$HOST_BACKUP_DIR" -name "*.sql.gz" -mtime +$RETENTION_DAYS -delete 2>/dev/null || true

    log "Removed $count old backup files"
}

# ── Generate checksums ────────────────────────────────
checksum() {
    local file="$1"
    sha256sum "$file" > "${file}.sha256" 2>/dev/null
    log "SHA-256: $(cat ${file}.sha256 2>/dev/null || echo 'N/A')"
}

# ── Main ──────────────────────────────────────────────
main() {
    log "=========================================="
    log "  PixelStack Lite — Database Backup"
    log "  Type: $BACKUP_TYPE | Retention: ${RETENTION_DAYS}d"
    log "=========================================="

    case "$BACKUP_TYPE" in
        full)
            dump=$(full_backup)
            checksum "$dump"
            for db in "${DB_NAMES[@]}"; do
                database_backup "$db"
            done
            ;;
        db)
            for db in "${DB_NAMES[@]}"; do
                dump=$(database_backup "$db")
                checksum "$dump"
            done
            ;;
        wal)
            wal_backup
            ;;
        *)
            echo "Usage: $0 [full|db|wal] [retention_days]"
            exit 1
            ;;
    esac

    cleanup

    log "Backup complete!"
    log "Backups in: $BACKUP_DIR"
    log "Host copies: $HOST_BACKUP_DIR"

    # Summary
    log "Current backups:"
    ls -lh "$BACKUP_DIR"/*.sql.gz 2>/dev/null | tail -5
}

main
