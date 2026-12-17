#!/bin/bash

security_help() {
  echo -e "${WHITE}Security:${NC}"
  echo -e "  ${GREEN}pixelstack security regen-auth [pass]${NC}       - Regenerate BasicAuth credentials"
  echo -e "  ${GREEN}pixelstack security change-password <user> <pass>${NC} - Change an Authelia password"
  echo -e "  ${GREEN}pixelstack security add-user <user> <pass> [email] [group]${NC}"
  echo -e "  ${GREEN}pixelstack security rotate-secrets${NC}          - Rotate Authelia secrets"
  echo -e "  ${GREEN}pixelstack security ssl-email <email>${NC}       - Set Let's Encrypt email"
  echo -e "  ${GREEN}pixelstack security check-certs${NC}             - Check certificate status"
  echo -e "  ${GREEN}pixelstack security validate${NC}                - Validate security Compose overlays"
  echo -e "  ${GREEN}pixelstack security config [--with-override]${NC} - Print merged security Compose config"
  echo -e "  ${GREEN}pixelstack security up [--with-override]${NC}    - Start with the security layer"
  echo -e "  ${GREEN}pixelstack security down [--with-override]${NC}  - Stop the secured stack"
  echo -e "  ${GREEN}pixelstack security audit${NC}                   - Run the security compliance audit"
  echo -e "  ${GREEN}pixelstack security deploy [--validate-only]${NC} - Run the security deployment script"
}

security_regen_auth() {
  print_header
  local new_pass="${1:-}"
  confirm_action "Regenerate the BasicAuth password?" || return 0
  if [ -z "$new_pass" ]; then
    new_pass=$(openssl rand -base64 14 | tr -d '=/+' | head -c 16)
    log_warn "Generated new password: ${new_pass}"
  fi
  local new_hash=""
  if command -v htpasswd >/dev/null 2>&1; then
    new_hash=$(htpasswd -nbB admin "$new_pass" | cut -d: -f2-)
  fi
  if [ -z "$new_hash" ]; then
    new_hash=$(openssl passwd -apr1 "$new_pass")
  fi
  if [ -z "$new_hash" ]; then
    log_error "Failed to generate BasicAuth password hash."
    return 1
  fi
  local monitor_dir="$PIXELSTACK_ROOT/traefik/secrets"
  local monitor_file="$monitor_dir/monitoring_htpasswd"
  if ! mkdir -p "$monitor_dir"; then
    log_error "Failed to create directory $monitor_dir."
    return 1
  fi
  local tmp_file
  tmp_file=$(umask 077 && mktemp "$monitor_dir/.monitoring_htpasswd.XXXXXX") || {
    log_error "Failed to create temporary credential file in $monitor_dir."
    return 1
  }
  if ! printf 'admin:%s\n' "$new_hash" > "$tmp_file" || ! chmod 600 "$tmp_file" || ! mv -f "$tmp_file" "$monitor_file"; then
    rm -f "$tmp_file"
    log_error "Failed to write BasicAuth credentials to $monitor_file."
    return 1
  fi
  local middleware_file="$PIXELSTACK_ROOT/traefik/middlewares.yml"
  if [ -f "$middleware_file" ] && grep -q '"admin:' "$middleware_file"; then
    local safe_hash
    safe_hash=$(printf '%s' "$new_hash" | sed -e 's/[&\\/]/\\&/g')
    sed -i "s|\"admin:[^\"]*\"|\"admin:$safe_hash\"|g" "$middleware_file"
  fi
  set_env_value "MONITOR_ADMIN_PASS" "$new_pass"
  log_success "BasicAuth password updated in $monitor_file."
  log_info "User: admin"
  log_info "Password: $new_pass"
  log_warn "Restart Traefik to apply the change."
}

security_change_password() {
  print_header
  local username="${1:-admin}"
  local password="${2:-}"
  if [ -z "$password" ]; then
    log_error "Provide the new password."
    return 1
  fi
  confirm_action "Change password for user ${username}?" || return 0
  local new_hash
  new_hash=$(docker run --rm authelia/authelia:latest authelia crypto hash generate argon2 --password "$password" 2>/dev/null | grep -oP '\$argon2.*')
  if [ -z "$new_hash" ]; then
    log_error "Failed to generate password hash. Is Docker running?"
    return 1
  fi
  local user_file="$PIXELSTACK_ROOT/authelia/users_database.yml"
  require_file "$user_file"
  if ! python3 - <<PY
import re
from pathlib import Path

path = Path("${user_file}")
content = path.read_text()
username = "${username}"
new_hash = "${new_hash}"
pattern = rf"(^[ \t]*{re.escape(username)}:\n(?:[ \t]+.*\n)*?[ \t]*password: )\"[^\"]+\""
replacement = rf"\\1\"{new_hash}\""
new_content = re.sub(pattern, replacement, content, flags=re.MULTILINE)
if new_content == content:
    raise SystemExit("User pattern was not found.")
path.write_text(new_content)
PY
  then
    log_error "Failed to update Authelia users file."
    return 1
  fi
  log_success "Password changed for user ${username}."
}

security_add_user() {
  print_header
  local username="${1:-}"
  local password="${2:-}"
  local email="${3:-${1}@artemify.cloud}"
  local group="${4:-monitoring}"
  if [ -z "$username" ] || [ -z "$password" ]; then
    log_error "Username and password are required."
    return 1
  fi
  confirm_action "Add new user ${username}?" || return 0
  local new_hash
  new_hash=$(docker run --rm authelia/authelia:latest authelia crypto hash generate argon2 --password "$password" 2>/dev/null | grep -oP '\$argon2.*')
  if [ -z "$new_hash" ]; then
    log_error "Failed to generate password hash."
    return 1
  fi
  local user_file="$PIXELSTACK_ROOT/authelia/users_database.yml"
  require_file "$user_file"
  cat >> "$user_file" <<USEREOF

  ${username}:
    disabled: false
    displayname: "${username}"
    password: "${new_hash}"
    email: ${email}
    groups:
      - ${group}
USEREOF
  log_success "User ${username} added."
  if [ "$group" = "admins" ]; then
    log_warn "User is in the admins group and must enable TOTP."
    log_info "https://auth.artemify.cloud"
  fi
}

security_rotate_secrets() {
  print_header
  confirm_action "Rotate Authelia secrets?" || return 0
  local new_jwt
  local new_session
  local new_storage
  new_jwt=$(openssl rand -hex 32)
  new_session=$(openssl rand -hex 32)
  new_storage=$(openssl rand -hex 32)
  set_env_value "AUTHELIA_JWT_SECRET" "$new_jwt"
  set_env_value "AUTHELIA_SESSION_SECRET" "$new_session"
  set_env_value "AUTHELIA_STORAGE_ENCRYPTION_KEY" "$new_storage"
  log_success "Secrets updated."
  log_warn "Restart Authelia to apply the change."
}

security_require_compose_files() {
  require_file "$PIXELSTACK_ROOT/docker-compose.yml"
  require_file "$PIXELSTACK_ROOT/security/network/docker-compose.networks.yml"
  require_file "$PIXELSTACK_ROOT/security/container-security/docker-compose.security.yml"
}

security_compose_args() {
  local include_override="${1:-0}"
  SECURITY_COMPOSE_ARGS=(
    --compatibility
    --project-directory "$PIXELSTACK_ROOT"
  )
  if [ -f "$PIXELSTACK_ROOT/.env" ]; then
    SECURITY_COMPOSE_ARGS+=(--env-file "$PIXELSTACK_ROOT/.env")
  fi
  if [ -f "$PIXELSTACK_ROOT/.env.resources" ]; then
    SECURITY_COMPOSE_ARGS+=(--env-file "$PIXELSTACK_ROOT/.env.resources")
  fi
  SECURITY_COMPOSE_ARGS+=(
    -f "$PIXELSTACK_ROOT/docker-compose.yml"
  )
  if [ "$include_override" = "1" ] && [ -f "$PIXELSTACK_ROOT/docker-compose.override.yml" ]; then
    SECURITY_COMPOSE_ARGS+=(-f "$PIXELSTACK_ROOT/docker-compose.override.yml")
  fi
  SECURITY_COMPOSE_ARGS+=(
    -f "$PIXELSTACK_ROOT/security/network/docker-compose.networks.yml"
    -f "$PIXELSTACK_ROOT/security/container-security/docker-compose.security.yml"
  )
}

security_dc() {
  docker compose "${SECURITY_COMPOSE_ARGS[@]}" "$@"
}

security_validate() {
  print_header
  security_require_compose_files

  log_info "Validating the base Docker Compose file..."
  docker compose --project-directory "$PIXELSTACK_ROOT" config --quiet

  log_info "Validating the production security Compose stack..."
  security_compose_args 0
  security_dc config --quiet

  if [ -f "$PIXELSTACK_ROOT/docker-compose.override.yml" ]; then
    log_info "Validating the current development override plus security stack..."
    security_compose_args 1
    security_dc config --quiet
  fi

  log_success "All Compose files are valid."
}

security_config() {
  local include_override=0
  if [ "${1:-}" = "--with-override" ]; then
    include_override=1
    shift || true
  fi
  security_require_compose_files
  security_compose_args "$include_override"
  security_dc config "$@"
}

security_up() {
  print_header
  local include_override=0
  if [ "${1:-}" = "--with-override" ]; then
    include_override=1
    shift || true
  fi
  ensure_docker_running
  ensure_resources_file
  security_require_compose_files
  security_compose_args "$include_override"
  confirm_action "Start the platform with the security layer?" || return 0
  log_info "Starting services with network segmentation and container hardening..."
  security_dc up -d "$@"
  log_success "Security layer started."
}

security_down() {
  print_header
  local include_override=0
  if [ "${1:-}" = "--with-override" ]; then
    include_override=1
  fi
  ensure_docker_running
  security_require_compose_files
  security_compose_args "$include_override"
  confirm_action "Stop services using the security Compose stack?" || return 0
  security_dc down
  log_success "Services stopped."
}

security_audit() {
  print_header
  require_file "$PIXELSTACK_ROOT/security/compliance/security-audit.sh"
  "$PIXELSTACK_ROOT/security/compliance/security-audit.sh"
}

security_deploy() {
  print_header
  require_file "$PIXELSTACK_ROOT/security/deploy-security.sh"
  "$PIXELSTACK_ROOT/security/deploy-security.sh" "$@"
}

cmd_security() {
  local subcommand="${1:-help}"
  shift || true
  case "$subcommand" in
    regen-auth) security_regen_auth "$@" ;;
    change-password) security_change_password "$@" ;;
    add-user) security_add_user "$@" ;;
    rotate-secrets) security_rotate_secrets ;;
    ssl-email) cmd_ssl email "$@" ;;
    check-certs) cmd_ssl check-certs ;;
    validate) security_validate ;;
    config) security_config "$@" ;;
    up|start) security_up "$@" ;;
    down|stop) security_down "$@" ;;
    audit) security_audit ;;
    deploy) security_deploy "$@" ;;
    help|--help|-h) security_help ;;
    *)
      log_error "Invalid security command."
      security_help
      return 1
      ;;
  esac
}
