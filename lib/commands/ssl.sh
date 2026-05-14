#!/bin/bash

ssl_help() {
  echo -e "${WHITE}دستورات SSL:${NC}"
  echo -e "  ${GREEN}pixelstack ssl status${NC}                  - بررسی وضعیت SSL"
  echo -e "  ${GREEN}pixelstack ssl letsencrypt enable${NC}     - فعال‌سازی Let's Encrypt"
  echo -e "  ${GREEN}pixelstack ssl letsencrypt disable${NC}    - غیرفعال‌سازی Let's Encrypt"
  echo -e "  ${GREEN}pixelstack ssl selfsigned enable${NC}      - استفاده از گواهی self-signed"
  echo -e "  ${GREEN}pixelstack ssl email <email>${NC}          - تنظیم ایمیل Let's Encrypt"
  echo -e "  ${GREEN}pixelstack ssl check-certs${NC}            - بررسی وضعیت cert‌ها"
}

ssl_acme_enabled() {
  grep -q '^[[:space:]]*-[[:space:]]*"--certificatesresolvers\.letsencrypt\.acme\.tlschallenge=true"' \
    "$PIXELSTACK_ROOT/docker-compose.yml"
}

ssl_enable_acme_lines() {
  local compose="$PIXELSTACK_ROOT/docker-compose.yml"
  sed -i 's|^[[:space:]]*#\([[:space:]]*-[[:space:]]*"--certificatesresolvers\.letsencrypt\.acme\.tlschallenge=true"\)|\1|' "$compose"
  sed -i 's|^[[:space:]]*#\([[:space:]]*-[[:space:]]*"--certificatesresolvers\.letsencrypt\.acme\.email=.*"\)|\1|' "$compose"
  sed -i 's|^[[:space:]]*#\([[:space:]]*-[[:space:]]*"--certificatesresolvers\.letsencrypt\.acme\.storage=.*"\)|\1|' "$compose"
  sed -i 's|^[[:space:]]*#\([[:space:]]*-[[:space:]]*"\./traefik/letsencrypt:/letsencrypt"\)|\1|' "$compose"
  if ! grep -q 'entrypoints.websecure.http.tls.certresolver=letsencrypt' "$compose"; then
    sed -i '/--entrypoints.websecure.address=:443/a\      - "--entrypoints.websecure.http.tls.certresolver=letsencrypt"' "$compose"
  fi
}

ssl_disable_acme_lines() {
  local compose="$PIXELSTACK_ROOT/docker-compose.yml"
  sed -i 's|^[[:space:]]*-[[:space:]]*"--certificatesresolvers\.letsencrypt\.acme\.tlschallenge=true"|#      - "--certificatesresolvers.letsencrypt.acme.tlschallenge=true"|' "$compose"
  sed -i 's|^[[:space:]]*-[[:space:]]*"--certificatesresolvers\.letsencrypt\.acme\.email=.*"|#      - "--certificatesresolvers.letsencrypt.acme.email=${LETSENCRYPT_EMAIL:-admin@pixelstack.cloud}"|' "$compose"
  sed -i 's|^[[:space:]]*-[[:space:]]*"--certificatesresolvers\.letsencrypt\.acme\.storage=.*"|#      - "--certificatesresolvers.letsencrypt.acme.storage=/letsencrypt/acme.json"|' "$compose"
  sed -i 's|^[[:space:]]*-[[:space:]]*"\./traefik/letsencrypt:/letsencrypt"|# - "./traefik/letsencrypt:/letsencrypt"|' "$compose"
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
    log_error "ایمیل نامعتبر است."
    return 1
  fi
  set_env_value "LETSENCRYPT_EMAIL" "$email"
  log_success "ایمیل Let's Encrypt تنظیم شد: $email"
}

ssl_status() {
  print_header
  ensure_compose_file
  if ssl_acme_enabled; then
    log_success "حالت فعلی SSL: Let's Encrypt فعال است."
  else
    log_warn "حالت فعلی SSL: گواهی self-signed فعال است."
  fi
  ssl_check_certs
}

ssl_check_certs() {
  local acme_file="$PIXELSTACK_ROOT/traefik/letsencrypt/acme.json"
  if [ -f "$acme_file" ]; then
    log_success "فایل acme.json وجود دارد."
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
        print("  هنوز هیچ گواهی‌ای صادر نشده است.")
    for cert in certs:
        domain = cert.get("domain", {}).get("main", "unknown")
        print(f"  دامنه: {domain}")
except Exception:
    print("  acme.json قابل خواندن نیست یا هنوز خالی است.")
PY
  else
    log_warn "acme.json یافت نشد. Let's Encrypt هنوز فعال نشده است."
  fi
}

ssl_enable_letsencrypt() {
  print_header
  ensure_compose_file
  local override_file="$PIXELSTACK_ROOT/docker-compose.override.yml"
  if [ -f "$override_file" ]; then
    log_warn "فایل docker-compose.override.yml حالت توسعه را فعال می‌کند."
    if confirm_action "آیا می‌خواهید این فایل به حالت .dev منتقل شود؟"; then
      mv "$override_file" "$override_file.dev"
      log_success "فایل override به ${override_file}.dev منتقل شد."
    else
      log_warn "ممکن است تنظیمات Let’s Encrypt اعمال نشود."
    fi
  fi
  load_env
  if [ -z "${LETSENCRYPT_EMAIL:-}" ]; then
    read -r -p "ایمیل Let's Encrypt را وارد کنید: " email
    ssl_set_email "$email"
  fi
  confirm_action "فعال‌سازی Let's Encrypt انجام شود؟" || return 0
  ssl_prepare_acme_storage
  ssl_enable_acme_lines
  log_success "تنظیمات Let's Encrypt اعمال شد."
  if confirm_action "Traefik ریستارت شود؟"; then
    ensure_docker_running
    dc restart traefik
  fi
}

ssl_disable_letsencrypt() {
  print_header
  ensure_compose_file
  confirm_action "بازگشت به گواهی self-signed انجام شود؟" || return 0
  ssl_disable_acme_lines
  log_success "تنظیمات Let's Encrypt غیرفعال شد."
  if confirm_action "Traefik ریستارت شود؟"; then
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
      log_error "دستور نامعتبر در بخش SSL."
      ssl_help
      return 1
      ;;
  esac
}
