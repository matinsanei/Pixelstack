#!/bin/bash

k8s_help() {
  echo -e "${WHITE}Kubernetes:${NC}"
  echo -e "  ${GREEN}pixelstack k8s help${NC}             - Show Kubernetes CLI help"
  echo -e "  ${GREEN}pixelstack k8s check${NC}            - Check kubectl/minikube prerequisites"
  echo -e "  ${GREEN}pixelstack k8s start|stop|status${NC} - Manage the Minikube cluster"
  echo -e "  ${GREEN}pixelstack k8s deploy${NC}           - Deploy the Kubernetes stack"
  echo -e "  ${GREEN}pixelstack k8s logs <app>${NC}       - Follow app logs in the cluster"
}

cmd_k8s() {
  local k8s_cli="$PIXELSTACK_ROOT/k8s/pixelstack.sh"
  if [ ! -x "$k8s_cli" ]; then
    log_error "Kubernetes CLI was not found or is not executable: $k8s_cli"
    return 1
  fi

  if [ "${1:-}" = "" ] || [ "${1:-}" = "help" ] || [ "${1:-}" = "--help" ] || [ "${1:-}" = "-h" ]; then
    "$k8s_cli" help
    return 0
  fi

  "$k8s_cli" "$@"
}
