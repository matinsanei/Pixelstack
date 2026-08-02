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
REPL_PASS="${POSTGRES_REPLICATION_PASSWORD:-replicator_secure_password}"
REPLICA_SLOT="${POSTGRES_REPLICA_SLOT:-replica_slot}"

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

    SELECT pg_create_physical_replication_slot('${REPLICA_SLOT}')
    WHERE NOT EXISTS (SELECT 1 FROM pg_replication_slots WHERE slot_name = '${REPLICA_SLOT}');
EOSQL
