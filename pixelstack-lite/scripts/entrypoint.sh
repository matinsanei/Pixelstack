#!/bin/bash
set -e

echo "=========================================="
echo "     PixelStack Lite — Starting Up"
echo "=========================================="

# Load .env if present
if [ -f /app/.env ]; then
    set -a
    source /app/.env
    set +a
    echo "Loaded .env"
fi

# Initialize PostgreSQL (first run)
PG_DATA="/var/lib/postgresql/data"
if [ ! -f "$PG_DATA/PG_VERSION" ]; then
    echo "Initializing PostgreSQL..."
    chown -R postgres:postgres "$PG_DATA"
    su postgres -c "/usr/lib/postgresql/16/bin/initdb -D $PG_DATA --encoding=UTF8 --auth-local=trust --auth-host=trust"

    # Copy our pg_hba.conf
    cp /app/config/pg_hba.conf "$PG_DATA/pg_hba.conf"
    chown postgres:postgres "$PG_DATA/pg_hba.conf"

    # Start PG temporarily for DB creation
    su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $PG_DATA start -w -t 30"

    # Create databases
    su postgres -c "psql -c \"CREATE USER ${POSTGRES_USER:-pixelstack} WITH PASSWORD '${POSTGRES_PASSWORD:-pixelstack}' SUPERUSER;\""
    su postgres -c "psql -c \"CREATE DATABASE ${POSTGRES_DB:-pixelstack_db} OWNER ${POSTGRES_USER:-pixelstack};\""
    su postgres -c "psql -c \"CREATE DATABASE ${STRAPI_DB_NAME:-strapi_core_db} OWNER ${POSTGRES_USER:-pixelstack};\""

    # Push API schema to PostgreSQL
    echo "Pushing API schema to PostgreSQL..."
    cd /app && npx drizzle-kit push --config packages/api/drizzle.config.ts 2>&1 || echo "Schema push will retry on startup"

    # Initialize Strapi database
    echo "Initializing Strapi database..."
    cd /app/packages/cms && node -e "
      const { execSync } = require('child_process');
      try {
        execSync('npm run strapi content-types:sync -- --force', { stdio: 'inherit' });
        console.log('Strapi content types synced');
      } catch (err) {
        console.log('Strapi will sync on startup');
      }
    " 2>&1 || echo "Strapi initialization will happen on startup"

    # Check if first-time setup is needed
    echo "Setting up first-time setup flag..."
    su postgres -c "psql -d pixelstack_db -c \"
      CREATE TABLE IF NOT EXISTS system_config (
        id SERIAL PRIMARY KEY,
        key VARCHAR(255) UNIQUE NOT NULL,
        value TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
      
      INSERT INTO system_config (key, value) 
      VALUES ('first_time_setup', 'true')
      ON CONFLICT (key) DO UPDATE SET value = 'true';
    \"" || echo "Failed to set first-time setup flag"

    # Create welcome page for first-time setup
    echo "Creating welcome page..."
    cd /app && node scripts/create-welcome-page.js create 2>&1 || echo "Welcome page creation failed"

    su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $PG_DATA stop -w -t 30"
fi

# Ensure correct ownership
chown -R postgres:postgres "$PG_DATA"
chown -R postgres:postgres /var/run/postgresql

# Create MinIO data directory
mkdir -p /app/data/minio

# Create log files
touch /var/log/supervisord.log /var/log/postgresql.log /var/log/redis.log \
      /var/log/minio.log /var/log/custom-api.log /var/log/strapi.log \
      /var/log/artemis-api.log /var/log/web-frontend.log /var/log/nginx.log \
      /var/log/admin-panel.log /var/log/artemis-frontend.log

echo "Starting all services..."
exec /usr/bin/supervisord -c /etc/supervisord.conf
