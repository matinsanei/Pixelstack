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

get_compose_services() {
    local services
    if ! services=$(docker compose config --services); then
        log_error "Failed to list services from the active Docker Compose project. Set COMPOSE_FILE or run from the Compose directory."
        exit 1
    fi
    printf '%s\n' "$services"
}

service_defined() {
    local target="$1"
    local defined_services="$2"
    grep -Fxq "$target" <<< "$defined_services"
}

filter_defined_services() {
    local defined_services="$1"
    shift
    local svc
    for svc in "$@"; do
        if service_defined "$svc" "$defined_services"; then
            printf '%s\n' "$svc"
        else
            log_warn "Service '$svc' is not defined in the active Compose project; skipping recreation." >&2
        fi
    done
}

parse_env_value() {
    local key="$1"
    local env_file="${2:-.env}"
    [[ -f "$env_file" ]] || return 0
    local raw
    raw=$(grep -E "^[[:space:]]*(export[[:space:]]+)?${key}=" "$env_file" | tail -n 1 | sed -E "s/^[[:space:]]*(export[[:space:]]+)?${key}=//" || true)
    [[ -z "$raw" ]] && return 0
    if [[ "$raw" =~ ^\"(.*)\"([[:space:]]*#.*)?$ ]]; then
        printf '%s' "${BASH_REMATCH[1]}"
    elif [[ "$raw" =~ ^\'(.*)\'([[:space:]]*#.*)?$ ]]; then
        printf '%s' "${BASH_REMATCH[1]}"
    else
        raw="${raw%%#*}"
        raw="${raw#"${raw%%[![:space:]]*}"}"
        raw="${raw%"${raw##*[![:space:]]}"}"
        printf '%s' "$raw"
    fi
}

rotate_postgres() {
    log_info "Rotating PostgreSQL passwords..."

    local defined_services
    defined_services=$(get_compose_services)
    mapfile -t recreate_services < <(filter_defined_services "$defined_services" pgbouncer custom-api strapi strapi-enterprise artemis-api social-rust realtime postgres-backup)

    # Generate new password
    NEW_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/")
    
    # Update password in database
    docker exec pixelstack_postgres_primary psql -U pixelstack -c "ALTER USER pixelstack WITH PASSWORD '$NEW_PASSWORD';"
    
    # Update .env file
    sed -i "s/POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$NEW_PASSWORD/" .env
    # Export so later rotations (e.g. `all`) reuse the new credential instead
    # of an old value inherited from the operator's shell.
    export POSTGRES_PASSWORD="$NEW_PASSWORD"
    
    # Recreate services that use PostgreSQL to pick up updated .env
    if [[ ${#recreate_services[@]} -gt 0 ]]; then
        POSTGRES_PASSWORD="$NEW_PASSWORD" docker compose up -d --no-deps --force-recreate "${recreate_services[@]}"
    fi
    
    log_info "PostgreSQL password rotated successfully!"
}

rotate_redis() {
    log_info "Rotating Redis password..."

    local defined_services
    defined_services=$(get_compose_services)
    if ! service_defined "redis-master" "$defined_services"; then
        log_error "Service 'redis-master' is not defined in the active Compose project. Aborting before changing Redis credentials."
        exit 1
    fi
    mapfile -t recreate_services < <(filter_defined_services "$defined_services" redis-master custom-api authelia redis-replica-1 redis-replica-2 redis-sentinel-1 redis-sentinel-2 redis-sentinel-3 realtime)
    
    CURRENT_REDIS_PASSWORD="${REDIS_PASSWORD:-$(parse_env_value REDIS_PASSWORD .env)}"
    NEW_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/")
    
    # Update live Redis configuration before modifying .env (fail fast on auth/server errors)
    if [[ -n "$CURRENT_REDIS_PASSWORD" ]]; then
        docker exec pixelstack_redis_master redis-cli -e -a "$CURRENT_REDIS_PASSWORD" CONFIG SET requirepass "$NEW_PASSWORD"
    else
        docker exec pixelstack_redis_master redis-cli -e CONFIG SET requirepass "$NEW_PASSWORD"
    fi
    
    # Update .env
    sed -i "s/REDIS_PASSWORD=.*/REDIS_PASSWORD=$NEW_PASSWORD/" .env
    export REDIS_PASSWORD="$NEW_PASSWORD"
    
    # Recreate Redis master (persists --requirepass/--masterauth from .env) and all defined Redis credential consumers
    REDIS_PASSWORD="$NEW_PASSWORD" docker compose up -d --no-deps --force-recreate "${recreate_services[@]}"
    
    log_info "Redis password rotated successfully!"
}

rotate_minio() {
    log_info "Rotating MinIO credentials..."

    local defined_services
    defined_services=$(get_compose_services)
    mapfile -t recreate_services < <(filter_defined_services "$defined_services" minio-1 minio-2 minio-3 minio-4 minio-lb)
    if [[ ${#recreate_services[@]} -eq 0 ]]; then
        log_error "No MinIO services are defined in the active Compose project. Select the MinIO Compose overlay via COMPOSE_FILE."
        exit 1
    fi

    log_warn "MinIO credential rotation requires cluster restart!"
    
    NEW_USER="admin_$(openssl rand -base64 8 | tr -d "=+/")"
    NEW_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/")
    
    # Update .env
    sed -i "s/MINIO_ROOT_USER=.*/MINIO_ROOT_USER=$NEW_USER/" .env
    sed -i "s/MINIO_ROOT_PASSWORD=.*/MINIO_ROOT_PASSWORD=$NEW_PASSWORD/" .env
    export MINIO_ROOT_USER="$NEW_USER"
    export MINIO_ROOT_PASSWORD="$NEW_PASSWORD"
    
    # Recreate MinIO cluster to pick up updated .env
    MINIO_ROOT_USER="$NEW_USER" MINIO_ROOT_PASSWORD="$NEW_PASSWORD" docker compose up -d --no-deps --force-recreate "${recreate_services[@]}"
    
    log_info "MinIO credentials rotated successfully!"
}

rotate_authelia() {
    log_info "Rotating Authelia secrets..."

    local defined_services
    defined_services=$(get_compose_services)
    if ! service_defined "authelia" "$defined_services"; then
        log_error "Service 'authelia' is not defined in the active Compose project. Select the Authelia Compose overlay via COMPOSE_FILE."
        exit 1
    fi
    
    NEW_JWT=$(openssl rand -hex 32)
    NEW_SESSION=$(openssl rand -hex 32)
    NEW_ENCRYPTION=$(openssl rand -hex 32)
    
    sed -i "s/AUTHELIA_JWT_SECRET=.*/AUTHELIA_JWT_SECRET=$NEW_JWT/" .env
    sed -i "s/AUTHELIA_SESSION_SECRET=.*/AUTHELIA_SESSION_SECRET=$NEW_SESSION/" .env
    sed -i "s/AUTHELIA_STORAGE_ENCRYPTION_KEY=.*/AUTHELIA_STORAGE_ENCRYPTION_KEY=$NEW_ENCRYPTION/" .env
    export AUTHELIA_JWT_SECRET="$NEW_JWT"
    export AUTHELIA_SESSION_SECRET="$NEW_SESSION"
    export AUTHELIA_STORAGE_ENCRYPTION_KEY="$NEW_ENCRYPTION"
    
    docker compose up -d --no-deps --force-recreate authelia
    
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
