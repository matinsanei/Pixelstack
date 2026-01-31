#!/bin/bash

# PostgreSQL Backup Cron Wrapper
# This script runs PostgreSQL backups periodically

set -e

# Configuration
BACKUP_DIR="${BACKUP_DIR:-/opt/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
PGHOST="${PGHOST:-postgres-primary}"
PGPORT="${PGPORT:-5432}"
PGUSER="${PGUSER:-pixelstack}"
PGPASSWORD="${PGPASSWORD:-pixelstack_secure_password_2025}"
DB_NAME="${DB_NAME:-pixelstack_db}"
INTERVAL="${INTERVAL:-3600}"  # Default 1 hour in seconds

# Function to perform backup
perform_backup() {
    # Create backup directory if it doesn't exist
    mkdir -p "$BACKUP_DIR"

    # Timestamp for backup file
    TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
    BACKUP_FILE="$BACKUP_DIR/postgres_backup_$TIMESTAMP.sql.gz"

    echo "Starting PostgreSQL backup at $(date)"
    echo "Backup file: $BACKUP_FILE"

    # Export password for pg_dump
    export PGPASSWORD="$PGPASSWORD"

    # Create backup using pg_dump
    pg_dump \
      -h "$PGHOST" \
      -p "$PGPORT" \
      -U "$PGUSER" \
      -d "$DB_NAME" \
      --no-password \
      --format=custom \
      --compress=9 \
      --verbose \
      | gzip > "$BACKUP_FILE"

    echo "Backup completed successfully"

    # Clean up old backups
    echo "Cleaning up backups older than $RETENTION_DAYS days"
    find "$BACKUP_DIR" -name "postgres_backup_*.sql.gz" -type f -mtime +$RETENTION_DAYS -delete

    echo "Backup process completed at $(date)"
}

# Main loop for periodic backups
echo "Starting periodic PostgreSQL backup service (interval: ${INTERVAL}s)"

while true; do
    perform_backup
    echo "Waiting ${INTERVAL} seconds until next backup..."
    sleep "$INTERVAL"
done