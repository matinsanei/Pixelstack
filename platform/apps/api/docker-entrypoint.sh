#!/bin/sh
set -e

# ===================================================================
# PixelStack Custom API — entrypoint
# Self-heals host-owned bind mounts so the app (nodejs, uid 1001)
# never hits EACCES on the shared backup directory, then drops
# privileges and starts the server.
# ===================================================================

# 1. Shared backup directory (/opt/pixelstack/backups) is a HOST bind
#    mount owned by root. Fix ownership on EVERY start — the app runs
#    as nodejs (1001) and must be able to create timestamped subdirs.
if [ -d /opt/pixelstack/backups ] || mkdir -p /opt/pixelstack/backups 2>/dev/null; then
  chown -R 1001:1001 /opt/pixelstack/backups 2>/dev/null || true
fi

# 2. Same treatment for any other root-owned app writable dirs.
for d in /opt/pixelstack /app/generated-components; do
  [ -d "$d" ] && chown -R 1001:1001 "$d" 2>/dev/null || true
done

# 3. Wait for PostgreSQL to be ready (only if we're going to run migrations)
if [ -f /app/dist/db/migrate.js ] || [ -f /app/dist/db/init.js ]; then
  echo "Waiting for PostgreSQL to be ready..."
  export PGPASSWORD=${POSTGRES_PASSWORD:-pixelstack_secure_password_2025}
  
  # Try multiple connection methods
  for i in $(seq 1 30); do
    if psql -h postgres-primary -U ${POSTGRES_USER:-pixelstack} -d ${POSTGRES_DB:-pixelstack_db} -c "SELECT 1;" >/dev/null 2>&1; then
      echo "PostgreSQL is ready!"
      break
    elif psql -h pgbouncer -U ${POSTGRES_USER:-pixelstack} -d ${POSTGRES_DB:-pixelstack_db} -c "SELECT 1;" >/dev/null 2>&1; then
      echo "PgBouncer is ready!"
      break
    else
      if [ $i -eq 30 ]; then
        echo "Warning: PostgreSQL not ready after 30 attempts, continuing anyway..."
      else
        echo "Waiting for PostgreSQL... ($i/30)"
        sleep 2
      fi
    fi
  done
fi

# 4. Run database migrations before starting the server
echo "Running database migrations..."
MIGRATION_SUCCESS=false

if [ -f /app/dist/db/migrate.js ]; then
  echo "Attempt 1: Running /app/dist/db/migrate.js..."
  if su-exec nodejs node /app/dist/db/migrate.js; then
    echo "✓ Migration successful via migrate.js"
    MIGRATION_SUCCESS=true
  else
    echo "✗ migrate.js failed, trying init.js..."
  fi
fi

if [ "$MIGRATION_SUCCESS" = "false" ] && [ -f /app/dist/db/init.js ]; then
  echo "Attempt 2: Running /app/dist/db/init.js..."
  if su-exec nodejs node /app/dist/db/init.js; then
    echo "✓ Migration successful via init.js"
    MIGRATION_SUCCESS=true
  else
    echo "✗ init.js also failed"
  fi
fi

if [ "$MIGRATION_SUCCESS" = "false" ]; then
  echo "⚠️ Warning: Database migrations failed or skipped"
  echo "   The application will start but database features may not work correctly."
  echo "   Check database connection and migration scripts."
fi

# 5. Docker socket access for the app user (LLDAP password provisioning
#    shells `docker exec` into the lldap container). The socket is
#    root:docker-owned; join nodejs to a group with the socket's GID
#    (host GID varies, so this is resolved at RUNTIME as root).
if [ -S /var/run/docker.sock ] && [ "$(id -u)" = "0" ]; then
  SOCK_GID="$(stat -c %g /var/run/docker.sock 2>/dev/null || echo '')"
  if [ -n "$SOCK_GID" ]; then
    if ! getent group "$SOCK_GID" >/dev/null 2>&1; then
      addgroup -g "$SOCK_GID" dockersock 2>/dev/null || true
    fi
    SOCK_GROUP="$(getent group "$SOCK_GID" | cut -d: -f1)"
    if [ -n "$SOCK_GROUP" ]; then
      adduser nodejs "$SOCK_GROUP" 2>/dev/null || true
      echo "Granted nodejs docker-socket access via group $SOCK_GROUP ($SOCK_GID)"
    fi
  fi
fi

# 6. Execute command if provided, otherwise drop privileges and run the API.
if [ $# -gt 0 ]; then
  # Apply su-exec only if we are running as root and not explicitly asking for shell
  if [ "$(id -u)" = "0" ] && [ "$1" != "sh" ] && [ "$1" != "bash" ]; then
    echo "Executing custom command as nodejs..."
    exec su-exec nodejs "$@"
  else
    echo "Executing custom command..."
    exec "$@"
  fi
else
  echo "Starting PixelStack Custom API..."
  exec su-exec nodejs node dist/server.js
fi
