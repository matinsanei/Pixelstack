#!/bin/bash

core_help() {
  echo -e "${WHITE}دستورات اصلی:${NC}"
  echo -e "  ${GREEN}pixelstack up|start${NC}          - اجرای همه سرویس‌ها"
  echo -e "  ${GREEN}pixelstack down|stop${NC}         - توقف همه سرویس‌ها"
  echo -e "  ${GREEN}pixelstack restart${NC}           - راه‌اندازی مجدد سرویس‌ها"
  echo -e "  ${GREEN}pixelstack status${NC}            - نمایش وضعیت سرویس‌ها"
  echo -e "  ${GREEN}pixelstack logs [service]${NC}    - مشاهده لاگ‌ها"
}

core_up() {
  print_header
  ensure_docker_running
  ensure_compose_file
  ensure_resources_file
  confirm_action "اجرای همه سرویس‌ها انجام شود؟" || return 0
  log_info "در حال اجرای سرویس‌ها..."
  dc up -d --build
  log_success "همه سرویس‌ها اجرا شدند."
}

core_down() {
  print_header
  ensure_docker_running
  ensure_compose_file
  confirm_action "همه سرویس‌ها متوقف شوند؟" || return 0
  log_info "در حال توقف سرویس‌ها..."
  dc down
  log_success "همه سرویس‌ها متوقف شدند."
}

core_restart() {
  print_header
  ensure_docker_running
  ensure_compose_file
  ensure_resources_file
  confirm_action "همه سرویس‌ها ریستارت شوند؟" || return 0
  log_info "در حال توقف سرویس‌ها..."
  dc down
  log_info "در حال اجرای سرویس‌ها..."
  dc up -d --build
  log_success "ریستارت کامل انجام شد."
}

core_status() {
  print_header
  ensure_docker_running
  ensure_compose_file
  log_info "وضعیت سرویس‌ها:"
  dc ps
}

core_logs() {
  print_header
  ensure_docker_running
  ensure_compose_file
  local service="${1:-}"
  if [ -n "$service" ]; then
    log_info "نمایش لاگ‌های سرویس ${service}"
    dc logs -f "$service"
  else
    log_info "نمایش لاگ‌های همه سرویس‌ها"
    dc logs -f
  fi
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
    help|--help|-h) core_help ;;
    *)
      log_error "دستور نامعتبر در بخش core."
      core_help
      return 1
      ;;
  esac
}
