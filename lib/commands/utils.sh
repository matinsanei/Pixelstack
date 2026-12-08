#!/bin/bash

utils_help() {
  echo -e "${WHITE}Utilities:${NC}"
  echo -e "  ${GREEN}pixelstack resources show${NC}         - Show generated resource allocation"
  echo -e "  ${GREEN}pixelstack resources regen [ratio]${NC} - Regenerate .env.resources"
  echo -e "  ${GREEN}pixelstack utils cleanup${NC}          - Prune stopped containers"
  echo -e "  ${GREEN}pixelstack utils system-info${NC}      - Show host and Docker info"
  echo -e "  ${GREEN}pixelstack doctor${NC}                 - Run enterprise readiness checks"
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
        log_error "auto-resources.sh was not found."
        return 1
      fi
      ;;
    regen)
      confirm_action "Regenerate .env.resources?" || return 0
      local ratio="${1:-}"
      if [ -x "$PIXELSTACK_ROOT/auto-resources.sh" ]; then
        if [ -n "$ratio" ]; then
          "$PIXELSTACK_ROOT/auto-resources.sh" --ratio "$ratio"
        else
          "$PIXELSTACK_ROOT/auto-resources.sh"
        fi
        log_success ".env.resources updated."
      else
        log_error "auto-resources.sh was not found."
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
  confirm_action "Prune stopped and orphaned containers?" || return 0
  log_info "Pruning containers..."
  docker container prune -f
  log_success "Cleanup complete."
}

utils_system_info() {
  print_header
  echo -e "${WHITE}System information:${NC}"
  echo -e "${CYAN}Docker:${NC}"
  docker --version
  echo -e "${CYAN}Docker Compose:${NC}"
  docker compose version
  echo -e "${CYAN}Kernel:${NC}"
  uname -a
  echo -e "${CYAN}Disk usage:${NC}"
  df -h .
}

utils_doctor_check() {
  local label="$1"
  shift
  if "$@" >/dev/null 2>&1; then
    echo -e "  ${GREEN}PASS${NC} $label"
    return 0
  fi
  echo -e "  ${YELLOW}WARN${NC} $label"
  return 1
}

utils_doctor_file() {
  local label="$1"
  local path="$2"
  if [ -e "$path" ]; then
    echo -e "  ${GREEN}PASS${NC} $label"
    return 0
  fi
  echo -e "  ${RED}FAIL${NC} $label ($path missing)"
  return 1
}

utils_doctor() {
  print_header
  echo -e "${WHITE}Enterprise readiness checks${NC}"
  echo ""

  local failures=0

  utils_doctor_check "Docker CLI is installed" command -v docker || failures=$((failures + 1))
  utils_doctor_check "Docker Compose plugin is available" docker compose version || failures=$((failures + 1))
  utils_doctor_check "Docker daemon is reachable" docker info || true
  utils_doctor_check "Git is installed" command -v git || true
  utils_doctor_check "Python 3 is installed" command -v python3 || true
  utils_doctor_check "OpenSSL is installed" command -v openssl || true
  utils_doctor_file "Root Docker Compose file exists" "$PIXELSTACK_ROOT/docker-compose.yml" || failures=$((failures + 1))
  utils_doctor_file "Environment file exists" "$PIXELSTACK_ROOT/.env" || true
  utils_doctor_file "Resource file exists" "$PIXELSTACK_ROOT/.env.resources" || true
  utils_doctor_file "Kubernetes CLI is integrated" "$PIXELSTACK_ROOT/k8s/pixelstack.sh" || true
  utils_doctor_file "Security network overlay exists" "$PIXELSTACK_ROOT/security/network/docker-compose.networks.yml" || true
  utils_doctor_file "Security container overlay exists" "$PIXELSTACK_ROOT/security/container-security/docker-compose.security.yml" || true

  echo ""
  log_info "Validating base Docker Compose configuration..."
  if docker compose --project-directory "$PIXELSTACK_ROOT" config --quiet >/dev/null 2>&1; then
    echo -e "  ${GREEN}PASS${NC} Base Docker Compose config is valid"
  else
    echo -e "  ${RED}FAIL${NC} Base Docker Compose config is invalid"
    failures=$((failures + 1))
  fi

  if [ -f "$PIXELSTACK_ROOT/security/network/docker-compose.networks.yml" ] && [ -f "$PIXELSTACK_ROOT/security/container-security/docker-compose.security.yml" ]; then
    log_info "Validating security Docker Compose overlays..."
    if docker compose \
      --project-directory "$PIXELSTACK_ROOT" \
      -f "$PIXELSTACK_ROOT/docker-compose.yml" \
      -f "$PIXELSTACK_ROOT/security/network/docker-compose.networks.yml" \
      -f "$PIXELSTACK_ROOT/security/container-security/docker-compose.security.yml" \
      config --quiet >/dev/null 2>&1; then
      echo -e "  ${GREEN}PASS${NC} Security Compose overlays are valid"
    else
      echo -e "  ${RED}FAIL${NC} Security Compose overlays are invalid"
      failures=$((failures + 1))
    fi
  fi

  echo ""
  if [ "$failures" -eq 0 ]; then
    log_success "Doctor completed with no blocking failures."
    return 0
  fi

  log_error "Doctor found ${failures} blocking issue(s)."
  return 1
}

cmd_utils() {
  local subcommand="${1:-help}"
  shift || true
  case "$subcommand" in
    cleanup) utils_cleanup ;;
    system-info) utils_system_info ;;
    doctor) utils_doctor ;;
    help|--help|-h) utils_help ;;
    *)
      log_error "Invalid utils command."
      utils_help
      return 1
      ;;
  esac
}
