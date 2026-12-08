#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
# PostgreSQL Replica Entrypoint
# Runs pg_basebackup BEFORE postgres init if PGDATA is empty
# ═══════════════════════════════════════════════════════════════════
set -e

PGDATA="${PGDATA:-/var/lib/postgresql/data}"
PRIMARY_HOST="${POSTGRES_PRIMARY_HOST:-postgres-primary}"
PRIMARY_PORT="${POSTGRES_PRIMARY_PORT:-5432}"
REPL_USER="${POSTGRES_REPLICATION_USER:-replicator}"
REPL_PASS="${POSTGRES_REPLICATION_PASSWORD:-replicator_secure_password}"
REPLICA_SLOT="${POSTGRES_REPLICA_SLOT:-replica_slot}"

echo "🔄 PostgreSQL Replica Entrypoint starting..."
echo "📍 PGDATA: $PGDATA"
echo "📡 Primary: $PRIMARY_HOST:$PRIMARY_PORT"
echo "🎰 Replication slot: $REPLICA_SLOT"

# Check if PGDATA is empty (truly fresh)
if [ ! -f "$PGDATA/PG_VERSION" ]; then
  echo "🆕 Empty PGDATA detected. Running pg_basebackup from primary..."

  # Wait for primary to be ready
  echo "⏳ Waiting for primary to be ready..."
  until PGPASSWORD="$REPL_PASS" pg_isready -h "$PRIMARY_HOST" -p "$PRIMARY_PORT" -U "$REPL_USER"; do
    echo "  ... still waiting for primary..."
    sleep 3
  done
  echo "✅ Primary is ready!"

  # Clear PGDATA just in case
  rm -rf "${PGDATA:?}"/*

  # Run pg_basebackup with -R flag to create standby.signal and primary_conninfo
  echo "📦 Starting pg_basebackup (this may take a while)..."
  PGPASSWORD="$REPL_PASS" pg_basebackup \
    -h "$PRIMARY_HOST" \
    -p "$PRIMARY_PORT" \
    -U "$REPL_USER" \
    -D "$PGDATA" \
    -Fp \
    -Xs \
    -P \
    -R \
    --checkpoint=fast

  echo "✅ pg_basebackup complete!"
  echo "📋 Files in PGDATA:"
  ls "$PGDATA/" | grep -E "standby|recovery|postgresql.auto" || echo "  (checking standby.signal...)"

  if [ -f "$PGDATA/standby.signal" ]; then
    echo "✅ standby.signal created!"
  else
    echo "⚠️  standby.signal not found, creating manually..."
    touch "$PGDATA/standby.signal"
  fi

  # Set the correct replication slot name
  echo "primary_slot_name = '${REPLICA_SLOT}'" >> "$PGDATA/postgresql.auto.conf"
  echo "✅ Set primary_slot_name = ${REPLICA_SLOT}"

  echo "📄 postgresql.auto.conf:"
  cat "$PGDATA/postgresql.auto.conf" 2>/dev/null || echo "  (empty)"

  echo "🚀 Replica configured! Starting PostgreSQL..."
else
  echo "✅ PGDATA already has data (PG_VERSION exists)"
  echo "📋 Checking standby.signal..."
  if [ -f "$PGDATA/standby.signal" ]; then
    echo "✅ standby.signal present - already a replica"
  else
    echo "⚠️  No standby.signal - running as standalone! Attempting to reconfigure..."
    # Force re-run pg_basebackup
    echo "🔄 Re-running pg_basebackup to reconfigure as replica..."
    until PGPASSWORD="$REPL_PASS" pg_isready -h "$PRIMARY_HOST" -p "$PRIMARY_PORT" -U "$REPL_USER"; do
      echo "  ... waiting for primary..."
      sleep 3
    done
    rm -rf "${PGDATA:?}"/*
    PGPASSWORD="$REPL_PASS" pg_basebackup \
      -h "$PRIMARY_HOST" \
      -p "$PRIMARY_PORT" \
      -U "$REPL_USER" \
      -D "$PGDATA" \
      -Fp \
      -Xs \
      -P \
      -R \
      --checkpoint=fast
    echo "primary_slot_name = '${REPLICA_SLOT}'" >> "$PGDATA/postgresql.auto.conf"
    echo "✅ Replica reconfigured!"
  fi
fi

# Hand off to the real postgres entrypoint
echo "🎯 Handing off to PostgreSQL..."
exec docker-entrypoint.sh postgres -c config_file=/etc/postgresql/postgresql.conf
