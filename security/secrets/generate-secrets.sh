#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Secrets Generator
# Generate secure random passwords for all services
# ═══════════════════════════════════════════════════════════════════════════════

set -euo pipefail

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }

# Generate random password
generate_password() {
    local length=${1:-32}
    openssl rand -base64 48 | tr -d "=+/" | cut -c1-${length}
}

# Generate hex secret
generate_hex() {
    local length=${1:-64}
    openssl rand -hex ${length}
}

log_info "Generating secure secrets for PixelStack..."

# Create secrets directory
mkdir -p security/secrets/generated
SECRETS_FILE="security/secrets/generated/.env.secrets"

# Backup existing secrets
if [[ -f "$SECRETS_FILE" ]]; then
    log_warn "Backing up existing secrets..."
    cp "$SECRETS_FILE" "${SECRETS_FILE}.backup.$(date +%Y%m%d-%H%M%S)"
fi

# Generate new secrets
cat > "$SECRETS_FILE" << SECRETS
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Secrets
# Generated: $(date)
# ═══════════════════════════════════════════════════════════════════════════════
# WARNING: Keep this file secure! Never commit to git!
# Permissions: chmod 600 security/secrets/generated/.env.secrets
# ═══════════════════════════════════════════════════════════════════════════════

# ───────────────────────────────────────────────────────────────────────────────
# PostgreSQL
# ───────────────────────────────────────────────────────────────────────────────
POSTGRES_PASSWORD=$(generate_password 32)
POSTGRES_REPL_PASSWORD=$(generate_password 32)
SALEOR_DB_PASSWORD=$(generate_password 32)

# ───────────────────────────────────────────────────────────────────────────────
# Redis
# ───────────────────────────────────────────────────────────────────────────────
REDIS_PASSWORD=$(generate_password 32)

# ───────────────────────────────────────────────────────────────────────────────
# MinIO
# ───────────────────────────────────────────────────────────────────────────────
MINIO_ROOT_USER=admin_$(generate_password 8)
MINIO_ROOT_PASSWORD=$(generate_password 32)

# ───────────────────────────────────────────────────────────────────────────────
# Authelia
# ───────────────────────────────────────────────────────────────────────────────
AUTHELIA_JWT_SECRET=$(generate_hex 32)
AUTHELIA_SESSION_SECRET=$(generate_hex 32)
AUTHELIA_STORAGE_ENCRYPTION_KEY=$(generate_hex 32)

# ───────────────────────────────────────────────────────────────────────────────
# Strapi
# ───────────────────────────────────────────────────────────────────────────────
STRAPI_API_TOKEN=$(generate_hex 64)
STRAPI_JWT_SECRET=$(generate_password 32)
STRAPI_ADMIN_JWT_SECRET=$(generate_password 32)
STRAPI_TRANSFER_TOKEN_SALT=$(generate_password 32)
STRAPI_API_TOKEN_SALT=$(generate_password 32)

# ───────────────────────────────────────────────────────────────────────────────
# Saleor
# ───────────────────────────────────────────────────────────────────────────────
SALEOR_SECRET_KEY=$(generate_password 64)
SALEOR_ADMIN_AUTH_TOKEN=$(generate_password 32)

# ───────────────────────────────────────────────────────────────────────────────
# Grafana
# ───────────────────────────────────────────────────────────────────────────────
GRAFANA_PASSWORD=$(generate_password 24)

# ───────────────────────────────────────────────────────────────────────────────
# PgAdmin
# ───────────────────────────────────────────────────────────────────────────────
PGADMIN_PASSWORD=$(generate_password 24)

# ───────────────────────────────────────────────────────────────────────────────
# JWT Secrets (Custom API)
# ───────────────────────────────────────────────────────────────────────────────
JWT_ACCESS_SECRET=$(generate_hex 32)
JWT_REFRESH_SECRET=$(generate_hex 32)
SECRETS

# Set secure permissions
chmod 600 "$SECRETS_FILE"

log_info "Secrets generated successfully!"
echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "  Secrets File: $SECRETS_FILE"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "Next steps:"
echo "1. Review the generated secrets"
echo "2. Update your .env file with these values"
echo "3. Rotate secrets regularly (every 90 days recommended)"
echo ""
echo "To use these secrets:"
echo "  source $SECRETS_FILE"
echo "  docker compose up -d"
