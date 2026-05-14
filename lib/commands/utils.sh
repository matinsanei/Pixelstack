#!/bin/bash

utils_help() {
  echo -e "${WHITE}دستورات ابزارها:${NC}"
  echo -e "  ${GREEN}pixelstack resources show${NC}      - نمایش تخصیص منابع"
  echo -e "  ${GREEN}pixelstack resources regen [ratio]${NC} - تولید مجدد .env.resources"
  echo -e "  ${GREEN}pixelstack utils cleanup${NC}       - پاکسازی کانتینرهای متوقف"
  echo -e "  ${GREEN}pixelstack utils system-info${NC}   - اطلاعات سیستم"
}

utils_resources() {
  print_header
  local action="${1:-}"
  shift || true
  case "$action" in
    show)
      if [ -x "$PIXELSTACK_ROOT/auto-resources.sh" ]; then
        "$PIXELSTACK_ROOT/auto-resources.sh" --dry-run
      else
        log_error "اسکریپت auto-resources.sh یافت نشد."
        return 1
      fi
      ;;
    regen)
      confirm_action "تولید مجدد .env.resources انجام شود؟" || return 0
      local ratio="${1:-}"
      if [ -x "$PIXELSTACK_ROOT/auto-resources.sh" ]; then
        if [ -n "$ratio" ]; then
          "$PIXELSTACK_ROOT/auto-resources.sh" --ratio "$ratio"
        else
          "$PIXELSTACK_ROOT/auto-resources.sh"
        fi
        log_success ".env.resources به‌روزرسانی شد."
      else
        log_error "اسکریپت auto-resources.sh یافت نشد."
        return 1
      fi
      ;;
    *)
      utils_help
      ;;
  esac
}

utils_cleanup() {
  print_header
  ensure_docker_running
  confirm_action "کانتینرهای متوقف و یتیم پاکسازی شوند؟" || return 0
  log_info "در حال پاکسازی کانتینرها..."
  docker container prune -f
  log_success "پاکسازی انجام شد."
}

utils_system_info() {
  print_header
  echo -e "${WHITE}اطلاعات سیستم:${NC}"
  echo -e "${CYAN}Docker:${NC}"
  docker --version
  echo -e "${CYAN}Docker Compose:${NC}"
  docker compose version
  echo -e "${CYAN}Kernel:${NC}"
  uname -a
  echo -e "${CYAN}فضای دیسک:${NC}"
  df -h .
}

cmd_utils() {
  local subcommand="${1:-help}"
  shift || true
  case "$subcommand" in
    cleanup) utils_cleanup ;;
    system-info) utils_system_info ;;
    help|--help|-h) utils_help ;;
    *)
      log_error "دستور نامعتبر در بخش utils."
      utils_help
      return 1
      ;;
  esac
}
