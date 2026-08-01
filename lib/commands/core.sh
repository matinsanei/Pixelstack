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
