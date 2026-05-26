#!/bin/bash

ACME_TLS_REGEX='--certificatesresolvers\.letsencrypt\.acme\.tlschallenge=true'
ACME_EMAIL_REGEX='--certificatesresolvers\.letsencrypt\.acme\.email='
ACME_STORAGE_REGEX='--certificatesresolvers\.letsencrypt\.acme\.storage=/letsencrypt/acme.json'
ACME_VOLUME_REGEX='\./traefik/letsencrypt:/letsencrypt'
# These patterns are used by grep/sed; escaped dots match literal dots in docker-compose.yml.

ssl_help() {
  echo -e "${WHITE}SSL/TLS:${NC}"
  echo -e "  ${GREEN}pixelstack ssl status${NC}                  - Show SSL mode and certificate status"
  echo -e "  ${GREEN}pixelstack ssl letsencrypt enable${NC}     - Enable Let's Encrypt"
  echo -e "  ${GREEN}pixelstack ssl letsencrypt disable${NC}    - Disable Let's Encrypt"
  echo -e "  ${GREEN}pixelstack ssl selfsigned enable${NC}      - Use self-signed certificates"
  echo -e "  ${GREEN}pixelstack ssl email <email>${NC}          - Set Let's Encrypt email"
  echo -e "  ${GREEN}pixelstack ssl check-certs${NC}            - Check certificate status"
}

ssl_acme_enabled() {
  grep -q "^[[:space:]]*-[[:space:]]*\"${ACME_TLS_REGEX}\"" \
    "$PIXELSTACK_ROOT/docker-compose.yml"
}

ssl_enable_acme_lines() {
  local compose="$PIXELSTACK_ROOT/docker-compose.yml"
  sed -i "s|^[[:space:]]*#\\([[:space:]]*-[[:space:]]*\"${ACME_TLS_REGEX}\"\\)|\\1|" "$compose"
  sed -i "s|^[[:space:]]*#\\([[:space:]]*-[[:space:]]*\"${ACME_EMAIL_REGEX}.*\"\\)|\\1|" "$compose"
  sed -i "s|^[[:space:]]*#\\([[:space:]]*-[[:space:]]*\"${ACME_STORAGE_REGEX}\"\\)|\\1|" "$compose"
  sed -i "s|^[[:space:]]*#\\([[:space:]]*-[[:space:]]*\"${ACME_VOLUME_REGEX}\"\\)|\\1|" "$compose"
  if ! grep -q 'entrypoints.websecure.http.tls.certresolver=letsencrypt' "$compose"; then
    sed -i '/--entrypoints.websecure.address=:443/a\      - "--entrypoints.websecure.http.tls.certresolver=letsencrypt"' "$compose"
  fi
}

ssl_disable_acme_lines() {
  local compose="$PIXELSTACK_ROOT/docker-compose.yml"
  sed -i "s|^[[:space:]]*-[[:space:]]*\"${ACME_TLS_REGEX}\"|# &|" "$compose"
  sed -i "s|^[[:space:]]*-[[:space:]]*\"${ACME_EMAIL_REGEX}.*\"|# &|" "$compose"
  sed -i "s|^[[:space:]]*-[[:space:]]*\"${ACME_STORAGE_REGEX}\"|# &|" "$compose"
  sed -i "s|^[[:space:]]*-[[:space:]]*\"${ACME_VOLUME_REGEX}\"|# &|" "$compose"
  sed -i '/entrypoints.websecure.http.tls.certresolver=letsencrypt/d' "$compose"
}

ssl_prepare_acme_storage() {
  mkdir -p "$PIXELSTACK_ROOT/traefik/letsencrypt"
  local acme_file="$PIXELSTACK_ROOT/traefik/letsencrypt/acme.json"
  if [ ! -f "$acme_file" ]; then
    touch "$acme_file"
  fi
  chmod 600 "$acme_file"
}

ssl_set_email() {
  local email="${1:-}"
  if [ -z "$email" ]; then
    log_error "Email is required."
    return 1
  fi
  set_env_value "LETSENCRYPT_EMAIL" "$email"
  log_success "Let's Encrypt email set: $email"
}

ssl_status() {
  print_header
  ensure_compose_file
  if ssl_acme_enabled; then
    log_success "Current SSL mode: Let's Encrypt is enabled."
  else
    log_warn "Current SSL mode: self-signed certificates are active."
  fi
  ssl_check_certs
}

ssl_check_certs() {
  local acme_file="$PIXELSTACK_ROOT/traefik/letsencrypt/acme.json"
  if [ -f "$acme_file" ]; then
    log_success "acme.json exists."
    if ! command -v python3 >/dev/null 2>&1; then
      log_warn "python3 is not installed; certificate details cannot be parsed."
      return 0
    fi
    python3 - <<'PY'
import json
import os
from pathlib import Path

root = os.environ.get("PIXELSTACK_ROOT", ".")
path = Path(root) / "traefik/letsencrypt/acme.json"
try:
    data = json.loads(path.read_text())
    resolver = data.get("letsencrypt", {})
    certs = resolver.get("Certificates", [])
    if not certs:
        print("  No certificates have been issued yet.")
    for cert in certs:
        domain = cert.get("domain", {}).get("main", "unknown")
        print(f"  Domain: {domain}")
except Exception as exc:
    print(f"  Failed to read acme.json: {exc}")
PY
  else
    log_warn "acme.json was not found. Let's Encrypt is not active yet."
  fi
}

ssl_enable_letsencrypt() {
  print_header
  ensure_compose_file
  local override_file="$PIXELSTACK_ROOT/docker-compose.override.yml"
  if [ -f "$override_file" ]; then
    log_warn "docker-compose.override.yml enables development mode."
    if confirm_action "Move this file to .dev before enabling Let's Encrypt?"; then
      mv "$override_file" "$override_file.dev"
      log_success "Override file moved to ${override_file}.dev."
    else
      log_warn "Let's Encrypt settings may not apply while the development override is active."
    fi
  fi
  load_env
  if [ -z "${LETSENCRYPT_EMAIL:-}" ]; then
    read -r -p "Enter Let's Encrypt email: " email
    ssl_set_email "$email"
  fi
  confirm_action "Enable Let's Encrypt?" || return 0
  ssl_prepare_acme_storage
  ssl_enable_acme_lines
  log_success "Let's Encrypt settings applied."
  if confirm_action "Restart Traefik?"; then
    ensure_docker_running
    dc restart traefik
  fi
}

ssl_disable_letsencrypt() {
  print_header
  ensure_compose_file
  confirm_action "Switch back to self-signed certificates?" || return 0
  ssl_disable_acme_lines
  log_success "Let's Encrypt settings disabled."
  if confirm_action "Restart Traefik?"; then
    ensure_docker_running
    dc restart traefik
  fi
}

ssl_enable_selfsigned() {
  ssl_disable_letsencrypt
}

cmd_ssl() {
  local subcommand="${1:-help}"
  shift || true
  case "$subcommand" in
    status) ssl_status ;;
    check-certs) ssl_check_certs ;;
    email) ssl_set_email "$@" ;;
    letsencrypt)
      case "${1:-}" in
        enable) ssl_enable_letsencrypt ;;
        disable) ssl_disable_letsencrypt ;;
        *) ssl_help ;;
      esac
      ;;
    selfsigned)
      case "${1:-}" in
        enable) ssl_enable_selfsigned ;;
        *) ssl_help ;;
      esac
      ;;
    help|--help|-h) ssl_help ;;
    *)
      log_error "Invalid SSL command."
      ssl_help
      return 1
      ;;
  esac
}
