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

    # Create backup directories
    mkdir -p /app/data/backups /app/data/wal_archive /var/lib/pixelstack-backups
    chown -R postgres:postgres /app/data/wal_archive

    # Create API tables via raw SQL (drizzle-kit removed from prod build)
    echo "Creating API tables..."
    su postgres -c "psql -d ${POSTGRES_DB:-pixelstack_db}" <<'EOSQL'
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  password_hash TEXT,
  first_name TEXT,
  last_name TEXT,
  profile_image TEXT,
  is_active BOOLEAN DEFAULT true,
  is_verified BOOLEAN DEFAULT false,
  role TEXT DEFAULT 'customer',
  metadata TEXT DEFAULT '{}',
  created_at TEXT DEFAULT now()::text,
  updated_at TEXT DEFAULT now()::text,
  last_login TEXT,
  saleor_id TEXT,
  strapi_id TEXT,
  recovery_token TEXT
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  refresh_token TEXT UNIQUE,
  device_info jsonb DEFAULT '{}'::jsonb,
  ip_address TEXT,
  user_agent TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT DEFAULT now()::text,
  last_activity TEXT DEFAULT now()::text
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);

CREATE TABLE IF NOT EXISTS addresses (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT,
  street TEXT,
  city TEXT,
  state TEXT,
  postal_code TEXT,
  country TEXT,
  is_default BOOLEAN DEFAULT false,
  created_at TEXT DEFAULT now()::text,
  updated_at TEXT DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS wallets (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  balance REAL DEFAULT 0,
  currency TEXT DEFAULT 'IRR',
  created_at TEXT DEFAULT now()::text,
  updated_at TEXT DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  wallet_id TEXT REFERENCES wallets(id),
  amount REAL DEFAULT 0,
  type TEXT,
  description TEXT,
  created_at TEXT DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT REFERENCES users(id),
  status TEXT DEFAULT 'pending',
  total REAL DEFAULT 0,
  currency TEXT DEFAULT 'IRR',
  metadata TEXT DEFAULT '{}',
  created_at TEXT DEFAULT now()::text,
  updated_at TEXT DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT,
  product_name TEXT,
  quantity INTEGER DEFAULT 1,
  price REAL DEFAULT 0,
  metadata TEXT DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS order_status_history (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  order_id TEXT REFERENCES orders(id),
  status TEXT,
  note TEXT,
  created_at TEXT DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT REFERENCES users(id),
  subject TEXT,
  message TEXT,
  status TEXT DEFAULT 'open',
  priority TEXT DEFAULT 'normal',
  created_at TEXT DEFAULT now()::text,
  updated_at TEXT DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS ticket_comments (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  ticket_id TEXT REFERENCES tickets(id),
  user_id TEXT REFERENCES users(id),
  message TEXT,
  created_at TEXT DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS ticket_attachments (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  ticket_id TEXT REFERENCES tickets(id),
  file_url TEXT,
  file_name TEXT,
  created_at TEXT DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT REFERENCES users(id),
  product_id TEXT,
  rating INTEGER DEFAULT 5,
  comment TEXT,
  is_approved BOOLEAN DEFAULT false,
  created_at TEXT DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS carts (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT REFERENCES users(id),
  session_id TEXT,
  items TEXT DEFAULT '[]',
  created_at TEXT DEFAULT now()::text,
  updated_at TEXT DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS click_events (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT,
  session_id TEXT,
  event_type TEXT,
  page_url TEXT,
  metadata TEXT DEFAULT '{}',
  created_at TEXT DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT,
  event_type TEXT,
  metadata TEXT DEFAULT '{}',
  created_at TEXT DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS product_metadata (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  product_id TEXT UNIQUE,
  metadata TEXT DEFAULT '{}',
  created_at TEXT DEFAULT now()::text,
  updated_at TEXT DEFAULT now()::text
);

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
EOSQL
    echo "API tables created."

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

# Create backup directories (always)
mkdir -p /app/data/backups /app/data/wal_archive /var/lib/pixelstack-backups
chmod 700 /app/data/backups /var/lib/pixelstack-backups

# Create log files
touch /var/log/supervisord.log /var/log/postgresql.log /var/log/redis.log \
      /var/log/minio.log /var/log/custom-api.log /var/log/strapi.log \
      /var/log/web-frontend.log /var/log/nginx.log \
      /var/log/admin-panel.log
      # /var/log/artemis-api.log /var/log/artemis-frontend.log (disabled — runs on separate server)

echo "Starting all services..."
exec /usr/bin/supervisord -c /etc/supervisord.conf &

# Wait for services to start, then show key logs
sleep 20
echo ""
echo "=========================================="
echo "  Service Status"
echo "=========================================="
/usr/bin/supervisorctl status 2>/dev/null || true

echo ""
echo "=========================================="
echo "  Strapi (last 10 lines)"
echo "=========================================="
tail -10 /var/log/strapi.log 2>/dev/null || true
tail -5 /var/log/strapi-err.log 2>/dev/null || true

echo ""
echo "=========================================="
echo "  Custom API (last 5 lines)"
echo "=========================================="
tail -5 /var/log/custom-api.log 2>/dev/null || true
tail -5 /var/log/custom-api-err.log 2>/dev/null || true

wait
