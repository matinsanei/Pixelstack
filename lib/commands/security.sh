#!/bin/bash

security_help() {
  echo -e "${WHITE}دستورات امنیتی:${NC}"
  echo -e "  ${GREEN}pixelstack security regen-auth [pass]${NC}       - بازتولید رمز BasicAuth"
  echo -e "  ${GREEN}pixelstack security change-password <user> <pass>${NC} - تغییر رمز Authelia"
  echo -e "  ${GREEN}pixelstack security add-user <user> <pass> [email] [group]${NC}"
  echo -e "  ${GREEN}pixelstack security rotate-secrets${NC}          - چرخش Secrets Authelia"
  echo -e "  ${GREEN}pixelstack security ssl-email <email>${NC}       - تنظیم ایمیل Let's Encrypt"
  echo -e "  ${GREEN}pixelstack security check-certs${NC}            - بررسی وضعیت cert‌ها"
}

security_regen_auth() {
  print_header
  local new_pass="${1:-}"
  confirm_action "بازسازی رمز BasicAuth انجام شود؟" || return 0
  if [ -z "$new_pass" ]; then
    new_pass=$(openssl rand -base64 14 | tr -d '=/+' | head -c 16)
    log_warn "رمز جدید تولید شد: ${new_pass}"
  fi
  local new_hash
  new_hash=$(openssl passwd -apr1 "$new_pass")
  local safe_hash
  safe_hash=$(printf '%s' "$new_hash" | sed -e 's/[&\\/]/\\&/g')
  local middleware_file="$PIXELSTACK_ROOT/traefik/middlewares.yml"
  require_file "$middleware_file"
  sed -i "s|\"admin:[^\"]*\"|\"admin:$safe_hash\"|g" "$middleware_file"
  set_env_value "MONITOR_ADMIN_PASS" "$new_pass"
  log_success "رمز BasicAuth به‌روزرسانی شد."
  log_info "کاربر: admin"
  log_info "رمز: $new_pass"
  log_warn "برای اعمال، Traefik را ریستارت کنید."
}

security_change_password() {
  print_header
  local username="${1:-admin}"
  local password="${2:-}"
  if [ -z "$password" ]; then
    log_error "رمز جدید را وارد کنید."
    return 1
  fi
  confirm_action "تغییر رمز کاربر ${username} انجام شود؟" || return 0
  local new_hash
  new_hash=$(docker run --rm authelia/authelia:latest authelia crypto hash generate argon2 --password "$password" 2>/dev/null | grep -oP '\$argon2.*')
  if [ -z "$new_hash" ]; then
    log_error "تولید هش ناموفق بود. (Docker فعال است؟)"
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
    raise SystemExit("الگوی کاربر پیدا نشد.")
path.write_text(new_content)
PY
  then
    log_error "به‌روزرسانی فایل کاربران Authelia ناموفق بود."
    return 1
  fi
  log_success "رمز کاربر ${username} تغییر کرد."
}

security_add_user() {
  print_header
  local username="${1:-}"
  local password="${2:-}"
  local email="${3:-${1}@pixelstack.cloud}"
  local group="${4:-monitoring}"
  if [ -z "$username" ] || [ -z "$password" ]; then
    log_error "نام کاربری و رمز عبور الزامی است."
    return 1
  fi
  confirm_action "کاربر جدید ${username} اضافه شود؟" || return 0
  local new_hash
  new_hash=$(docker run --rm authelia/authelia:latest authelia crypto hash generate argon2 --password "$password" 2>/dev/null | grep -oP '\$argon2.*')
  if [ -z "$new_hash" ]; then
    log_error "تولید هش ناموفق بود."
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
  log_success "کاربر ${username} اضافه شد."
  if [ "$group" = "admins" ]; then
    log_warn "کاربر در گروه admins است و باید TOTP فعال کند."
    log_info "https://auth.pixelstack.cloud"
  fi
}

security_rotate_secrets() {
  print_header
  confirm_action "چرخش Secrets Authelia انجام شود؟" || return 0
  local new_jwt
  local new_session
  local new_storage
  new_jwt=$(openssl rand -hex 32)
  new_session=$(openssl rand -hex 32)
  new_storage=$(openssl rand -hex 32)
  set_env_value "AUTHELIA_JWT_SECRET" "$new_jwt"
  set_env_value "AUTHELIA_SESSION_SECRET" "$new_session"
  set_env_value "AUTHELIA_STORAGE_ENCRYPTION_KEY" "$new_storage"
  log_success "Secrets به‌روزرسانی شد."
  log_warn "برای اعمال، Authelia را ریستارت کنید."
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
    help|--help|-h) security_help ;;
    *)
      log_error "دستور نامعتبر در بخش security."
      security_help
      return 1
      ;;
  esac
}
