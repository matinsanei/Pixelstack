#!/bin/bash

backup_help() {
  echo -e "${WHITE}دستورات بکاپ:${NC}"
  echo -e "  ${GREEN}pixelstack backup create [dir]${NC}   - ایجاد بکاپ از دیتابیس"
  echo -e "  ${GREEN}pixelstack backup restore <file>${NC} - بازیابی بکاپ دیتابیس"
}

backup_create() {
  print_header
  ensure_docker_running
  db_env_defaults
  local backup_dir="${1:-$PIXELSTACK_ROOT/backups}"
  mkdir -p "$backup_dir"
  local timestamp
  timestamp="$(date +%Y%m%d_%H%M%S)"
  local backup_file="${backup_dir}/postgres_backup_${timestamp}.dump.gz"

  confirm_action "ایجاد بکاپ دیتابیس در ${backup_file} انجام شود؟" || return 0

  local container
  container="$(db_service_to_container "postgres-primary")"
  if ! docker_container_running "$container"; then
    log_error "postgres-primary در حال اجرا نیست."
    return 1
  fi

  log_info "در حال ایجاد بکاپ..."
  docker exec -e PGPASSWORD="$POSTGRES_PASSWORD" "$container" \
    pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom \
    | gzip > "$backup_file"
  log_success "بکاپ ایجاد شد: $backup_file"
}

backup_restore() {
  print_header
  ensure_docker_running
  db_env_defaults
  local backup_file="${1:-}"
  if [ -z "$backup_file" ] || [ ! -f "$backup_file" ]; then
    log_error "فایل بکاپ معتبر نیست."
    return 1
  fi

  confirm_action "بازیابی بکاپ از ${backup_file} انجام شود؟" || return 0

  local container
  container="$(db_service_to_container "postgres-primary")"
  if ! docker_container_running "$container"; then
    log_error "postgres-primary در حال اجرا نیست."
    return 1
  fi

  log_warn "این عملیات دیتابیس را بازنویسی می‌کند."
  confirm_action "از ادامه مطمئن هستید؟" || return 0

  log_info "در حال بازیابی بکاپ..."
  gunzip -c "$backup_file" | docker exec -i -e PGPASSWORD="$POSTGRES_PASSWORD" "$container" \
    pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists
  log_success "بازیابی با موفقیت انجام شد."
}

cmd_backup() {
  local subcommand="${1:-help}"
  shift || true
  case "$subcommand" in
    create) backup_create "$@" ;;
    restore) backup_restore "$@" ;;
    help|--help|-h) backup_help ;;
    *)
      log_error "دستور نامعتبر در بخش backup."
      backup_help
      return 1
      ;;
  esac
}
