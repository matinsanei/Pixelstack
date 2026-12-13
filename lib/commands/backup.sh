#!/bin/bash

backup_help() {
  echo -e "${WHITE}Backup:${NC}"
  echo -e "  ${GREEN}pixelstack backup create [dir]${NC}     - Backup all databases + MinIO (parallel)"
  echo -e "  ${GREEN}pixelstack backup restore <dir>${NC}    - Restore all databases + MinIO from dir"
  echo -e "  ${GREEN}pixelstack backup list [dir]${NC}      - List existing backups"
}

backup_create() {
  print_header
  ensure_docker_running
  load_env

  local pg_container saleor_container minio_container
  pg_container="$(db_service_to_container "postgres-primary")"
  saleor_container="$(db_service_to_container "saleor-db")"
  minio_container="$(db_service_to_container "minio-1")"

  local backup_dir="${1:-$PIXELSTACK_ROOT/backups}"
  local timestamp
  timestamp="$(date +%Y%m%d_%H%M%S)"
  local target_dir="${backup_dir}/${timestamp}"
  mkdir -p "$target_dir"

  # Ensure the backups dir is writable by the API container (uid 1001 / gid 1001)
  chown -R 1001:1001 "$backup_dir" 2>/dev/null || true

  local PG_USER="${POSTGRES_USER:-pixelstack}"
  local PG_PASS="${POSTGRES_PASSWORD:-pixelstack_secure_password_2025}"
  local SALEOR_PASS="${SALEOR_DB_PASSWORD:-strongSaleorPassword123}"
  local MINIO_USER="${MINIO_ROOT_USER:-pixelstack}"
  local MINIO_PASS="${MINIO_ROOT_PASSWORD:-pixelstack_minio_2025}"

  if ! docker_container_running "$pg_container"; then
    log_error "postgres-primary is not running."
    return 1
  fi

  confirm_action "Backup all databases + MinIO to ${target_dir}/?" || return 0

  local pids=()
  local err_count=0

  log_info "Starting parallel backup..."

  (
    docker exec -e PGPASSWORD="$PG_PASS" "$pg_container" \
      pg_dump -U "$PG_USER" -d pixelstack_db --format=custom \
      -f /tmp/pixelstack_db.backup 2>/dev/null \
    && docker cp "$pg_container":/tmp/pixelstack_db.backup "$target_dir/pixelstack_db.backup" \
    && docker exec "$pg_container" rm -f /tmp/pixelstack_db.backup \
    && echo "  pixelstack_db     ✓" \
    || echo "  pixelstack_db     ✗ FAILED"
  ) &
  pids+=($!)

  (
    docker exec -e PGPASSWORD="$PG_PASS" "$pg_container" \
      pg_dump -U "$PG_USER" -d strapi_core_db --format=custom \
      -f /tmp/strapi_core_db.backup 2>/dev/null \
    && docker cp "$pg_container":/tmp/strapi_core_db.backup "$target_dir/strapi_core_db.backup" \
    && docker exec "$pg_container" rm -f /tmp/strapi_core_db.backup \
    && echo "  strapi_core_db   ✓" \
    || echo "  strapi_core_db   ✗ FAILED"
  ) &
  pids+=($!)

  (
    docker exec -e PGPASSWORD="$SALEOR_PASS" "$saleor_container" \
      pg_dump -U saleor -d saleor --format=custom \
      -f /tmp/saleor_db.backup 2>/dev/null \
    && docker cp "$saleor_container":/tmp/saleor_db.backup "$target_dir/saleor_db.backup" \
    && docker exec "$saleor_container" rm -f /tmp/saleor_db.backup \
    && echo "  saleor_db        ✓" \
    || echo "  saleor_db        ✗ FAILED"
  ) &
  pids+=($!)

  (
    docker exec "$minio_container" mc alias set mycluster http://minio-lb:9000 "$MINIO_USER" "$MINIO_PASS" >/dev/null 2>&1 \
    && docker exec "$minio_container" mc mirror --overwrite mycluster/saleor-media/ /tmp/minio-saleor-media/ >/dev/null 2>&1 \
    && docker cp "$minio_container":/tmp/minio-saleor-media "$target_dir/minio-saleor-media" \
    && docker exec "$minio_container" rm -rf /tmp/minio-saleor-media \
    && echo "  minio/saleor-media   ✓" \
    || echo "  minio/saleor-media   ✗ FAILED"
  ) &
  pids+=($!)

  (
    docker exec "$minio_container" mc alias set mycluster http://minio-lb:9000 "$MINIO_USER" "$MINIO_PASS" >/dev/null 2>&1 \
    && docker exec "$minio_container" mc mirror --overwrite mycluster/strapi-uploads/ /tmp/minio-strapi-uploads/ >/dev/null 2>&1 \
    && docker cp "$minio_container":/tmp/minio-strapi-uploads "$target_dir/minio-strapi-uploads" \
    && docker exec "$minio_container" rm -rf /tmp/minio-strapi-uploads \
    && echo "  minio/strapi-uploads ✓" \
    || echo "  minio/strapi-uploads ✗ FAILED"
  ) &
  pids+=($!)

  for pid in "${pids[@]}"; do
    wait "$pid" || ((err_count++))
  done

  echo ""
  if [ "$err_count" -eq 0 ]; then
    log_success "All backups completed: $target_dir/"
    echo ""
    ls -lh "$target_dir"
  else
    log_warn "Backup finished with $err_count error(s). Check output above."
  fi
}

backup_restore() {
  print_header
  ensure_docker_running
  load_env

  local pg_container saleor_container minio_container
  pg_container="$(db_service_to_container "postgres-primary")"
  saleor_container="$(db_service_to_container "saleor-db")"
  minio_container="$(db_service_to_container "minio-1")"

  local target_dir="${1:-}"
  if [ -z "$target_dir" ] || [ ! -d "$target_dir" ]; then
    log_error "Backup directory is missing or invalid: $target_dir"
    return 1
  fi

  local PG_USER="${POSTGRES_USER:-pixelstack}"
  local PG_PASS="${POSTGRES_PASSWORD:-pixelstack_secure_password_2025}"
  local SALEOR_PASS="${SALEOR_DB_PASSWORD:-strongSaleorPassword123}"
  local MINIO_USER="${MINIO_ROOT_USER:-pixelstack}"
  local MINIO_PASS="${MINIO_ROOT_PASSWORD:-pixelstack_minio_2025}"

  log_warn "This will DROP and recreate all databases from: $target_dir/"
  confirm_action "Are you absolutely sure?" || return 0

  log_info "Restoring databases..."

  if [ -f "$target_dir/pixelstack_db.backup" ]; then
    docker exec -e PGPASSWORD="$PG_PASS" "$pg_container" psql -U "$PG_USER" -d postgres \
      -c "DROP DATABASE IF EXISTS pixelstack_db;" \
      -c "CREATE DATABASE pixelstack_db OWNER $PG_USER;" >/dev/null 2>&1
    docker cp "$target_dir/pixelstack_db.backup" "$pg_container":/tmp/pixelstack_db.backup
    docker exec -e PGPASSWORD="$PG_PASS" "$pg_container" pg_restore -U "$PG_USER" -d pixelstack_db --clean --if-exists --no-owner /tmp/pixelstack_db.backup 2>/dev/null || true
    docker exec "$pg_container" rm -f /tmp/pixelstack_db.backup
    log_success "pixelstack_db restored"
  else
    log_warn "pixelstack_db backup not found, skipping."
  fi

  if [ -f "$target_dir/strapi_core_db.backup" ]; then
    docker exec -e PGPASSWORD="$PG_PASS" "$pg_container" psql -U "$PG_USER" -d postgres \
      -c "DROP DATABASE IF EXISTS strapi_core_db;" \
      -c "CREATE DATABASE strapi_core_db OWNER $PG_USER;" >/dev/null 2>&1
    docker cp "$target_dir/strapi_core_db.backup" "$pg_container":/tmp/strapi_core_db.backup
    docker exec -e PGPASSWORD="$PG_PASS" "$pg_container" pg_restore -U "$PG_USER" -d strapi_core_db --clean --if-exists --no-owner /tmp/strapi_core_db.backup 2>/dev/null || true
    docker exec "$pg_container" rm -f /tmp/strapi_core_db.backup
    log_success "strapi_core_db restored"
  else
    log_warn "strapi_core_db backup not found, skipping."
  fi

  if [ -f "$target_dir/saleor_db.backup" ]; then
    docker exec -e PGPASSWORD="$SALEOR_PASS" "$saleor_container" psql -U saleor -d postgres \
      -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='saleor' AND pid <> pg_backend_pid();" >/dev/null 2>&1 || true
    docker exec -e PGPASSWORD="$SALEOR_PASS" "$saleor_container" psql -U saleor -d postgres \
      -c "DROP DATABASE IF EXISTS saleor;" \
      -c "CREATE DATABASE saleor OWNER saleor;" >/dev/null 2>&1
    docker cp "$target_dir/saleor_db.backup" "$saleor_container":/tmp/saleor_db.backup
    docker exec -e PGPASSWORD="$SALEOR_PASS" "$saleor_container" pg_restore -U saleor -d saleor --clean --if-exists --no-owner /tmp/saleor_db.backup 2>/dev/null || true
    docker exec "$saleor_container" rm -f /tmp/saleor_db.backup
    log_success "saleor_db restored"
  else
    log_warn "saleor_db backup not found, skipping."
  fi

  if [ -d "$target_dir/minio-saleor-media" ] || [ -d "$target_dir/minio-strapi-uploads" ]; then
    docker exec "$minio_container" mc alias set mycluster http://minio-lb:9000 "$MINIO_USER" "$MINIO_PASS" >/dev/null 2>&1

    if [ -d "$target_dir/minio-saleor-media" ]; then
      docker cp "$target_dir/minio-saleor-media" "$minio_container":/tmp/minio-saleor-media
      docker exec "$minio_container" mc mb mycluster/saleor-media >/dev/null 2>&1 || true
      docker exec "$minio_container" mc mirror --overwrite /tmp/minio-saleor-media/ mycluster/saleor-media/ >/dev/null 2>&1
      docker exec "$minio_container" rm -rf /tmp/minio-saleor-media
      log_success "minio/saleor-media restored"
    fi

    if [ -d "$target_dir/minio-strapi-uploads" ]; then
      docker cp "$target_dir/minio-strapi-uploads" "$minio_container":/tmp/minio-strapi-uploads
      docker exec "$minio_container" mc mb mycluster/strapi-uploads >/dev/null 2>&1 || true
      docker exec "$minio_container" mc mirror --overwrite /tmp/minio-strapi-uploads/ mycluster/strapi-uploads/ >/dev/null 2>&1
      docker exec "$minio_container" rm -rf /tmp/minio-strapi-uploads
      log_success "minio/strapi-uploads restored"
    fi
  else
    log_warn "No MinIO backups found, skipping."
  fi

  echo ""
  log_success "Restore completed."
}

backup_list() {
  local backup_dir="${1:-$PIXELSTACK_ROOT/backups}"
  if [ ! -d "$backup_dir" ]; then
    log_error "No backups directory found at $backup_dir"
    return 1
  fi

  echo -e "\n${WHITE}Available backups:${NC}\n"
  local found=0
  for dir in "$backup_dir"/*/; do
    [ -d "$dir" ] || continue
    found=1
    local name
    name="$(basename "$dir")"
    local size
    size="$(du -sh "$dir" 2>/dev/null | cut -f1)"
    echo -e "  ${GREEN}${name}${NC}  (${size})"
    ls -1 "$dir" 2>/dev/null | sed 's/^/    /'
    echo ""
  done

  if [ "$found" -eq 0 ]; then
    log_warn "No backups found in $backup_dir"
  fi
}

cmd_backup() {
  local subcommand="${1:-help}"
  shift || true
  case "$subcommand" in
    create)   backup_create "$@" ;;
    restore)  backup_restore "$@" ;;
    list)     backup_list "$@" ;;
    help|--help|-h) backup_help ;;
    *)
      log_error "Invalid backup command."
      backup_help
      return 1
      ;;
  esac
}
