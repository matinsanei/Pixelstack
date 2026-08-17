#!/bin/bash

set -euo pipefail

PIXELSTACK_CLI_VERSION="${PIXELSTACK_CLI_VERSION:-3.0.0-enterprise}"

# Source UI library (PIXELSTACK_ROOT must be set before this)
[ -n "${PIXELSTACK_ROOT:-}" ] && [ -f "$PIXELSTACK_ROOT/lib/ui.sh" ] && source "$PIXELSTACK_ROOT/lib/ui.sh"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
WHITE='\033[1;37m'
NC='\033[0m'

print_header() {
  echo ""
  echo -e "${PURPLE}╔══════════════════════════════════════════════════════════════╗${NC}"
  echo -e "${PURPLE}║                 ${WHITE}🔥 PixelStack Enterprise CLI 🔥${PURPLE}              ║${NC}"
  echo -e "${PURPLE}╚══════════════════════════════════════════════════════════════╝${NC}"
  echo ""
}

print_version() {
  echo "PixelStack Enterprise CLI ${PIXELSTACK_CLI_VERSION}"
}

log_info() {
  echo -e "${CYAN}ℹ️  $1${NC}"
}

log_success() {
  echo -e "${GREEN}✅ $1${NC}"
}

log_warn() {
  echo -e "${YELLOW}⚠️  $1${NC}"
}

log_error() {
  echo -e "${RED}❌ $1${NC}"
}

confirm_action() {
  local prompt="${1:-Continue?}"
  read -r -p "❓ ${prompt} (y/N): " confirm
  case "$confirm" in
    [yY]|[yY][eE][sS]) return 0 ;;
    *) log_warn "Operation cancelled."; return 1 ;;
  esac
}

require_file() {
  local file="$1"
  if [ ! -f "$file" ]; then
    log_error "Required file not found: $file"
    exit 1
  fi
}

require_command() {
  local command_name="$1"
  if ! command -v "$command_name" >/dev/null 2>&1; then
    log_error "Required command not found: $command_name"
    return 1
  fi
}

load_env() {
  local _saved_root="${PIXELSTACK_ROOT:-}"
  set -a
  [ -f "$PIXELSTACK_ROOT/.env" ] && source "$PIXELSTACK_ROOT/.env"
  [ -f "$PIXELSTACK_ROOT/.env.resources" ] && source "$PIXELSTACK_ROOT/.env.resources"
  set +a
  [ -n "$_saved_root" ] && PIXELSTACK_ROOT="$_saved_root"
}

set_env_value() {
  local key="$1"
  local value="$2"
  local env_file="$PIXELSTACK_ROOT/.env"
  local key_escaped
  local value_escaped
  key_escaped=$(printf '%s' "$key" | sed -e 's/[][\\/.^$*]/\\&/g')
  value_escaped=$(printf '%s' "$value" | sed -e 's/[&#\\/]/\\&/g')
  if [ -f "$env_file" ]; then
    if grep -q "^${key_escaped}=" "$env_file"; then
      sed -i "s#^${key_escaped}=.*#${key}=${value_escaped}#" "$env_file"
    else
      echo "${key}=${value}" >> "$env_file"
    fi
  else
    echo "${key}=${value}" > "$env_file"
  fi
}

ensure_docker_running() {
  if ! docker info >/dev/null 2>&1; then
    log_error "Docker is not running. Start Docker and try again."
    exit 1
  fi
}

ensure_compose_file() {
  require_file "$PIXELSTACK_ROOT/docker-compose.yml"
}

ensure_resources_file() {
  local resources_file="$PIXELSTACK_ROOT/.env.resources"
  if [ ! -f "$resources_file" ]; then
    log_warn ".env.resources does not exist. Generating it automatically..."
    if [ -x "$PIXELSTACK_ROOT/auto-resources.sh" ]; then
      "$PIXELSTACK_ROOT/auto-resources.sh"
    else
      log_error "auto-resources.sh was not found."
      exit 1
    fi
  fi
}

# Ensure the shared backup directory exists and is writable by the API container
# (which runs as uid 1001 / gid 1001 / nodejs:nodejs after Dockerfile rebuild).
# Called before `docker compose up` so a fresh VPS/cloud server works on the first
# panel backup without manual steps.
ensure_backup_dir() {
  local backup_dir="${BACKUP_DIR:-$PIXELSTACK_ROOT/backups}"
  mkdir -p "$backup_dir"
  chown -R 1001:1001 "$backup_dir" 2>/dev/null || true
  chmod 755 "$backup_dir"
}

compose_file_list() {
  local files=()
  files+=("$PIXELSTACK_ROOT/docker-compose.yml")
  if [ -f "$PIXELSTACK_ROOT/docker-compose.override.yml" ]; then
    files+=("$PIXELSTACK_ROOT/docker-compose.override.yml")
  fi
  if [ -f "$PIXELSTACK_ROOT/docker-compose.replicas.yml" ]; then
    files+=("$PIXELSTACK_ROOT/docker-compose.replicas.yml")
  fi
  local joined
  joined=$(IFS=:; echo "${files[*]}")
  echo "$joined"
}

dc() {
  load_env
  local compose_args=()
  local env_args=()

  # Enable the "replica-N" compose profiles for N in 2..REPLICA_COUNT.
  # REPLICA_COUNT defaults to 1 (single replica = postgres-replica-1 only).
  # No hardcoded replica counts — works for any REPLICA_COUNT >= 2.
  local replica_count="${REPLICA_COUNT:-1}"
  local n
  for (( n = 2; n <= replica_count; n++ )); do
    case ":${COMPOSE_PROFILES:-}:" in
      *:replica-${n}:*) : ;;
      *) COMPOSE_PROFILES="${COMPOSE_PROFILES:+${COMPOSE_PROFILES},}replica-${n}" ;;
    esac
  done
  export COMPOSE_PROFILES

  [ -f "$PIXELSTACK_ROOT/.env" ] && env_args+=(--env-file "$PIXELSTACK_ROOT/.env")
  [ -f "$PIXELSTACK_ROOT/.env.resources" ] && env_args+=(--env-file "$PIXELSTACK_ROOT/.env.resources")

  compose_args+=(--compatibility --project-directory "$PIXELSTACK_ROOT")
  compose_args+=(-f "$PIXELSTACK_ROOT/docker-compose.yml")
  if [ -f "$PIXELSTACK_ROOT/docker-compose.override.yml" ]; then
    compose_args+=(-f "$PIXELSTACK_ROOT/docker-compose.override.yml")
  fi
  if [ -f "$PIXELSTACK_ROOT/docker-compose.replicas.yml" ]; then
    compose_args+=(-f "$PIXELSTACK_ROOT/docker-compose.replicas.yml")
  fi

  if [ "${PIXELSTACK_USE_SUDO:-0}" = "1" ]; then
    sudo --preserve-env=PATH,HOME,USER docker compose "${env_args[@]}" "${compose_args[@]}" "$@"
  else
    docker compose "${env_args[@]}" "${compose_args[@]}" "$@"
  fi
}

docker_container_exists() {
  local container="$1"
  docker ps -a --format '{{.Names}}' | grep -qx "$container"
}

docker_container_running() {
  local container="$1"
  docker ps --format '{{.Names}}' | grep -qx "$container"
}
