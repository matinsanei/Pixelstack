#!/bin/bash

set -euo pipefail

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
  echo -e "${PURPLE}║                ${WHITE}🔥 CLI مدیریت PixelStack 🔥${PURPLE}                ║${NC}"
  echo -e "${PURPLE}╚══════════════════════════════════════════════════════════════╝${NC}"
  echo ""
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
  local prompt="${1:-آیا ادامه می‌دهید؟}"
  read -r -p "❓ ${prompt} (y/N): " confirm
  case "$confirm" in
    [yY]|[yY][eE][sS]) return 0 ;;
    *) log_warn "عملیات لغو شد."; return 1 ;;
  esac
}

require_file() {
  local file="$1"
  if [ ! -f "$file" ]; then
    log_error "فایل موردنیاز پیدا نشد: $file"
    exit 1
  fi
}

load_env() {
  set -a
  [ -f "$PIXELSTACK_ROOT/.env" ] && source "$PIXELSTACK_ROOT/.env"
  [ -f "$PIXELSTACK_ROOT/.env.resources" ] && source "$PIXELSTACK_ROOT/.env.resources"
  set +a
}

set_env_value() {
  local key="$1"
  local value="$2"
  local env_file="$PIXELSTACK_ROOT/.env"
  local key_escaped
  local value_escaped
  key_escaped=$(printf '%s' "$key" | sed -e 's/[][\\/.*^$|]/\\&/g')
  value_escaped=$(printf '%s' "$value" | sed -e 's/[&\\/|]/\\&/g')
  if [ -f "$env_file" ]; then
    if grep -q "^${key_escaped}=" "$env_file"; then
      sed -i "s|^${key_escaped}=.*|${key}=${value_escaped}|" "$env_file"
    else
      echo "${key}=${value}" >> "$env_file"
    fi
  else
    echo "${key}=${value}" > "$env_file"
  fi
}

ensure_docker_running() {
  if ! docker info >/dev/null 2>&1; then
    log_error "Docker فعال نیست. لطفاً Docker را اجرا کنید."
    exit 1
  fi
}

ensure_compose_file() {
  require_file "$PIXELSTACK_ROOT/docker-compose.yml"
}

ensure_resources_file() {
  local resources_file="$PIXELSTACK_ROOT/.env.resources"
  if [ ! -f "$resources_file" ]; then
    log_warn "فایل .env.resources وجود ندارد. در حال تولید خودکار..."
    if [ -x "$PIXELSTACK_ROOT/auto-resources.sh" ]; then
      "$PIXELSTACK_ROOT/auto-resources.sh"
    else
      log_error "اسکریپت auto-resources.sh یافت نشد."
      exit 1
    fi
  fi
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
  local compose_files
  compose_files="$(compose_file_list)"
  if [ "${PIXELSTACK_USE_SUDO:-0}" = "1" ]; then
    COMPOSE_FILE="$compose_files" sudo --preserve-env=COMPOSE_FILE,PATH,HOME,USER docker compose "$@"
  else
    COMPOSE_FILE="$compose_files" docker compose "$@"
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
