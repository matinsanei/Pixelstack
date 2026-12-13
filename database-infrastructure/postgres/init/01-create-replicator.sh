#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
# Create replication role + slot for streaming replicas.
#
# NOTE: the official postgres:16-alpine image does NOT understand the
# Bitnami-style POSTGRES_REPLICATION_USER/PASSWORD env vars, so this
# role must be created explicitly here.
# ═══════════════════════════════════════════════════════════════════
set -e

REPL_USER="${POSTGRES_REPLICATION_USER:-replicator}"
REPL_PASS="${POSTGRES_REPLICATION_PASSWORD:?POSTGRES_REPLICATION_PASSWORD must be set}"
REPLICA_SLOTS="${POSTGRES_REPLICA_SLOTS:-replica_slot replica_slot_1 replica_slot_2}"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    DO \$\$
    BEGIN
        IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${REPL_USER}') THEN
            CREATE ROLE ${REPL_USER} WITH REPLICATION LOGIN PASSWORD '${REPL_PASS}';
        ELSE
            ALTER ROLE ${REPL_USER} WITH REPLICATION LOGIN PASSWORD '${REPL_PASS}';
        END IF;
    END
    \$\$;
EOSQL

for slot in ${REPLICA_SLOTS}; do
    psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
        SELECT pg_create_physical_replication_slot('${slot}')
        WHERE NOT EXISTS (SELECT 1 FROM pg_replication_slots WHERE slot_name = '${slot}');
EOSQL
done
