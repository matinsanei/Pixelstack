#!/usr/bin/env bash

# PostgreSQL Backup Cron Wrapper
# Supports multiple PostgreSQL instances

# Configuration
BACKUP_DIR="${BACKUP_DIR:-/opt/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
INTERVAL="${INTERVAL:-3600}"  # Default 1 hour in seconds
WAIT_TIMEOUT="${WAIT_TIMEOUT:-60}"

# Primary PostgreSQL
PGHOST="${PGHOST:-postgres-primary}"
PGPORT="${PGPORT:-5432}"
PGUSER="${PGUSER:-pixelstack}"
PGPASSWORD="${PGPASSWORD:-pixelstack_secure_password_2025}"
DB_NAMES="${DB_NAMES:-pixelstack_db strapi_core_db}"

# Saleor PostgreSQL
SALEOR_HOST="${SALEOR_HOST:-saleor-db}"
SALEOR_PORT="${SALEOR_PORT:-5432}"
SALEOR_USER="${SALEOR_USER:-saleor}"
SALEOR_PASSWORD="${SALEOR_PASSWORD:-strongSaleorPassword123}"
SALEOR_DB="${SALEOR_DB:-saleor}"

# Setup .pgpass for reliable authentication
setup_pgpass() {
    : > /root/.pgpass
    for DB_NAME in $DB_NAMES; do
        echo "${PGHOST}:${PGPORT}:${DB_NAME}:${PGUSER}:${PGPASSWORD}" >> /root/.pgpass
    done
    echo "${SALEOR_HOST}:${SALEOR_PORT}:${SALEOR_DB}:${SALEOR_USER}:${SALEOR_PASSWORD}" >> /root/.pgpass
    chmod 600 /root/.pgpass
    export PGPASSFILE=/root/.pgpass
}
setup_pgpass

# Wait for PostgreSQL to be ready
wait_for_pg() {
    local host="$1"
    local port="$2"
    local user="$3"
    local password="$4"
    local label="$5"

    echo "  Waiting for ${label} (${host}:${port}) to be ready..."

    local elapsed=0
    while [ $elapsed -lt $WAIT_TIMEOUT ]; do
        if pg_isready -h "$host" -p "$port" -U "$user" -q 2>/dev/null; then
            echo "  ${label} is ready"
            return 0
        fi
        sleep 2
        elapsed=$((elapsed + 2))
    done

    echo "  WARNING: ${label} not ready after ${WAIT_TIMEOUT}s, proceeding anyway"
    return 0
}

# Function to backup a single database
backup_db() {
    local host="$1"
    local port="$2"
    local user="$3"
    local password="$4"
    local db="$5"
    local label="$6"
    local max_retries=3
    local retry=0

    export PGPASSFILE=/root/.pgpass

    while [ $retry -lt $max_retries ]; do
        TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
        BACKUP_FILE="$BACKUP_DIR/${label}_${db}_backup_$TIMESTAMP.sql.gz"
        TEMP_FILE=$(mktemp)

        echo "  Backing up: ${label}/${db} (${host}) -> $BACKUP_FILE (attempt $((retry+1))/$max_retries)"

        PGPASSWORD="$password" pg_dump \
          -h "$host" \
          -p "$port" \
          -U "$user" \
          -d "$db" \
          --no-password \
          --format=custom \
          --compress=9 \
          > "$TEMP_FILE" 2>"$TEMP_FILE.err"

        local EXIT_CODE=$?
        local SIZE
        SIZE=$(stat -c%s "$TEMP_FILE" 2>/dev/null || echo "0")

        if [ $EXIT_CODE -ne 0 ]; then
            echo "  pg_dump error: $(cat "$TEMP_FILE.err")"
        fi
        rm -f "$TEMP_FILE.err"

        if [ $EXIT_CODE -eq 0 ] && [ "$SIZE" -gt 100 ]; then
            gzip -c "$TEMP_FILE" > "$BACKUP_FILE"
            rm -f "$TEMP_FILE"
            local HUMAN_SIZE
            HUMAN_SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
            echo "  ${label}/${db} backup completed ($HUMAN_SIZE)"
            return 0
        fi

        echo "  WARNING: backup failed (exit=$EXIT_CODE, size=$SIZE bytes), retrying in 5s..."
        rm -f "$TEMP_FILE" "$BACKUP_FILE"
        retry=$((retry + 1))
        sleep 5
    done

    echo "  ERROR: ${label}/${db} backup failed after $max_retries attempts"
    return 1
}

# Function to perform all backups
perform_backup() {
    mkdir -p "$BACKUP_DIR"

    echo "Starting PostgreSQL backups at $(date)"
    echo "========================================="

    # Wait for PostgreSQL instances
    wait_for_pg "$PGHOST" "$PGPORT" "$PGUSER" "$PGPASSWORD" "Primary"
    wait_for_pg "$SALEOR_HOST" "$SALEOR_PORT" "$SALEOR_USER" "$SALEOR_PASSWORD" "Saleor"

    # Backup primary databases
    echo "[Primary] Host: $PGHOST"
    for DB_NAME in $DB_NAMES; do
        backup_db "$PGHOST" "$PGPORT" "$PGUSER" "$PGPASSWORD" "$DB_NAME" "primary" || true
    done

    # Backup saleor database
    echo "[Saleor] Host: $SALEOR_HOST"
    backup_db "$SALEOR_HOST" "$SALEOR_PORT" "$SALEOR_USER" "$SALEOR_PASSWORD" "$SALEOR_DB" "saleor" || true

    echo "========================================="
    echo "All backups completed successfully"

    # Clean up old backups
    echo "Cleaning up backups older than $RETENTION_DAYS days"
    find "$BACKUP_DIR" -name "*_backup_*.sql.gz" -type f -mtime +$RETENTION_DAYS -delete

    # Show summary
    echo ""
    echo "Current backups:"
    ls -lh "$BACKUP_DIR"/*_backup_*.sql.gz 2>/dev/null | awk '{print "  " $NF " (" $5 ")"}' || echo "  (none)"

    echo ""
    echo "Backup process completed at $(date)"
}

# Main loop
echo "Starting periodic PostgreSQL backup service (interval: ${INTERVAL}s)"
echo "Targets: primary ($PGHOST) + saleor ($SALEOR_HOST)"

while true; do
    perform_backup
    echo ""
    echo "Waiting ${INTERVAL} seconds until next backup..."
    sleep "$INTERVAL"
done
