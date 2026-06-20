#!/bin/bash

strapi_help() {
  echo -e "${WHITE}Strapi:${NC}"
  echo -e "  ${GREEN}pixelstack strapi mode dev${NC}     - Enable development mode"
  echo -e "  ${GREEN}pixelstack strapi mode prod${NC}    - Enable production mode"
  echo -e "  ${GREEN}pixelstack strapi status${NC}       - Show Strapi service status"
  echo -e "  ${GREEN}pixelstack strapi restart${NC}      - Restart Strapi"
}

strapi_set_mode() {
  local mode="$1"
  local value
  if [ "$mode" = "prod" ]; then
    value="true"
  else
    value="false"
  fi
  confirm_action "Switch Strapi mode to ${mode}?" || return 0
  set_env_value "STRAPI_PRODUCTION_MODE" "$value"
  log_success "STRAPI_PRODUCTION_MODE=${value} saved."
  if confirm_action "Recreate Strapi now?"; then
    ensure_docker_running
    dc up -d --force-recreate strapi-enterprise
  fi
}

strapi_status() {
  print_header
  ensure_docker_running
  log_info "Strapi status:"
  dc ps strapi-enterprise
}

strapi_restart() {
  print_header
  ensure_docker_running
  confirm_action "Restart Strapi?" || return 0
  dc restart strapi-enterprise
  log_success "Strapi restarted."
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
      log_error "Invalid Strapi command."
      strapi_help
      return 1
      ;;
  esac
}
