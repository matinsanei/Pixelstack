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

load_dotenv_file() {
    local env_file="$1"
    local line key val
    [[ -f "$env_file" ]] || return 0
    while IFS= read -r line || [[ -n "$line" ]]; do
        line="${line%$'\r'}"
        [[ -z "${line//[[:space:]]/}" || "$line" =~ ^[[:space:]]*# ]] && continue
        line="${line#export }"
        [[ "$line" != *=* ]] && continue
        key="${line%%=*}"
        key="${key//[[:space:]]/}"
        val="${line#*=}"
        if [[ "$val" =~ ^\"(.*)\"([[:space:]]*#.*)?$ ]]; then
            val="${BASH_REMATCH[1]}"
        elif [[ "$val" =~ ^\'(.*)\'([[:space:]]*#.*)?$ ]]; then
            val="${BASH_REMATCH[1]}"
        else
            val="${val%%#*}"
            val="${val%"${val##*[![:space:]]}"}"
        fi
        if [[ -z "${!key+x}" ]]; then
            export "$key=$val"
        fi
    done < "$env_file"
}

load_dotenv_file .env

upsert_env_var() {
    local key="$1"
    local val="$2"
    local env_file=".env"
    touch "$env_file"
    if grep -qE "^(export[[:space:]]+)?${key}=" "$env_file"; then
        local tmp_file
        tmp_file=$(mktemp "${env_file}.tmp.XXXXXX")
        UPSERT_KEY="$key" UPSERT_VAL="$val" awk '
            BEGIN { k = ENVIRON["UPSERT_KEY"]; v = ENVIRON["UPSERT_VAL"] }
            $0 ~ ("^(export[[:space:]]+)?" k "=") {
                prefix = ($0 ~ /^export[[:space:]]+/) ? "export " : ""
                print prefix k "=" v
                next
            }
            { print }
        ' "$env_file" > "$tmp_file" && mv "$tmp_file" "$env_file"
    else
        printf '%s=%s\n' "$key" "$val" >> "$env_file"
    fi
}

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
    upsert_env_var POSTGRES_PASSWORD "$NEW_PASSWORD"
    export POSTGRES_PASSWORD="$NEW_PASSWORD"
    
    # Recreate services so they pick up the updated .env password
    docker compose up -d --force-recreate custom-api strapi artemis-api
    
    log_info "PostgreSQL password rotated successfully!"
}

rotate_redis() {
    log_info "Rotating Redis password..."
    
    NEW_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/")
    local recovery_file=".redis-rotation-recovery"
    (umask 077 && printf 'OLD_REDIS_PASSWORD=%s\nNEW_REDIS_PASSWORD=%s\n' "${REDIS_PASSWORD:-}" "$NEW_PASSWORD" > "$recovery_file")
    log_info "Saved protected Redis recovery state to $recovery_file"
    
    # Update Redis master, replicas, and sentinels in-memory before recreating containers with updated .env
    if [[ -n "${REDIS_PASSWORD:-}" ]]; then
        docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD}" pixelstack_redis_master redis-cli CONFIG SET requirepass "$NEW_PASSWORD"
        docker exec -e REDISCLI_AUTH="$NEW_PASSWORD" pixelstack_redis_master redis-cli CONFIG SET masterauth "$NEW_PASSWORD"
    else
        docker exec pixelstack_redis_master redis-cli CONFIG SET requirepass "$NEW_PASSWORD"
        docker exec -e REDISCLI_AUTH="$NEW_PASSWORD" pixelstack_redis_master redis-cli CONFIG SET masterauth "$NEW_PASSWORD"
    fi

    for replica in pixelstack_redis_replica_1 pixelstack_redis_replica_2; do
        if docker ps --format '{{.Names}}' | grep -qx "$replica"; then
            if [[ -n "${REDIS_PASSWORD:-}" ]]; then
                docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD}" "$replica" redis-cli CONFIG SET masterauth "$NEW_PASSWORD"
                docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD}" "$replica" redis-cli CONFIG SET requirepass "$NEW_PASSWORD"
            else
                docker exec "$replica" redis-cli CONFIG SET masterauth "$NEW_PASSWORD"
                docker exec "$replica" redis-cli CONFIG SET requirepass "$NEW_PASSWORD"
            fi
        fi
    done

    for sentinel in pixelstack_redis_sentinel_1 pixelstack_redis_sentinel_2 pixelstack_redis_sentinel_3; do
        if docker ps --format '{{.Names}}' | grep -qx "$sentinel"; then
            docker exec "$sentinel" redis-cli -p 26379 SENTINEL SET mymaster auth-pass "$NEW_PASSWORD"
        fi
    done
    
    # Update .env and export so docker compose picks up the new password
    upsert_env_var REDIS_PASSWORD "$NEW_PASSWORD"
    export REDIS_PASSWORD="$NEW_PASSWORD"
    
    # Recreate Redis (since CLI-arg Redis containers do not persist via CONFIG REWRITE) and dependent services
    local compose_services
    compose_services=$(docker compose config --services 2>/dev/null || true)
    local recreate_targets=(redis-master custom-api authelia)
    for svc in redis-replica-1 redis-replica-2 redis-sentinel-1 redis-sentinel-2 redis-sentinel-3; do
        if grep -qx "$svc" <<< "$compose_services"; then
            recreate_targets+=("$svc")
        fi
    done
    docker compose up -d --force-recreate "${recreate_targets[@]}"
    rm -f "$recovery_file"
    
    log_info "Redis password rotated successfully!"
}

rotate_minio() {
    log_info "Rotating MinIO credentials..."
    log_warn "MinIO credential rotation requires cluster restart!"
    
    NEW_USER="admin_$(openssl rand -base64 8 | tr -d "=+/")"
    NEW_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/")
    
    # Update .env
    upsert_env_var MINIO_ROOT_USER "$NEW_USER"
    upsert_env_var MINIO_ROOT_PASSWORD "$NEW_PASSWORD"
    export MINIO_ROOT_USER="$NEW_USER"
    export MINIO_ROOT_PASSWORD="$NEW_PASSWORD"
    
    # Recreate object storage cluster and credential consumers
    local compose_services
    compose_services=$(docker compose config --services 2>/dev/null || true)
    local recreate_targets=(rustfs-1 rustfs-2 rustfs-3 rustfs-4 rustfs-lb)
    for svc in custom-api saleor-api saleor-rust saleor-worker; do
        if grep -qx "$svc" <<< "$compose_services"; then
            recreate_targets+=("$svc")
        fi
    done
    docker compose up -d --force-recreate "${recreate_targets[@]}"
    
    log_info "MinIO credentials rotated successfully!"
}

rotate_authelia() {
    log_info "Rotating Authelia secrets..."
    
    NEW_JWT=$(openssl rand -hex 32)
    NEW_SESSION=$(openssl rand -hex 32)
    NEW_ENCRYPTION=$(openssl rand -hex 32)
    
    upsert_env_var AUTHELIA_JWT_SECRET "$NEW_JWT"
    upsert_env_var AUTHELIA_SESSION_SECRET "$NEW_SESSION"
    upsert_env_var AUTHELIA_STORAGE_ENCRYPTION_KEY "$NEW_ENCRYPTION"
    export AUTHELIA_JWT_SECRET="$NEW_JWT"
    export AUTHELIA_SESSION_SECRET="$NEW_SESSION"
    export AUTHELIA_STORAGE_ENCRYPTION_KEY="$NEW_ENCRYPTION"
    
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
