#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
# PostgreSQL Replication Setup Script
# This script configures a PostgreSQL instance as a replica
# ═══════════════════════════════════════════════════════════════════

set -e

echo "🔄 Starting PostgreSQL replica setup..."

# Wait for primary to be ready
until pg_isready -h "${POSTGRES_PRIMARY_HOST}" -p "${POSTGRES_PRIMARY_PORT}" -U "${POSTGRES_REPLICATION_USER}"; do
  echo "⏳ Waiting for primary database to be ready..."
  sleep 2
done

echo "✅ Primary database is ready!"

# Check if this is not yet configured as a standby replica
if [ ! -f "$PGDATA/standby.signal" ]; then
  if [ -f "$PGDATA/PG_VERSION" ]; then
    echo "❌ Error: PGDATA ($PGDATA) is already initialized without standby.signal; refusing to delete existing data." >&2
    exit 1
  fi

  echo "🆕 Standby not configured. Setting up replication..."
  
  # Remove any existing data
  rm -rf "${PGDATA:?}"/*
  
  # Create base backup from primary using per-replica slot
  echo "📦 Creating base backup from primary..."
  PGPASSWORD="${POSTGRES_REPLICATION_PASSWORD}" pg_basebackup \
    -h "${POSTGRES_PRIMARY_HOST}" \
    -p "${POSTGRES_PRIMARY_PORT}" \
    -U "${POSTGRES_REPLICATION_USER}" \
    -S "${POSTGRES_REPLICA_SLOT:-replica_slot_1}" \
    -D "$PGDATA" \
    -Fp \
    -Xs \
    -P \
    -R
  
  echo "✅ Base backup completed!"
  
  # Create standby.signal file (for PostgreSQL 12+)
  touch "$PGDATA/standby.signal"
  
  echo "✅ Replica configured successfully!"
else
  echo "✅ Replica already configured. Skipping setup."
fi

echo "🚀 Replica is ready to start!"
