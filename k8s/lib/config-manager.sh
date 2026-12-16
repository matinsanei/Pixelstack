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
    local raw val
    raw=$(openssl rand -base64 48) || return 1
    val=$(printf '%s' "${raw}" | tr -dc 'a-zA-Z0-9_-' | head -c"${length}")
    if [[ ${#val} -lt "${length}" ]]; then
        log_error "Failed to generate password of length ${length}"
        return 1
    fi
    printf '%s' "${val}"
}

generate_secret_key() {
    local val
    val=$(openssl rand -hex 32) || return 1
    if [[ ${#val} -ne 64 ]]; then
        log_error "Failed to generate 64-character secret key"
        return 1
    fi
    printf '%s' "${val}"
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

    # Snapshot central .env values before reading existing environment file
    local _cfg_node_env="${ENV_MAP[NODE_ENV]:-${NODE_ENV:-production}}"
    local _cfg_pg_user="${ENV_MAP[STRAPI_DB_USERNAME]:-${STRAPI_DB_USERNAME:-pixelstack}}"
    local _cfg_pg_pass="${ENV_MAP[STRAPI_DB_PASSWORD]:-${STRAPI_DB_PASSWORD:-}}"
    local _cfg_pg_db="${ENV_MAP[STRAPI_DB_NAME]:-${STRAPI_DB_NAME:-pixelstack_db}}"
    local _cfg_pg_host="${ENV_MAP[STRAPI_DB_HOST]:-${STRAPI_DB_HOST:-postgres-primary}}"
    local _cfg_pg_port="${ENV_MAP[STRAPI_DB_PORT]:-${STRAPI_DB_PORT:-5432}}"
    local _cfg_pg_repl="${ENV_MAP[POSTGRES_REPL_PASSWORD]:-${POSTGRES_REPL_PASSWORD:-}}"
    local _cfg_saleor_pw="${ENV_MAP[SALEOR_DB_PASSWORD]:-${SALEOR_DB_PASSWORD:-}}"
    local _cfg_redis_pw="${ENV_MAP[REDIS_PASSWORD]:-${REDIS_PASSWORD:-}}"
    local _cfg_redis_host="${ENV_MAP[REDIS_HOST]:-${REDIS_HOST:-redis-master}}"
    local _cfg_redis_port="${ENV_MAP[REDIS_PORT]:-${REDIS_PORT:-6379}}"
    local _cfg_redis_max="${ENV_MAP[REDIS_MAX_CONNECTIONS]:-${REDIS_MAX_CONNECTIONS:-1000}}"
    local _cfg_redis_ttl="${ENV_MAP[REDIS_CACHE_TTL]:-${REDIS_CACHE_TTL:-3600}}"
    local _cfg_sentinel_master="${ENV_MAP[REDIS_SENTINEL_MASTER_NAME]:-${REDIS_SENTINEL_MASTER_NAME:-mymaster}}"
    local _cfg_sentinel_hosts="${ENV_MAP[REDIS_SENTINEL_HOSTS]:-${REDIS_SENTINEL_HOSTS:-redis-sentinel-1:26379,redis-sentinel-2:26379,redis-sentinel-3:26379}}"
    local _cfg_minio_pw="${ENV_MAP[MINIO_ROOT_PASSWORD]:-${MINIO_ROOT_PASSWORD:-}}"
    local _cfg_internal_media="${ENV_MAP[INTERNAL_MEDIA_URL]:-${INTERNAL_MEDIA_URL:-http://minio-lb:9000}}"
    local _cfg_jwt_secret="${ENV_MAP[JWT_SECRET]:-${JWT_SECRET:-}}"
    local _cfg_jwt_access="${ENV_MAP[JWT_ACCESS_SECRET]:-${JWT_ACCESS_SECRET:-}}"
    local _cfg_jwt_refresh="${ENV_MAP[JWT_REFRESH_SECRET]:-${JWT_REFRESH_SECRET:-}}"
    local _cfg_api_salt="${ENV_MAP[API_TOKEN_SALT]:-${API_TOKEN_SALT:-}}"
    local _cfg_strapi_admin_jwt="${ENV_MAP[STRAPI_ADMIN_JWT_SECRET]:-${STRAPI_ADMIN_JWT_SECRET:-}}"
    local _cfg_strapi_api_salt="${ENV_MAP[STRAPI_API_TOKEN_SALT]:-${STRAPI_API_TOKEN_SALT:-}}"
    local _cfg_strapi_jwt="${ENV_MAP[STRAPI_JWT_SECRET]:-${STRAPI_JWT_SECRET:-}}"
    local _cfg_strapi_transfer_salt="${ENV_MAP[STRAPI_TRANSFER_TOKEN_SALT]:-${STRAPI_TRANSFER_TOKEN_SALT:-}}"
    local _cfg_strapi_api_token="${ENV_MAP[STRAPI_API_TOKEN]:-${STRAPI_API_TOKEN:-}}"
    local _cfg_strapi_app_keys="${ENV_MAP[STRAPI_APP_KEYS]:-${STRAPI_APP_KEYS:-}}"
    local _cfg_saleor_secret="${ENV_MAP[SALEOR_SECRET_KEY]:-${SALEOR_SECRET_KEY:-}}"
    local _cfg_saleor_admin_token="${ENV_MAP[SALEOR_ADMIN_AUTH_TOKEN]:-${SALEOR_ADMIN_AUTH_TOKEN:-dummy_token_for_now}}"
    local _cfg_ch_pw="${ENV_MAP[CLICKHOUSE_PASSWORD]:-${CLICKHOUSE_PASSWORD:-}}"
    local _cfg_domain="${ENV_MAP[DOMAIN_NAME]:-${DOMAIN_NAME:-pixelstack.cloud}}"
    local _cfg_api_base="${ENV_MAP[API_BASE_URL]:-${API_BASE_URL:-http://custom-api:3000}}"
    local _cfg_saleor_api="${ENV_MAP[SALEOR_API_URL]:-${SALEOR_API_URL:-http://saleor-api:8000/graphql/}}"
    local _cfg_strapi_api="${ENV_MAP[STRAPI_API_URL]:-${STRAPI_API_URL:-http://strapi-enterprise:1337}}"
    local _cfg_next_api="${ENV_MAP[NEXT_PUBLIC_API_URL]:-${NEXT_PUBLIC_API_URL:-http://api.pixelstack.cloud}}"
    local _cfg_next_media="${ENV_MAP[NEXT_PUBLIC_MEDIA_URL]:-${NEXT_PUBLIC_MEDIA_URL:-http://media.pixelstack.cloud}}"
    local _cfg_next_strapi="${ENV_MAP[NEXT_PUBLIC_STRAPI_API_URL]:-${NEXT_PUBLIC_STRAPI_API_URL:-http://cms.pixelstack.cloud}}"
    local _cfg_next_saleor="${ENV_MAP[NEXT_PUBLIC_SALEOR_URL]:-${NEXT_PUBLIC_SALEOR_URL:-http://api-saleor.pixelstack.cloud/graphql/}}"
    local _cfg_vite_api="${ENV_MAP[VITE_API_URL]:-${VITE_API_URL:-http://api-saleor.pixelstack.cloud/graphql/}}"
    local _cfg_vite_admin="${ENV_MAP[VITE_ADMIN_API_URL]:-${VITE_ADMIN_API_URL:-http://api.pixelstack.cloud/api}}"
    local _cfg_vite_saleor="${ENV_MAP[VITE_SALEOR_API_URL]:-${VITE_SALEOR_API_URL:-http://api.pixelstack.cloud/graphql/}}"
    local _cfg_grafana_pw="${ENV_MAP[GRAFANA_PASSWORD]:-${GRAFANA_PASSWORD:-}}"
    local _cfg_pgadmin_pw="${ENV_MAP[PGADMIN_PASSWORD]:-${PGADMIN_PASSWORD:-}}"
    local _cfg_node_opts="${ENV_MAP[NODE_OPTIONS]:-${NODE_OPTIONS:---max-old-space-size=4096}}"
    local _cfg_uv_pool="${ENV_MAP[UV_THREADPOOL_SIZE]:-${UV_THREADPOOL_SIZE:-128}}"
    local _cfg_sms_key="${ENV_MAP[SMS_API_KEY]:-${SMS_API_KEY:-YOUR_SMS_API_KEY_HERE}}"
    local _cfg_sms_sender="${ENV_MAP[SMS_SENDER_NUMBER]:-${SMS_SENDER_NUMBER:-YOUR_SENDER_NUMBER_HERE}}"
    local _cfg_from_email="${ENV_MAP[DEFAULT_FROM_EMAIL]:-${DEFAULT_FROM_EMAIL:-noreply@pixelstack.cloud}}"

    # Preserve existing DB/Redis/Strapi/JWT credentials on regeneration when omitted from central .env
    if [[ -f "${env_file}" ]]; then
        load_env_file "${env_file}" 1
        [[ -z "${_cfg_pg_pass}" ]] && _cfg_pg_pass="${ENV_MAP[POSTGRES_PASSWORD]:-}"
        [[ -z "${_cfg_saleor_pw}" ]] && _cfg_saleor_pw="${ENV_MAP[SALEOR_DB_PASSWORD]:-}"
        [[ -z "${_cfg_redis_pw}" ]] && _cfg_redis_pw="${ENV_MAP[REDIS_PASSWORD]:-}"
        [[ -z "${_cfg_jwt_access}" ]] && _cfg_jwt_access="${ENV_MAP[JWT_ACCESS_SECRET]:-}"
        [[ -z "${_cfg_jwt_refresh}" ]] && _cfg_jwt_refresh="${ENV_MAP[JWT_REFRESH_SECRET]:-}"
        [[ -z "${_cfg_strapi_app_keys}" ]] && _cfg_strapi_app_keys="${ENV_MAP[STRAPI_APP_KEYS]:-}"
    fi

    # Pre-generate and validate all missing secrets/passwords before touching the target file
    [[ -z "${_cfg_pg_pass}" ]] && { _cfg_pg_pass=$(generate_password 32) || return 1; }
    [[ -z "${_cfg_pg_repl}" ]] && { _cfg_pg_repl=$(generate_password 32) || return 1; }
    [[ -z "${_cfg_saleor_pw}" ]] && { _cfg_saleor_pw=$(generate_password 32) || return 1; }
    [[ -z "${_cfg_redis_pw}" ]] && { _cfg_redis_pw=$(generate_password 32) || return 1; }
    [[ -z "${_cfg_minio_pw}" ]] && { _cfg_minio_pw=$(generate_password 32) || return 1; }
    [[ -z "${_cfg_jwt_secret}" ]] && { _cfg_jwt_secret=$(generate_secret_key) || return 1; }
    [[ -z "${_cfg_jwt_access}" ]] && { _cfg_jwt_access=$(generate_secret_key) || return 1; }
    [[ -z "${_cfg_jwt_refresh}" ]] && { _cfg_jwt_refresh=$(generate_secret_key) || return 1; }
    [[ -z "${_cfg_api_salt}" ]] && { _cfg_api_salt=$(generate_secret_key) || return 1; }
    [[ -z "${_cfg_strapi_admin_jwt}" ]] && { _cfg_strapi_admin_jwt=$(generate_secret_key) || return 1; }
    [[ -z "${_cfg_strapi_api_salt}" ]] && { _cfg_strapi_api_salt=$(generate_secret_key) || return 1; }
    [[ -z "${_cfg_strapi_jwt}" ]] && { _cfg_strapi_jwt=$(generate_secret_key) || return 1; }
    [[ -z "${_cfg_strapi_transfer_salt}" ]] && { _cfg_strapi_transfer_salt=$(generate_secret_key) || return 1; }
    if [[ -z "${_cfg_strapi_api_token}" ]]; then
        local _tok1 _tok2
        _tok1=$(generate_secret_key) || return 1
        _tok2=$(generate_secret_key) || return 1
        _cfg_strapi_api_token="${_tok1}${_tok2}"
    fi
    if [[ -z "${_cfg_strapi_app_keys}" ]]; then
        local _ak1 _ak2
        _ak1=$(generate_secret_key) || return 1
        _ak2=$(generate_secret_key) || return 1
        _cfg_strapi_app_keys="${_ak1},${_ak2}"
    fi
    [[ -z "${_cfg_saleor_secret}" ]] && { _cfg_saleor_secret=$(generate_secret_key) || return 1; }
    [[ -z "${_cfg_ch_pw}" ]] && { _cfg_ch_pw=$(generate_password 32) || return 1; }
    [[ -z "${_cfg_grafana_pw}" ]] && { _cfg_grafana_pw=$(generate_password 20) || return 1; }
    [[ -z "${_cfg_pgadmin_pw}" ]] && { _cfg_pgadmin_pw=$(generate_password 20) || return 1; }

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
NODE_ENV=${_cfg_node_env}
ENVIRONMENT=${environment}

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
POSTGRES_USER=${_cfg_pg_user}
POSTGRES_PASSWORD=${_cfg_pg_pass}
POSTGRES_DB=${_cfg_pg_db}
POSTGRES_HOST=${_cfg_pg_host}
POSTGRES_PORT=${_cfg_pg_port}

# PostgreSQL Replication (generate only if not exists)
POSTGRES_REPL_USER=replicator
POSTGRES_REPL_PASSWORD=${_cfg_pg_repl}

SALEOR_DB_PASSWORD=${_cfg_saleor_pw}

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
REDIS_PASSWORD=${_cfg_redis_pw}
REDIS_HOST=${_cfg_redis_host}
REDIS_PORT=${_cfg_redis_port}
REDIS_MAX_CONNECTIONS=${_cfg_redis_max}
REDIS_CACHE_TTL=${_cfg_redis_ttl}

REDIS_SENTINEL_MASTER_NAME=${_cfg_sentinel_master}
REDIS_SENTINEL_HOSTS=${_cfg_sentinel_hosts}

# ───────────────────────────────────────────────────────────────────────────────
# MinIO Object Storage (generate if not in central .env)
# ───────────────────────────────────────────────────────────────────────────────
MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=${_cfg_minio_pw}
MINIO_ENDPOINT=${_cfg_internal_media}

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
JWT_SECRET=${_cfg_jwt_secret}
JWT_ACCESS_SECRET=${_cfg_jwt_access}
JWT_REFRESH_SECRET=${_cfg_jwt_refresh}
API_TOKEN_SALT=${_cfg_api_salt}

STRAPI_ADMIN_JWT_SECRET=${_cfg_strapi_admin_jwt}
STRAPI_API_TOKEN_SALT=${_cfg_strapi_api_salt}
STRAPI_JWT_SECRET=${_cfg_strapi_jwt}
STRAPI_TRANSFER_TOKEN_SALT=${_cfg_strapi_transfer_salt}
STRAPI_API_TOKEN=${_cfg_strapi_api_token}
STRAPI_APP_KEYS=${_cfg_strapi_app_keys}

SALEOR_SECRET_KEY=${_cfg_saleor_secret}
# Note: RSA_PRIVATE_KEY is multiline - handled specially in Secret creation
#    Saleor Dashboard > Configuration > Apps > Create App > Generate Token
SALEOR_ADMIN_AUTH_TOKEN=${_cfg_saleor_admin_token}

CLICKHOUSE_USER=pixelstack
CLICKHOUSE_PASSWORD=${_cfg_ch_pw}
CLICKHOUSE_DB=pixelstack_analytics

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
DOMAIN_NAME=${_cfg_domain}

API_BASE_URL=${_cfg_api_base}
SALEOR_API_URL=${_cfg_saleor_api}
STRAPI_API_URL=${_cfg_strapi_api}

NEXT_PUBLIC_API_URL=${_cfg_next_api}
NEXT_PUBLIC_MEDIA_URL=${_cfg_next_media}
NEXT_PUBLIC_STRAPI_API_URL=${_cfg_next_strapi}
NEXT_PUBLIC_SALEOR_URL=${_cfg_next_saleor}

INTERNAL_MEDIA_URL=${_cfg_internal_media}

VITE_API_URL=${_cfg_vite_api}
VITE_ADMIN_API_URL=${_cfg_vite_admin}
VITE_SALEOR_API_URL=${_cfg_vite_saleor}
CUSTOM_API_URL=http://custom-api:4000

# Artemis URLs
ARTEMIS_API_URL=http://artemis-api:5000

# ───────────────────────────────────────────────────────────────────────────────
# Monitoring & Observability
# ───────────────────────────────────────────────────────────────────────────────
GRAFANA_USER=admin
GRAFANA_PASSWORD=${_cfg_grafana_pw}
PGADMIN_EMAIL=admin@pixelstack.com
PGADMIN_PASSWORD=${_cfg_pgadmin_pw}

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
NODE_OPTIONS=${_cfg_node_opts}
UV_THREADPOOL_SIZE=${_cfg_uv_pool}

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
SMS_API_KEY=${_cfg_sms_key}
SMS_SENDER_NUMBER=${_cfg_sms_sender}

# ───────────────────────────────────────────────────────────────────────────────
# ───────────────────────────────────────────────────────────────────────────────
DEFAULT_FROM_EMAIL=${_cfg_from_email}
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
        "STRAPI_APP_KEYS"
    )
    
    load_env_file "${env_file}" 1
    
    for var in "${required_vars[@]}"; do
        local val="${ENV_MAP[${var}]:-}"
        if [[ -z "${val}" ]]; then
            log_error "Variable ${var} is not defined"
            ((++errors))
        elif [[ "${val}" == "changeme" ]] || [[ "${val}" == "password" ]]; then
            log_error "Variable ${var} has unsafe default value"
            ((++errors))
        fi
    done
    
    # Check password strength
    local pg_pass="${ENV_MAP[POSTGRES_PASSWORD]:-}"
    if [[ ${#pg_pass} -lt 16 ]]; then
        log_warn "PostgreSQL password is too short (minimum 16 characters recommended)"
        ((++errors))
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
    load_env_file "${env_file}" 1
    if [[ -z "${ENV_MAP[STRAPI_APP_KEYS]:-}" ]]; then
        log_error "STRAPI_APP_KEYS is not defined in ${env_file}; regenerate with '$0 create'"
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
