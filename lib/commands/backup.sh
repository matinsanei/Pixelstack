#!/bin/bash

backup_help() {
  echo -e "${WHITE}Backup:${NC}"
  echo -e "  ${GREEN}pixelstack backup create [dir]${NC}   - Create a PostgreSQL backup"
  echo -e "  ${GREEN}pixelstack backup restore <file>${NC} - Restore a PostgreSQL backup"
}

backup_create() {
  print_header
  ensure_docker_running
  db_env_defaults
  local backup_dir="${1:-$PIXELSTACK_ROOT/backups}"
  mkdir -p "$backup_dir"
  local timestamp
  timestamp="$(date +%Y%m%d_%H%M%S)"
  local backup_file="${backup_dir}/postgres_backup_${timestamp}.dump"

  confirm_action "Create database backup at ${backup_file}?" || return 0

  local container
  container="$(db_service_to_container "postgres-primary")"
  if ! docker_container_running "$container"; then
    log_error "postgres-primary is not running."
    return 1
  fi

  log_info "Creating backup..."
  docker exec -e PGPASSWORD="$POSTGRES_PASSWORD" "$container" \
    pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom \
    > "$backup_file"
  log_success "Backup created: $backup_file"
}

backup_restore() {
  print_header
  ensure_docker_running
  db_env_defaults
  local backup_file="${1:-}"
  if [ -z "$backup_file" ] || [ ! -f "$backup_file" ]; then
    log_error "Backup file is missing or invalid."
    return 1
  fi

  confirm_action "Restore backup from ${backup_file}?" || return 0

  local container
  container="$(db_service_to_container "postgres-primary")"
  if ! docker_container_running "$container"; then
    log_error "postgres-primary is not running."
    return 1
  fi

  log_warn "This operation will overwrite the database."
  confirm_action "Are you absolutely sure?" || return 0

  log_info "Restoring backup..."
  docker exec -i -e PGPASSWORD="$POSTGRES_PASSWORD" "$container" \
    pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists < "$backup_file"
  log_success "Restore completed successfully."
}

cmd_backup() {
  local subcommand="${1:-help}"
  shift || true
  case "$subcommand" in
    create) backup_create "$@" ;;
    restore) backup_restore "$@" ;;
    help|--help|-h) backup_help ;;
    *)
      log_error "Invalid backup command."
      backup_help
      return 1
      ;;
  esac
}
