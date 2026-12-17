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

# Resolve one environment-file path for the selected Compose project. When
# COMPOSE_FILE points at an overlay outside the repo root, Compose reads the
# .env next to that file; persistence must use the same file and pass it via
# --env-file so parsing, writes and recreations agree.
ENV_FILE="${COMPOSE_ENV_FILE:-}"
ENV_FILE_EXPLICIT=0
if [[ -z "$ENV_FILE" && -n "${COMPOSE_FILE:-}" ]]; then
    local path_sep="${COMPOSE_PATH_SEPARATOR:-:}"
    first_compose="${COMPOSE_FILE%%"$path_sep"*}"
    compose_dir="$(cd "$(dirname "$first_compose")" 2>/dev/null && pwd || dirname "$first_compose")"
    ENV_FILE="${compose_dir}/.env"
    ENV_FILE_EXPLICIT=1
fi
if [[ -n "$ENV_FILE" ]]; then
    ENV_FILE_EXPLICIT=1
else
    ENV_FILE=".env"
fi

# Fix the environment source before any credentials change. If a selected file
# is missing, abort before mutation: letting Compose discover a different .env
# now and then switching to the newly created file after upsert would recreate
# services with missing values. For the default .env, create an empty 0600 file
# so Compose and upsert use the same source throughout.
if [[ ! -f "$ENV_FILE" ]]; then
    if [[ "$ENV_FILE_EXPLICIT" -eq 1 ]]; then
        log_error "Selected environment file '$ENV_FILE' does not exist. Create it with the current Compose values, or unset COMPOSE_ENV_FILE/COMPOSE_FILE, before rotating secrets."
        exit 1
    fi
    (umask 077 && : > "$ENV_FILE")
    log_warn "Created empty default environment file '$ENV_FILE' (mode 0600)."
fi

compose() {
    docker compose --env-file "$ENV_FILE" "$@"
}

upsert_env_var() {
    local key="$1"
    local value="$2"
    if [[ ! -f "$ENV_FILE" ]]; then
        (umask 077 && : > "$ENV_FILE")
    fi
    local escaped_val="${value//\\/\\\\}"
    escaped_val="${escaped_val//&/\\&}"
    escaped_val="${escaped_val//|/\\|}"
    if grep -Eq "^[[:space:]]*(export[[:space:]]+)?${key}=" "$ENV_FILE"; then
        sed -i -E "s|^([[:space:]]*(export[[:space:]]+)?)${key}=.*|\\1${key}=${escaped_val}|g" "$ENV_FILE"
    else
        printf '%s=%s\n' "$key" "$value" >> "$ENV_FILE"
    fi
}

get_compose_services() {
    local services
    if ! services=$(compose config --services); then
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

get_running_services() {
    compose ps --services --status running 2>/dev/null || true
}

filter_running_services() {
    local running_services="$1"
    shift
    local svc
    for svc in "$@"; do
        if grep -Fxq "$svc" <<< "$running_services"; then
            printf '%s\n' "$svc"
        else
            log_warn "Service '$svc' is not currently running; leaving it stopped." >&2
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
    local running_services
    running_services=$(get_running_services)
    local candidates=()
    mapfile -t candidates < <(filter_defined_services "$defined_services" pgbouncer custom-api strapi strapi-enterprise artemis-api social-rust realtime postgres-backup postgres-exporter)
    local recreate_services=()
    mapfile -t recreate_services < <(filter_running_services "$running_services" "${candidates[@]}")

    # Generate new password
    NEW_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/")
    
    # Update password in database
    docker exec pixelstack_postgres_primary psql -U pixelstack -c "ALTER USER pixelstack WITH PASSWORD '$NEW_PASSWORD';"
    
    # Update .env file
    upsert_env_var POSTGRES_PASSWORD "$NEW_PASSWORD"
    # Export so later rotations (e.g. `all`) reuse the new credential instead
    # of an old value inherited from the operator's shell.
    export POSTGRES_PASSWORD="$NEW_PASSWORD"
    
    # Recreate services that use PostgreSQL to pick up updated .env
    if [[ ${#recreate_services[@]} -gt 0 ]]; then
        compose up -d --no-deps --force-recreate "${recreate_services[@]}"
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
    local running_services
    running_services=$(get_running_services)
    local candidates=()
    mapfile -t candidates < <(filter_defined_services "$defined_services" redis-master custom-api authelia redis-replica-1 redis-replica-2 redis-sentinel-1 redis-sentinel-2 redis-sentinel-3 realtime stoat-api stoat-events redis-exporter redis-commander)
    local recreate_services=()
    mapfile -t recreate_services < <(filter_running_services "$running_services" "${candidates[@]}")

    if grep -Eq '^[[:space:]]*(export[[:space:]]+)?REVOLT__DATABASE__REDIS=' "$ENV_FILE"; then
        log_warn "Explicit REVOLT__DATABASE__REDIS is set in '$ENV_FILE'. If it points at this Redis master, update it with the new password as part of this cutover."
    fi
    
    CURRENT_REDIS_PASSWORD="${REDIS_PASSWORD:-$(parse_env_value REDIS_PASSWORD "$ENV_FILE")}"
    NEW_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/")

    # Refuse rotation if Sentinel failover promoted another node and redis-master is currently a replica
    local redis_role
    if [[ -n "$CURRENT_REDIS_PASSWORD" ]]; then
        redis_role=$(docker exec pixelstack_redis_master redis-cli -e -a "$CURRENT_REDIS_PASSWORD" ROLE | head -n 1 | tr -d '\r')
    else
        redis_role=$(docker exec pixelstack_redis_master redis-cli -e ROLE | head -n 1 | tr -d '\r')
    fi
    if [[ "$redis_role" != "master" ]]; then
        log_error "pixelstack_redis_master reports role '${redis_role:-unknown}' (failover active); aborting Redis rotation to avoid undoing Sentinel failover."
        exit 1
    fi

    # Update live Redis configuration before modifying .env (fail fast on auth/server errors)
    if [[ -n "$CURRENT_REDIS_PASSWORD" ]]; then
        docker exec pixelstack_redis_master redis-cli -e -a "$CURRENT_REDIS_PASSWORD" CONFIG SET requirepass "$NEW_PASSWORD"
    else
        docker exec pixelstack_redis_master redis-cli -e CONFIG SET requirepass "$NEW_PASSWORD"
    fi

    # Update .env
    upsert_env_var REDIS_PASSWORD "$NEW_PASSWORD"
    export REDIS_PASSWORD="$NEW_PASSWORD"
    
    # Recreate Redis master (persists --requirepass/--masterauth from .env) and all defined Redis credential consumers
    if [[ ${#recreate_services[@]} -gt 0 ]]; then
        compose up -d --no-deps --force-recreate "${recreate_services[@]}"
    else
        log_warn "No running Redis services found to recreate; the live password was changed and .env updated."
    fi
    
    log_info "Redis password rotated successfully!"
}

rotate_minio() {
    log_info "Rotating MinIO credentials..."

    local defined_services
    defined_services=$(get_compose_services)
    local running_services
    running_services=$(get_running_services)
    local candidates=()
    mapfile -t candidates < <(filter_defined_services "$defined_services" minio-1 minio-2 minio-3 minio-4 minio-lb)
    local recreate_services=()
    mapfile -t recreate_services < <(filter_running_services "$running_services" "${candidates[@]}")
    if [[ ${#recreate_services[@]} -eq 0 ]]; then
        log_error "No MinIO services are defined in the active Compose project. Select the MinIO Compose overlay via COMPOSE_FILE."
        exit 1
    fi

    log_warn "MinIO credential rotation requires cluster restart!"
    
    NEW_USER="admin_$(openssl rand -base64 8 | tr -d "=+/")"
    NEW_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/")
    
    # Update .env
    upsert_env_var MINIO_ROOT_USER "$NEW_USER"
    upsert_env_var MINIO_ROOT_PASSWORD "$NEW_PASSWORD"
    export MINIO_ROOT_USER="$NEW_USER"
    export MINIO_ROOT_PASSWORD="$NEW_PASSWORD"
    
    # Recreate MinIO cluster to pick up updated .env
    compose up -d --no-deps --force-recreate "${recreate_services[@]}"
    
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
    
    upsert_env_var AUTHELIA_JWT_SECRET "$NEW_JWT"
    upsert_env_var AUTHELIA_SESSION_SECRET "$NEW_SESSION"
    upsert_env_var AUTHELIA_STORAGE_ENCRYPTION_KEY "$NEW_ENCRYPTION"
    export AUTHELIA_JWT_SECRET="$NEW_JWT"
    export AUTHELIA_SESSION_SECRET="$NEW_SESSION"
    export AUTHELIA_STORAGE_ENCRYPTION_KEY="$NEW_ENCRYPTION"
    
    compose up -d --no-deps --force-recreate authelia
    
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
