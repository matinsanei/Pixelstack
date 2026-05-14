#!/bin/bash

strapi_help() {
  echo -e "${WHITE}دستورات Strapi:${NC}"
  echo -e "  ${GREEN}pixelstack strapi mode dev${NC}     - فعال‌سازی حالت توسعه"
  echo -e "  ${GREEN}pixelstack strapi mode prod${NC}    - فعال‌سازی حالت تولید"
  echo -e "  ${GREEN}pixelstack strapi status${NC}       - وضعیت Strapi"
  echo -e "  ${GREEN}pixelstack strapi restart${NC}      - ریستارت Strapi"
}

strapi_set_mode() {
  local mode="$1"
  local value
  if [ "$mode" = "prod" ]; then
    value="true"
  else
    value="false"
  fi
  confirm_action "حالت Strapi به ${mode} تغییر کند؟" || return 0
  set_env_value "STRAPI_PRODUCTION_MODE" "$value"
  log_success "STRAPI_PRODUCTION_MODE=${value} تنظیم شد."
  if confirm_action "Strapi ریستارت شود؟"; then
    ensure_docker_running
    dc restart strapi-enterprise
  fi
}

strapi_status() {
  print_header
  ensure_docker_running
  log_info "وضعیت Strapi:"
  dc ps strapi-enterprise
}

strapi_restart() {
  print_header
  ensure_docker_running
  confirm_action "Strapi ریستارت شود؟" || return 0
  dc restart strapi-enterprise
  log_success "Strapi ریستارت شد."
}

cmd_strapi() {
  local subcommand="${1:-help}"
  shift || true
  case "$subcommand" in
    mode)
      case "${1:-}" in
        dev) strapi_set_mode "dev" ;;
        prod) strapi_set_mode "prod" ;;
        *) strapi_help ;;
      esac
      ;;
    status) strapi_status ;;
    restart) strapi_restart ;;
    help|--help|-h) strapi_help ;;
    *)
      log_error "دستور نامعتبر در بخش strapi."
      strapi_help
      return 1
      ;;
  esac
}
