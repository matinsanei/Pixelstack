#!/bin/bash
# ============================================================
# PixelStack Lite — Database Restore
# Usage: ./restore.sh <backup_file.sql.gz> [target_db]
# ============================================================
set -euo pipefail

BACKUP_DIR="/app/data/backups"
PG_USER="${POSTGRES_USER:-pixelstack}"
PG_PASS="${POSTGRES_PASSWORD:-pixelstack}"
HOST_BACKUP_DIR="${HOST_BACKUP_DIR:-/var/lib/pixelstack-backups}"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >&2; }

usage() {
    echo "Usage: $0 <backup_file.sql.gz|list|verify> [target_db]"
    echo ""
    echo "Commands:"
    echo "  <file.sql.gz>    Restore from a backup file"
    echo "  list             List available backups"
    echo "  verify           Verify backup integrity"
    echo ""
    echo "Examples:"
    echo "  $0 list"
    echo "  $0 /app/data/backups/full_20260720_150000.sql.gz"
    echo "  $0 /app/data/backups/pixelstack_db_20260720_150000.sql.gz pixelstack_db"
    exit 1
}

# ── List backups ──────────────────────────────────────
list_backups() {
    log "Available backups:"
    echo ""
    echo "=== Container backups ($BACKUP_DIR) ==="
    ls -lh "$BACKUP_DIR"/*.sql.gz 2>/dev/null || echo "  No backups found"
    echo ""
    echo "=== Host backups ($HOST_BACKUP_DIR) ==="
    ls -lh "$HOST_BACKUP_DIR"/*.sql.gz 2>/dev/null || echo "  No host backups found"
}

# ── Verify backup integrity ───────────────────────────
verify_backup() {
    local file="$1"

    if [ ! -f "$file" ]; then
        log "ERROR: Backup file not found: $file"
        exit 1
    fi

    log "Verifying backup: $file"

    # Check gzip integrity
    if gzip -t "$file" 2>/dev/null; then
        log "  Gzip integrity: OK"
    else
        log "  ERROR: Gzip integrity FAILED"
        exit 1
    fi

    # Check SHA-256 if checksum exists
    if [ -f "${file}.sha256" ]; then
        if sha256sum -c "${file}.sha256" 2>/dev/null; then
            log "  SHA-256 checksum: OK"
        else
            log "  WARNING: SHA-256 checksum MISMATCH"
        fi
    fi

    # Check if it's a valid SQL dump
    local first_line=$(zcat "$file" 2>/dev/null | head -1)
    if echo "$first_line" | grep -q "PostgreSQL database cluster dump\|PGDMP\|--"; then
        log "  SQL format: OK"
    else
        log "  WARNING: Could not verify SQL format"
    fi

    local size=$(du -h "$file" | cut -f1)
    log "  Size: $size"
    log "Verification complete"
}

# ── Restore from backup ────────────────────────────────
restore_backup() {
    local file="$1"
    local target_db="$2"

    if [ ! -f "$file" ]; then
        log "ERROR: Backup file not found: $file"
        exit 1
    fi

    log "=========================================="
    log "  RESTORING DATABASE"
    log "  File: $file"
    log "  Target: ${target_db:-ALL}"
    log "=========================================="

    # Verify first
    verify_backup "$file"

    echo ""
    read -p "⚠️  This will OVERWRITE the current database. Continue? (yes/no): " confirm
    if [ "$confirm" != "yes" ]; then
        log "Restore cancelled"
        exit 0
    fi

    # Create safety backup before restore
    log "Creating safety backup before restore..."
    local safety="$BACKUP_DIR/pre_restore_$(date +%Y%m%d_%H%M%S).sql.gz"
    PGPASSWORD="$PG_PASS" su postgres -c "PGPASSWORD='$PG_PASS' /usr/lib/postgresql/16/bin/pg_dumpall -U $PG_USER" | gzip -9 > "$safety"
    log "Safety backup: $safety"

    # Determine backup type
    if file "$file" | grep -q "gzip"; then
        # Check if it's a custom format (pg_dump -Fc) or plain SQL
        local header=$(zcat "$file" 2>/dev/null | head -c 5 | xxd | head -1)

        if echo "$header" | grep -q "1f8b"; then
            # Plain SQL gzipped
            log "Restoring plain SQL backup..."

            if [ -n "$target_db" ]; then
                # Restore specific database
                log "Dropping and recreating $target_db..."
                su postgres -c "PGPASSWORD='$PG_PASS' psql -c \"DROP DATABASE IF EXISTS $target_db;\""
                su postgres -c "PGPASSWORD='$PG_PASS' psql -c \"CREATE DATABASE $target_db OWNER $PG_USER;\""
                zcat "$file" | su postgres -c "PGPASSWORD='$PG_PASS' psql -U $PG_USER -d $target_db" 2>/dev/null || true
            else
                # Full restore (pg_dumpall)
                log "Restoring all databases..."
                zcat "$file" | su postgres -c "PGPASSWORD='$PG_PASS' psql -U $PG_USER" 2>/dev/null || true
            fi
        else
            # Custom format (pg_dump -Fc)
            log "Restoring custom format backup..."
            local db_name="${target_db:-pixelstack_db}"
            su postgres -c "PGPASSWORD='$PG_PASS' pg_restore -U $PG_USER -d $db_name --clean --if-exists $file" 2>/dev/null || true
        fi
    else
        log "Restoring plain SQL backup..."
        if [ -n "$target_db" ]; then
            su postgres -c "PGPASSWORD='$PG_PASS' psql -c \"DROP DATABASE IF EXISTS $target_db;\""
            su postgres -c "PGPASSWORD='$PG_PASS' psql -c \"CREATE DATABASE $target_db OWNER $PG_USER;\""
            su postgres -c "PGPASSWORD='$PG_PASS' psql -U $PG_USER -d $target_db < $file" 2>/dev/null || true
        else
            su postgres -c "PGPASSWORD='$PG_PASS' psql -U $PG_USER < $file" 2>/dev/null || true
        fi
    fi

    log "Restore complete!"
    log "Restart services to apply changes."
}

# ── Main ──────────────────────────────────────────────
case "${1:-}" in
    list)
        list_backups
        ;;
    verify)
        verify_backup "${2:-}"
        ;;
    ""|help|-h|--help)
        usage
        ;;
    *)
        restore_backup "$1" "${2:-}"
        ;;
esac
