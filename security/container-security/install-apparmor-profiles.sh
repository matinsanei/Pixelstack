#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# Install AppArmor Profiles for PixelStack Containers
# ═══════════════════════════════════════════════════════════════════════════════

set -euo pipefail

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }

if [[ $EUID -ne 0 ]]; then
   echo "This script must be run as root"
   exit 1
fi

if ! command -v apparmor_parser &> /dev/null; then
    log_warn "AppArmor not installed. Installing..."
    apt-get update -qq
    apt-get install -y apparmor apparmor-utils apparmor-profiles
fi

log_info "Installing AppArmor profiles..."

cp security/container-security/apparmor-traefik.profile /etc/apparmor.d/docker-traefik
cp security/container-security/apparmor-nginx.profile   /etc/apparmor.d/docker-nginx

apparmor_parser -r /etc/apparmor.d/docker-traefik
apparmor_parser -r /etc/apparmor.d/docker-nginx

log_info "AppArmor profiles installed and loaded"
echo ""
echo "Active profiles:"
aa-status --profiles | grep docker
