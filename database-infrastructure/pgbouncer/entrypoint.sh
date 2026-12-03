#!/bin/sh
# Write the PgBouncer auth_user credential at container start, then run
# PgBouncer with the hardened config. Client passwords are never stored here:
# auth_query reads SCRAM verifiers from PostgreSQL.
set -eu

: "${PGBOUNCER_AUTH_PASSWORD:?PGBOUNCER_AUTH_PASSWORD is required}"

printf '"pgbouncer_auth" "%s"\n' "$PGBOUNCER_AUTH_PASSWORD" > /tmp/userlist.txt
chmod 600 /tmp/userlist.txt

exec pgbouncer /etc/pgbouncer/pgbouncer.ini
