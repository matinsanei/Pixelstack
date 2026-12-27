#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Configuration Manager
# Configuration Management, Environments and Secret Management
# ═══════════════════════════════════════════════════════════════════════════════

set -e

readonly SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly PROJECT_ROOT="$(cd "${SCRIPT_DIR}/../../" && pwd)"
readonly CONFIG_DIR="${SCRIPT_DIR}/../config"
readonly ENV_DIR="${CONFIG_DIR}/environments"

# Colors
readonly GREEN='\033[0;32m'
readonly YELLOW='\033[1;33m'
readonly RED='\033[0;31m'
readonly CYAN='\033[0;36m'
readonly NC='\033[0m'

# Create directories
mkdir -p "${CONFIG_DIR}" "${ENV_DIR}"

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1" >&2; }

# ══════════════════════════════════════════════════════════════════════════════
# Environment Detection
# ══════════════════════════════════════════════════════════════════════════════

detect_environment() {
    local env="${ENVIRONMENT:-}"
    
    # Auto-detect environment
    if [[ -z "${env}" ]]; then
        # Check current kubectl context
        local context=$(kubectl config current-context 2>/dev/null || echo "")
        
        if [[ "${context}" =~ "prod" ]] || [[ "${context}" =~ "production" ]]; then
            env="production"
        elif [[ "${context}" =~ "stag" ]]; then
            env="staging"
        elif [[ "${context}" =~ "dev" ]] || [[ "${context}" =~ "minikube" ]] || [[ "${context}" =~ "kind" ]]; then
            env="development"
        else
            env="development"
        fi
    fi
    
    echo "${env}"
}

# ══════════════════════════════════════════════════════════════════════════════
# Generate Strong Passwords
# ══════════════════════════════════════════════════════════════════════════════

generate_password() {
    local length="${1:-32}"
    LC_ALL=C tr -dc 'a-zA-Z0-9_-' < /dev/urandom | head -c "${length}"
}

generate_secret_key() {
    openssl rand -hex 32
}

declare -gA ENV_MAP=()

# Safely parse KEY=VALUE pairs from an env file without executing shell code
load_env_file() {
    local _load_env_file="$1"
    local _raw_mode="${2:-0}"
    local _load_env_line _load_env_key _load_env_value
    local _i _ch _in_single _in_double _escaped _len
    ENV_MAP=()
    while IFS= read -r _load_env_line || [[ -n "${_load_env_line}" ]]; do
        _load_env_line="${_load_env_line%$'\r'}"
        [[ -z "${_load_env_line}" || "${_load_env_line}" =~ ^[[:space:]]*# ]] && continue
        if [[ "${_raw_mode}" -eq 1 ]]; then
            if [[ "${_load_env_line}" =~ ^([A-Za-z_][A-Za-z0-9_]*)=(.*)$ ]]; then
                ENV_MAP["${BASH_REMATCH[1]}"]="${BASH_REMATCH[2]}"
            fi
            continue
        fi
        if [[ "${_load_env_line}" =~ ^[[:space:]]*export[[:space:]]+(.*) ]]; then
            _load_env_line="${BASH_REMATCH[1]}"
        fi
        if [[ "${_load_env_line}" =~ ^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*)=(.*)$ ]]; then
            _load_env_key="${BASH_REMATCH[1]}"
            _load_env_value="${BASH_REMATCH[2]}"

            # Trim leading whitespace before inspecting quotes/comments
            _load_env_value="${_load_env_value#"${_load_env_value%%[![:space:]]*}"}"

            # Strip trailing comments that begin outside single/double quotes
            _in_single=0
            _in_double=0
            _escaped=0
            _len=${#_load_env_value}
            for ((_i = 0; _i < _len; _i++)); do
                _ch="${_load_env_value:_i:1}"
                if [[ ${_in_single} -eq 1 ]]; then
                    if [[ "${_ch}" == "'" ]]; then
                        _in_single=0
                    fi
                elif [[ ${_in_double} -eq 1 ]]; then
                    if [[ ${_escaped} -eq 1 ]]; then
                        _escaped=0
                    elif [[ "${_ch}" == '\' ]]; then
                        _escaped=1
                    elif [[ "${_ch}" == '"' ]]; then
                        _in_double=0
                    fi
                else
                    if [[ ${_escaped} -eq 1 ]]; then
                        _escaped=0
                    elif [[ "${_ch}" == '\' ]]; then
                        _escaped=1
                    elif [[ "${_ch}" == "'" ]]; then
                        _in_single=1
                    elif [[ "${_ch}" == '"' ]]; then
                        _in_double=1
                    elif [[ "${_ch}" == '#' ]] && { [[ ${_i} -eq 0 ]] || [[ "${_load_env_value:_i-1:1}" =~ [[:space:]] ]]; }; then
                        _load_env_value="${_load_env_value:0:_i}"
                        break
                    fi
                fi
            done

            # Trim trailing whitespace before stripping outer quotes
            _load_env_value="${_load_env_value%"${_load_env_value##*[![:space:]]}"}"

            if [[ "${_load_env_value}" =~ ^\"(.*)\"$ ]]; then
                local _raw="${BASH_REMATCH[1]}"
                local _decoded="" _j=0 _c="" _n=""
                while [[ ${_j} -lt ${#_raw} ]]; do
                    _c="${_raw:_j:1}"
                    if [[ "${_c}" == '\' ]] && [[ $((_j + 1)) -lt ${#_raw} ]]; then
                        _n="${_raw:_j+1:1}"
                        if [[ "${_n}" == '"' || "${_n}" == '\' || "${_n}" == '$' || "${_n}" == '`' ]]; then
                            _decoded+="${_n}"
                            _j=$((_j + 2))
                            continue
                        fi
                    fi
                    _decoded+="${_c}"
                    _j=$((_j + 1))
                done
                _load_env_value="${_decoded}"
            elif [[ "${_load_env_value}" =~ ^\'(.*)\'$ ]]; then
                _load_env_value="${BASH_REMATCH[1]}"
            else
                local _raw="${_load_env_value}"
                local _decoded="" _j=0 _c=""
                while [[ ${_j} -lt ${#_raw} ]]; do
                    _c="${_raw:_j:1}"
                    if [[ "${_c}" == '\' ]] && [[ $((_j + 1)) -lt ${#_raw} ]]; then
                        _decoded+="${_raw:_j+1:1}"
                        _j=$((_j + 2))
                        continue
                    fi
                    _decoded+="${_c}"
                    _j=$((_j + 1))
                done
                _load_env_value="${_decoded}"
            fi
            ENV_MAP["${_load_env_key}"]="${_load_env_value}"
        fi
    done < "${_load_env_file}"
}

# ══════════════════════════════════════════════════════════════════════════════
# Create .env File for Specific Environment
# ══════════════════════════════════════════════════════════════════════════════

create_env_file() {
    local environment="$1"
    local env_file="${ENV_DIR}/${environment}.env"
    local central_env="${PROJECT_ROOT}/.env"
    
    log_info "Creating environment file for: ${environment}"
    
    # Check if central .env exists
    if [[ ! -f "${central_env}" ]]; then
        log_error "Central .env file not found: ${central_env}"
        log_error "Please create .env file in project root first"
        return 1
    fi
    
    # Load central environment
    log_info "Loading values from central .env: ${central_env}"
    load_env_file "${central_env}"
    
    # Load RSA Private Key from file if exists  
    local rsa_key_file="${PROJECT_ROOT}/private_key.pem"
    if [[ -f "${rsa_key_file}" ]]; then
        log_info "Loading RSA private key from: ${rsa_key_file}"
        # Read key as-is (will be multi-line in the generated env file)
        RSA_PRIVATE_KEY=$(cat "${rsa_key_file}")
    fi
    
    # If file exists, create backup
    if [[ -f "${env_file}" ]]; then
        local backup="${env_file}.backup.$(date +%Y%m%d-%H%M%S)"
        cp "${env_file}" "${backup}"
        log_warn "Backup created: ${backup}"
    fi
    
    cat > "${env_file}" <<EOF
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Kubernetes Environment Configuration
# Environment: ${environment}
# Generated: $(date -u +%Y-%m-%dT%H:%M:%SZ)
# Source: Loaded from ${central_env}
# ═══════════════════════════════════════════════════════════════════════════════

# ───────────────────────────────────────────────────────────────────────────────
# Runtime Environment
# ───────────────────────────────────────────────────────────────────────────────
NODE_ENV=${ENV_MAP[NODE_ENV]:-${NODE_ENV:-production}}
ENVIRONMENT=${environment}

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
POSTGRES_USER=${ENV_MAP[STRAPI_DB_USERNAME]:-${STRAPI_DB_USERNAME:-pixelstack}}
POSTGRES_PASSWORD=${ENV_MAP[STRAPI_DB_PASSWORD]:-${STRAPI_DB_PASSWORD:-pixelstack_secure_password_2025}}
POSTGRES_DB=${ENV_MAP[STRAPI_DB_NAME]:-${STRAPI_DB_NAME:-pixelstack_db}}
POSTGRES_HOST=${ENV_MAP[STRAPI_DB_HOST]:-${STRAPI_DB_HOST:-postgres-primary}}
POSTGRES_PORT=${ENV_MAP[STRAPI_DB_PORT]:-${STRAPI_DB_PORT:-5432}}

# PostgreSQL Replication (generate only if not exists)
POSTGRES_REPL_USER=replicator
POSTGRES_REPL_PASSWORD=${ENV_MAP[POSTGRES_REPL_PASSWORD]:-${POSTGRES_REPL_PASSWORD:-$(generate_password 32)}}

SALEOR_DB_PASSWORD=${ENV_MAP[SALEOR_DB_PASSWORD]:-${SALEOR_DB_PASSWORD:-strongSaleorPassword123}}

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
REDIS_PASSWORD=${ENV_MAP[REDIS_PASSWORD]:-${REDIS_PASSWORD:-redis_secure_password_2025}}
REDIS_COMMANDER_PASSWORD=${REDIS_COMMANDER_PASSWORD:-$(generate_password 20)}
REDIS_HOST=${ENV_MAP[REDIS_HOST]:-${REDIS_HOST:-redis-master}}
REDIS_PORT=${ENV_MAP[REDIS_PORT]:-${REDIS_PORT:-6379}}
REDIS_MAX_CONNECTIONS=${ENV_MAP[REDIS_MAX_CONNECTIONS]:-${REDIS_MAX_CONNECTIONS:-1000}}
REDIS_CACHE_TTL=${ENV_MAP[REDIS_CACHE_TTL]:-${REDIS_CACHE_TTL:-3600}}

REDIS_SENTINEL_MASTER_NAME=${ENV_MAP[REDIS_SENTINEL_MASTER_NAME]:-${REDIS_SENTINEL_MASTER_NAME:-mymaster}}
REDIS_SENTINEL_HOSTS=${ENV_MAP[REDIS_SENTINEL_HOSTS]:-${REDIS_SENTINEL_HOSTS:-redis-sentinel-1:26379,redis-sentinel-2:26379,redis-sentinel-3:26379}}

# ───────────────────────────────────────────────────────────────────────────────
# MinIO Object Storage (generate if not in central .env)
# ───────────────────────────────────────────────────────────────────────────────
MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=${ENV_MAP[MINIO_ROOT_PASSWORD]:-${MINIO_ROOT_PASSWORD:-$(generate_password 32)}}
MINIO_ENDPOINT=${ENV_MAP[INTERNAL_MEDIA_URL]:-${INTERNAL_MEDIA_URL:-http://minio-lb:9000}}

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
JWT_SECRET=${ENV_MAP[JWT_SECRET]:-${JWT_SECRET:-your-jwt-secret-here}}
JWT_ACCESS_SECRET=${ENV_MAP[JWT_ACCESS_SECRET]:-${JWT_ACCESS_SECRET:-super_secret_access_key}}
JWT_REFRESH_SECRET=${ENV_MAP[JWT_REFRESH_SECRET]:-${JWT_REFRESH_SECRET:-super_secret_refresh_key}}
API_TOKEN_SALT=${ENV_MAP[API_TOKEN_SALT]:-${API_TOKEN_SALT:-$(generate_secret_key)}}

STRAPI_ADMIN_JWT_SECRET=${ENV_MAP[STRAPI_ADMIN_JWT_SECRET]:-${STRAPI_ADMIN_JWT_SECRET:-your-admin-jwt-secret-key-here}}
STRAPI_API_TOKEN_SALT=${ENV_MAP[STRAPI_API_TOKEN_SALT]:-${STRAPI_API_TOKEN_SALT:-your-api-token-salt-here}}
STRAPI_JWT_SECRET=${ENV_MAP[STRAPI_JWT_SECRET]:-${STRAPI_JWT_SECRET:-your-jwt-secret-key-here}}
STRAPI_TRANSFER_TOKEN_SALT=${ENV_MAP[STRAPI_TRANSFER_TOKEN_SALT]:-${STRAPI_TRANSFER_TOKEN_SALT:-$(generate_secret_key)}}
STRAPI_API_TOKEN=${ENV_MAP[STRAPI_API_TOKEN]:-${STRAPI_API_TOKEN:-$(generate_secret_key)$(generate_secret_key)}}

SALEOR_SECRET_KEY=${ENV_MAP[SALEOR_SECRET_KEY]:-${SALEOR_SECRET_KEY:-your-very-long-secret-key-here}}
# Note: RSA_PRIVATE_KEY is multiline - handled specially in Secret creation
#    Saleor Dashboard > Configuration > Apps > Create App > Generate Token
SALEOR_ADMIN_AUTH_TOKEN=${ENV_MAP[SALEOR_ADMIN_AUTH_TOKEN]:-${SALEOR_ADMIN_AUTH_TOKEN:-dummy_token_for_now}}

CLICKHOUSE_USER=pixelstack
CLICKHOUSE_PASSWORD=${ENV_MAP[CLICKHOUSE_PASSWORD]:-${CLICKHOUSE_PASSWORD:-$(generate_password 32)}}
CLICKHOUSE_DB=pixelstack_analytics

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
DOMAIN_NAME=${ENV_MAP[DOMAIN_NAME]:-${DOMAIN_NAME:-pixelstack.cloud}}

API_BASE_URL=${ENV_MAP[API_BASE_URL]:-${API_BASE_URL:-http://custom-api:3000}}
SALEOR_API_URL=${ENV_MAP[SALEOR_API_URL]:-${SALEOR_API_URL:-http://saleor-api:8000/graphql/}}
STRAPI_API_URL=${ENV_MAP[STRAPI_API_URL]:-${STRAPI_API_URL:-http://strapi-enterprise:1337}}

NEXT_PUBLIC_API_URL=${ENV_MAP[NEXT_PUBLIC_API_URL]:-${NEXT_PUBLIC_API_URL:-http://api.pixelstack.cloud}}
NEXT_PUBLIC_MEDIA_URL=${ENV_MAP[NEXT_PUBLIC_MEDIA_URL]:-${NEXT_PUBLIC_MEDIA_URL:-http://media.pixelstack.cloud}}
NEXT_PUBLIC_STRAPI_API_URL=${ENV_MAP[NEXT_PUBLIC_STRAPI_API_URL]:-${NEXT_PUBLIC_STRAPI_API_URL:-http://cms.pixelstack.cloud}}
NEXT_PUBLIC_SALEOR_URL=${ENV_MAP[NEXT_PUBLIC_SALEOR_URL]:-${NEXT_PUBLIC_SALEOR_URL:-http://api-saleor.pixelstack.cloud/graphql/}}

INTERNAL_MEDIA_URL=${ENV_MAP[INTERNAL_MEDIA_URL]:-${INTERNAL_MEDIA_URL:-http://minio-lb:9000}}

VITE_API_URL=${ENV_MAP[VITE_API_URL]:-${VITE_API_URL:-http://api-saleor.pixelstack.cloud/graphql/}}
VITE_ADMIN_API_URL=${ENV_MAP[VITE_ADMIN_API_URL]:-${VITE_ADMIN_API_URL:-http://api.pixelstack.cloud/api}}
VITE_SALEOR_API_URL=${ENV_MAP[VITE_SALEOR_API_URL]:-${VITE_SALEOR_API_URL:-http://api.pixelstack.cloud/graphql/}}
CUSTOM_API_URL=http://custom-api:4000

# Artemis URLs
ARTEMIS_API_URL=http://artemis-api:5000

# ───────────────────────────────────────────────────────────────────────────────
# Monitoring & Observability
# ───────────────────────────────────────────────────────────────────────────────
GRAFANA_USER=admin
GRAFANA_PASSWORD=${ENV_MAP[GRAFANA_PASSWORD]:-${GRAFANA_PASSWORD:-$(generate_password 20)}}
PGADMIN_EMAIL=admin@pixelstack.com
PGADMIN_PASSWORD=${ENV_MAP[PGADMIN_PASSWORD]:-${PGADMIN_PASSWORD:-$(generate_password 20)}}

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
NODE_OPTIONS=${ENV_MAP[NODE_OPTIONS]:-${NODE_OPTIONS:---max-old-space-size=4096}}
UV_THREADPOOL_SIZE=${ENV_MAP[UV_THREADPOOL_SIZE]:-${UV_THREADPOOL_SIZE:-128}}

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
SMS_API_KEY=${ENV_MAP[SMS_API_KEY]:-${SMS_API_KEY:-YOUR_SMS_API_KEY_HERE}}
SMS_SENDER_NUMBER=${ENV_MAP[SMS_SENDER_NUMBER]:-${SMS_SENDER_NUMBER:-YOUR_SENDER_NUMBER_HERE}}

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
DEFAULT_FROM_EMAIL=${ENV_MAP[DEFAULT_FROM_EMAIL]:-${DEFAULT_FROM_EMAIL:-noreply@pixelstack.cloud}}
EMAIL_URL=smtp://mailpit:1025

EOF

    log_info ".env file created: ${env_file}"
    log_warn "⚠️  Warning: This file contains sensitive information!"
    log_warn "⚠️  Please add this file to .gitignore"
    
    # Create .gitignore if it doesn't exist
    if [[ ! -f "${ENV_DIR}/.gitignore" ]]; then
        echo "*.env" > "${ENV_DIR}/.gitignore"
        echo "*.backup.*" >> "${ENV_DIR}/.gitignore"
        log_info ".gitignore created"
    fi
}

# ══════════════════════════════════════════════════════════════════════════════
# Configuration Validation
# ══════════════════════════════════════════════════════════════════════════════

validate_config() {
    local env_file="$1"
    local errors=0
    
    log_info "Validating configuration: ${env_file}"
    
    if [[ ! -f "${env_file}" ]]; then
        log_error "File not found: ${env_file}"
        return 1
    fi
    
    # Check required variables
    local required_vars=(
        "POSTGRES_PASSWORD"
        "REDIS_PASSWORD"
        "MINIO_ROOT_PASSWORD"
        "JWT_SECRET"
    )
    
    load_env_file "${env_file}" 1
    
    for var in "${required_vars[@]}"; do
        local val="${ENV_MAP[${var}]:-}"
        if [[ -z "${val}" ]]; then
            log_error "Variable ${var} is not defined"
            ((errors++))
        elif [[ "${val}" == "changeme" ]] || [[ "${val}" == "password" ]]; then
            log_error "Variable ${var} has unsafe default value"
            ((errors++))
        fi
    done
    
    # Check password strength
    local pg_pass="${ENV_MAP[POSTGRES_PASSWORD]:-}"
    if [[ ${#pg_pass} -lt 16 ]]; then
        log_warn "PostgreSQL password is too short (minimum 16 characters recommended)"
        ((errors++))
    fi
    
    if [[ ${errors} -eq 0 ]]; then
        log_info "✓ Configuration is valid"
        return 0
    else
        log_error "Number of errors: ${errors}"
        return 1
    fi
}

# ══════════════════════════════════════════════════════════════════════════════
# Create Kubernetes Secrets
# ══════════════════════════════════════════════════════════════════════════════

create_k8s_secrets() {
    local env_file="$1"
    local namespace="${2:-pixelstack}"
    
    if [[ ! -f "${env_file}" ]]; then
        log_error "Env file not found: ${env_file}"
        return 1
    fi
    
    log_info "Creating Kubernetes Secrets from ${env_file}..."
    
    # Create namespace if it doesn't exist
    kubectl create namespace "${namespace}" --dry-run=client -o yaml | kubectl apply -f -
    
    # Delete old secret
    kubectl delete secret pixelstack-secrets -n "${namespace}" --ignore-not-found=true
    
    # Create temporary file without RSA_PRIVATE_KEY (will be handled separately)
    local temp_env_file=$(mktemp)
    
    # Process env file: exclude RSA_PRIVATE_KEY
    grep -v "^RSA_PRIVATE_KEY=" "${env_file}" | grep -v "^#" | grep -v "^$" > "$temp_env_file"
    
    # Add RSA_PRIVATE_KEY as file path (like docker-compose)
    echo "RSA_PRIVATE_KEY=/app/private_key.pem" >> "$temp_env_file"
    
    # Create new secret from env vars
    kubectl create secret generic pixelstack-secrets \
        --from-env-file="$temp_env_file" \
        -n "${namespace}"
    
    # Clean up
    rm -f "$temp_env_file"
    
    log_info "✓ Secret created"
    
    # Create RSA Private Key as separate secret (file-based)
    local rsa_key_file="${PROJECT_ROOT}/private_key.pem"
    if [[ -f "${rsa_key_file}" ]]; then
        log_info "Creating RSA private key secret from: ${rsa_key_file}"
        kubectl delete secret saleor-rsa-key -n "${namespace}" --ignore-not-found=true
        kubectl create secret generic saleor-rsa-key \
            --from-file=private_key.pem="${rsa_key_file}" \
            -n "${namespace}"
        log_info "✓ RSA key secret created"
    fi
    
    # Create ConfigMap for non-sensitive variables
    create_k8s_configmap "${env_file}" "${namespace}"
}

create_k8s_configmap() {
    local env_file="$1"
    local namespace="$2"
    
    # Non-sensitive variables
    local public_vars="NODE_ENV
ENVIRONMENT
DOMAIN_NAME
POSTGRES_HOST
POSTGRES_PORT
REDIS_HOST
REDIS_PORT
CLICKHOUSE_HOST
CLICKHOUSE_PORT
CLICKHOUSE_HTTP_PORT
CLICKHOUSE_TCP_PORT
REDIS_MASTER_NAME
REDIS_SENTINEL_1_HOST
REDIS_SENTINEL_2_HOST
REDIS_SENTINEL_3_HOST
REDIS_SENTINEL_PORT
REDIS_SENTINEL_SERVICE
NEXT_PUBLIC_API_URL
NEXT_PUBLIC_MEDIA_URL
NEXT_PUBLIC_STRAPI_API_URL
VITE_API_URL
VITE_ADMIN_API_URL
CUSTOM_API_URL
ARTEMIS_API_URL
API_BASE_URL
ADMIN_FRONTEND_URL
ARTEMIS_FRONTEND_URL
WEB_FRONTEND_URL
SALEOR_API_URL
SALEOR_DASHBOARD_URL
STRAPI_API_URL
DATABASE_URL
MINIO_ENDPOINT
MINIO_REGION
MINIO_USE_SSL
JAEGER_AGENT_HOST
JAEGER_AGENT_PORT
JAEGER_COLLECTOR_ENDPOINT
TRAEFIK_DASHBOARD
RUST_LOG"
    
    log_info "Creating ConfigMap for public variables..."
    
    # Extract public variables
    local temp_file=$(mktemp)
    load_env_file "${env_file}" 1
    
    for var in ${public_vars}; do
        if [[ -n "${ENV_MAP[${var}]:-}" ]]; then
            echo "${var}=${ENV_MAP[${var}]}" >> "${temp_file}"
        fi
    done
    
    # Delete old configmap
    kubectl delete configmap pixelstack-config -n "${namespace}" --ignore-not-found=true
    
    # Create new configmap
    kubectl create configmap pixelstack-config \
        --from-env-file="${temp_file}" \
        -n "${namespace}"
    
    rm -f "${temp_file}"
    log_info "✓ ConfigMap created"
}

# ══════════════════════════════════════════════════════════════════════════════
# Compare Settings of Two Environments
# ══════════════════════════════════════════════════════════════════════════════

compare_environments() {
    local env1="$1"
    local env2="$2"
    
    local file1="${ENV_DIR}/${env1}.env"
    local file2="${ENV_DIR}/${env2}.env"
    
    if [[ ! -f "${file1}" ]] || [[ ! -f "${file2}" ]]; then
        log_error "One of the environment files not found"
        return 1
    fi
    
    log_info "Comparing ${env1} with ${env2}:"
    
    diff -y --suppress-common-lines "${file1}" "${file2}" || true
}

# ══════════════════════════════════════════════════════════════════════════════
# Main Function
# ══════════════════════════════════════════════════════════════════════════════

main() {
    local command="${1:-}"
    
    case "${command}" in
        create|generate)
            local env="${2:-development}"
            create_env_file "${env}"
            ;;
        validate|check)
            local env="${2:-development}"
            validate_config "${ENV_DIR}/${env}.env"
            ;;
        k8s-secrets|secrets)
            local env="${2:-$(detect_environment)}"
            local namespace="${3:-pixelstack}"
            create_k8s_secrets "${ENV_DIR}/${env}.env" "${namespace}"
            ;;
        compare|diff)
            compare_environments "${2:-development}" "${3:-production}"
            ;;
        detect)
            detect_environment
            ;;
        *)
            cat <<EOF
PixelStack Configuration Manager

Usage:
    $0 create [environment]        Create .env file for specified environment
    $0 validate [environment]      Validate configuration
    $0 secrets [environment]       Create Kubernetes Secrets
    $0 compare <env1> <env2>       Compare two environments
    $0 detect                      Detect current environment
EOF
            ;;
    esac
}

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
