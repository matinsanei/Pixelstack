#!/bin/bash

core_help() {
  echo -e "${WHITE}Core:${NC}"
  echo -e "  ${GREEN}pixelstack up|start [--build] [service...]${NC} - Start all or selected services"
  echo -e "  ${GREEN}pixelstack down|stop [service...]${NC} - Stop all or selected Docker Compose services"
  echo -e "  ${GREEN}pixelstack restart [service...]${NC}   - Restart all or selected services"
  echo -e "  ${GREEN}pixelstack status [service...]${NC}    - Show service status"
  echo -e "  ${GREEN}pixelstack logs [service]${NC}    - Follow service logs"
  echo -e "  ${GREEN}pixelstack compose <args>${NC}    - Run Docker Compose with PixelStack env files"
}

core_normalize_services() {
  CORE_SERVICE_ARGS=()
  local service_name
  for service_name in "$@"; do
    case "$service_name" in
      custom|api|custom-api) CORE_SERVICE_ARGS+=("custom-api") ;;
      web|frontend|web-frontend) CORE_SERVICE_ARGS+=("web-frontend") ;;
      admin|admin-frontend) CORE_SERVICE_ARGS+=("admin-frontend") ;;
      cms|strapi|strapi-enterprise) CORE_SERVICE_ARGS+=("strapi-enterprise") ;;
      saleor|saleor-api) CORE_SERVICE_ARGS+=("saleor-api") ;;
      saleor-worker|worker) CORE_SERVICE_ARGS+=("saleor-worker") ;;
      artemis|artemis-api) CORE_SERVICE_ARGS+=("artemis-api") ;;
      artemis-frontend) CORE_SERVICE_ARGS+=("artemis-frontend") ;;
      db|postgres|postgres-primary) CORE_SERVICE_ARGS+=("postgres-primary") ;;
      redis|redis-master) CORE_SERVICE_ARGS+=("redis-master") ;;
      traefik|proxy) CORE_SERVICE_ARGS+=("traefik") ;;
      *) CORE_SERVICE_ARGS+=("$service_name") ;;
    esac
  done
}

core_service_label() {
  if [ "${#CORE_SERVICE_ARGS[@]}" -eq 0 ]; then
    echo "all services"
  else
    printf '%s ' "${CORE_SERVICE_ARGS[@]}"
  fi
}

# ── Varnish backend DNS pinning guard ─────────────────────────────────────
# Root cause (Oct 2026 incident): Varnish resolves backend hostnames ONCE at
# VCL load. If web-frontend is (re)created afterwards with a new container
# IP, Varnish keeps dialing the stale IP → 503 "Backend fetch failed" on
# every request (all backends sick) while direct curl to web-frontend is 200.
# depends_on: service_healthy only orders FIRST start, not later recreates.
# So after any up touching web-frontend (or everything), wait for
# web-frontend healthy, then force-recreate varnish-cache LAST so it pins
# the current backend IP. Never fails the deploy (warn-only).
core_wait_healthy() {
  local container="$1" timeout_s="${2:-180}" elapsed=0 status=""
  while [ "$elapsed" -lt "$timeout_s" ]; do
    status="$(docker inspect --format='{{.State.Health.Status}}' "$container" 2>/dev/null || echo "missing")"
    [ "$status" = "healthy" ] && return 0
    sleep 5
    elapsed=$((elapsed + 5))
  done
  return 1
}

core_refresh_varnish() {
  local services_csv=" $* "
  local touches_web=0 touches_varnish=0
  [ $# -eq 0 ] && { touches_web=1; touches_varnish=1; }
  case "$services_csv" in *" web-frontend "*) touches_web=1 ;; esac
  case "$services_csv" in *" varnish-cache "*) touches_varnish=1 ;; esac
  if [ "$touches_web" -eq 0 ] && [ "$touches_varnish" -eq 0 ]; then
    return 0
  fi
  dc config --services 2>/dev/null | grep -qx "varnish-cache" || return 0
  log_info "Ordering guard: waiting for web-frontend (healthy) before refreshing varnish-cache..."
  local web_cid varnish_cid
  web_cid="$(dc ps -q web-frontend 2>/dev/null | head -1)"
  if [ -z "$web_cid" ]; then
    log_warn "web-frontend container not found, skipping varnish refresh."
    return 0
  fi
  if ! core_wait_healthy "$web_cid" 180; then
    log_warn "web-frontend not healthy after 180s; recreating varnish-cache anyway."
  fi
  dc up -d --force-recreate --no-deps varnish-cache >/dev/null 2>&1 || {
    log_warn "varnish-cache recreate failed."
    return 0
  }
  varnish_cid="$(dc ps -q varnish-cache 2>/dev/null | head -1)"
  if [ -n "$varnish_cid" ] && core_wait_healthy "$varnish_cid" 180; then
    log_success "varnish-cache healthy with fresh backend DNS."
  else
    log_warn "varnish-cache not healthy yet — run: pixelstack status; docker logs varnish-cache"
  fi
  return 0
}

core_up() {
  print_header
  ensure_docker_running
  ensure_compose_file
  ensure_resources_file
  ensure_backup_dir
  local build_requested=0
  local requested_services=()
  local argument
  for argument in "$@"; do
    case "$argument" in
      --build) build_requested=1 ;;
      --no-build) build_requested=0 ;;
      *) requested_services+=("$argument") ;;
    esac
  done
  core_normalize_services "${requested_services[@]}"
  local target_label
  target_label="$(core_service_label)"
  confirm_action "Start ${target_label}?" || return 0
  log_info "Starting ${target_label}..."
  local compose_up_args=(up -d)
  if [ "$build_requested" = "1" ]; then
    compose_up_args+=(--build)
  fi
  dc "${compose_up_args[@]}" "${CORE_SERVICE_ARGS[@]}"
  log_success "Start command completed for ${target_label}."
  core_refresh_varnish "${CORE_SERVICE_ARGS[@]}"
}

core_down() {
  print_header
  ensure_docker_running
  ensure_compose_file
  core_normalize_services "$@"
  local target_label
  target_label="$(core_service_label)"
  confirm_action "Stop ${target_label}?" || return 0
  log_info "Stopping ${target_label}..."
  if [ "${#CORE_SERVICE_ARGS[@]}" -eq 0 ]; then
    dc down
  else
    dc stop "${CORE_SERVICE_ARGS[@]}"
  fi
  log_success "Stop command completed for ${target_label}."
}

core_restart() {
  print_header
  ensure_docker_running
  ensure_compose_file
  ensure_resources_file
  core_normalize_services "$@"
  local target_label
  target_label="$(core_service_label)"
  confirm_action "Restart ${target_label}?" || return 0
  if [ "${#CORE_SERVICE_ARGS[@]}" -eq 0 ]; then
    log_info "Stopping all services..."
    dc down
    log_info "Starting all services..."
    dc up -d
  else
    log_info "Restarting ${target_label}..."
    dc restart "${CORE_SERVICE_ARGS[@]}"
  fi
  log_success "Restart command completed for ${target_label}."
  # NOTE: `dc restart` preserves container IPs (no Varnish staleness), but a
  # full down+up recreates everything — refresh varnish last in that case.
  # Targeted restarts including web-frontend are harmless to refresh too.
  core_refresh_varnish "${CORE_SERVICE_ARGS[@]}"
}

core_status() {
  print_header
  ensure_docker_running
  ensure_compose_file
  core_normalize_services "$@"
  log_info "Service status:"
  dc ps "${CORE_SERVICE_ARGS[@]}"
}

core_logs() {
  print_header
  ensure_docker_running
  ensure_compose_file
  local service="${1:-}"
  if [ -n "$service" ]; then
    log_info "Following logs for service: ${service}"
    dc logs -f "$service"
  else
    log_info "Following logs for all services"
    dc logs -f
  fi
}

core_compose() {
  ensure_compose_file
  dc "$@"
}

cmd_core() {
  local subcommand="${1:-help}"
  shift || true
  case "$subcommand" in
    up|start) core_up "$@" ;;
    down|stop) core_down "$@" ;;
    restart) core_restart "$@" ;;
    status) core_status "$@" ;;
    logs) core_logs "$@" ;;
    compose) core_compose "$@" ;;
    help|--help|-h) core_help ;;
    *)
      log_error "Invalid core command."
      core_help
      return 1
      ;;
  esac
}
