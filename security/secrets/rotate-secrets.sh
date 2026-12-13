#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Secrets Rotation Script
# Safely rotate secrets with zero downtime
# ═══════════════════════════════════════════════════════════════════════════════

set -euo pipefail

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

if [[ $EUID -ne 0 ]]; then
   log_error "This script must be run as root"
   exit 1
fi

if [[ -f .env ]]; then
    set -a
    # shellcheck disable=SC1091
    source .env
    set +a
fi

SERVICE="${1:-}"

if [[ -z "$SERVICE" ]]; then
    echo "Usage: $0 <service>"
    echo ""
    echo "Available services:"
    echo "  postgres    - Rotate PostgreSQL passwords"
    echo "  redis       - Rotate Redis password"
    echo "  minio       - Rotate MinIO credentials"
    echo "  authelia    - Rotate Authelia secrets"
    echo "  all         - Rotate all secrets (requires downtime)"
    exit 1
fi

rotate_postgres() {
    log_info "Rotating PostgreSQL passwords..."
    
    # Generate new password
    NEW_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/")
    
    # Update password in database
    docker exec pixelstack_postgres_primary psql -U pixelstack -c "ALTER USER pixelstack WITH PASSWORD '$NEW_PASSWORD';"
    
    # Update .env file
    sed -i.bak "s/POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$NEW_PASSWORD/" .env
    
    # Recreate services so they pick up the updated .env password
    docker compose up -d --force-recreate custom-api strapi artemis-api
    
    log_info "PostgreSQL password rotated successfully!"
}

rotate_redis() {
    log_info "Rotating Redis password..."
    
    NEW_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/")
    
    # Update Redis configuration (auth with current password, then rewrite with new password)
    if [[ -n "${REDIS_PASSWORD:-}" ]]; then
        docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD}" pixelstack_redis_master redis-cli CONFIG SET requirepass "$NEW_PASSWORD"
    else
        docker exec pixelstack_redis_master redis-cli CONFIG SET requirepass "$NEW_PASSWORD"
    fi
    docker exec -e REDISCLI_AUTH="$NEW_PASSWORD" pixelstack_redis_master redis-cli CONFIG REWRITE
    
    # Update .env
    sed -i.bak "s/^REDIS_PASSWORD=.*/REDIS_PASSWORD=$NEW_PASSWORD/" .env
    
    # Recreate services so they pick up the updated .env password
    docker compose up -d --force-recreate custom-api authelia
    
    log_info "Redis password rotated successfully!"
}

rotate_minio() {
    log_info "Rotating MinIO credentials..."
    log_warn "MinIO credential rotation requires cluster restart!"
    
    NEW_USER="admin_$(openssl rand -base64 8 | tr -d "=+/")"
    NEW_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/")
    
    # Update .env
    sed -i.bak "s/MINIO_ROOT_USER=.*/MINIO_ROOT_USER=$NEW_USER/" .env
    sed -i.bak "s/MINIO_ROOT_PASSWORD=.*/MINIO_ROOT_PASSWORD=$NEW_PASSWORD/" .env
    
    # Recreate object storage cluster
    docker compose up -d --force-recreate rustfs-1 rustfs-2 rustfs-3 rustfs-4 rustfs-lb
    
    log_info "MinIO credentials rotated successfully!"
}

rotate_authelia() {
    log_info "Rotating Authelia secrets..."
    
    NEW_JWT=$(openssl rand -hex 32)
    NEW_SESSION=$(openssl rand -hex 32)
    NEW_ENCRYPTION=$(openssl rand -hex 32)
    
    sed -i.bak "s/AUTHELIA_JWT_SECRET=.*/AUTHELIA_JWT_SECRET=$NEW_JWT/" .env
    sed -i.bak "s/AUTHELIA_SESSION_SECRET=.*/AUTHELIA_SESSION_SECRET=$NEW_SESSION/" .env
    sed -i.bak "s/AUTHELIA_STORAGE_ENCRYPTION_KEY=.*/AUTHELIA_STORAGE_ENCRYPTION_KEY=$NEW_ENCRYPTION/" .env
    
    docker compose up -d --force-recreate authelia
    
    log_info "Authelia secrets rotated successfully!"
}

case "$SERVICE" in
    postgres)
        rotate_postgres
        ;;
    redis)
        rotate_redis
        ;;
    minio)
        rotate_minio
        ;;
    authelia)
        rotate_authelia
        ;;
    all)
        log_warn "Rotating all secrets will cause downtime!"
        read -p "Are you sure? (yes/no): " confirm
        if [[ "$confirm" == "yes" ]]; then
            rotate_postgres
            rotate_redis
            rotate_minio
            rotate_authelia
            log_info "All secrets rotated successfully!"
        else
            log_info "Rotation cancelled."
        fi
        ;;
    *)
        log_error "Unknown service: $SERVICE"
        exit 1
        ;;
esac
