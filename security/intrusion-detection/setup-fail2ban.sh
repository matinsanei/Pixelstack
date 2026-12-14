#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Fail2Ban Setup
# ═══════════════════════════════════════════════════════════════════════════════

set -euo pipefail

GREEN='\033[0;32m'
NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }

if [[ $EUID -ne 0 ]]; then
   echo "This script must be run as root"
   exit 1
fi

log_info "Installing Fail2Ban..."
apt-get update -qq
apt-get install -y fail2ban

log_info "Configuring Fail2Ban for Traefik..."
cp security/intrusion-detection/fail2ban-traefik.conf /etc/fail2ban/jail.d/traefik.conf
cp security/intrusion-detection/fail2ban-traefik-auth.filter /etc/fail2ban/filter.d/traefik-auth.conf
cp security/intrusion-detection/fail2ban-traefik-botsearch.filter /etc/fail2ban/filter.d/traefik-botsearch.conf

log_info "Enabling and starting Fail2Ban..."
systemctl enable fail2ban
systemctl restart fail2ban

log_info "Installing Fail2Ban Prometheus textfile exporter..."
install -m 0755 security/intrusion-detection/export-fail2ban-metrics.sh /usr/local/bin/export-fail2ban-metrics.sh
mkdir -p /var/lib/node_exporter/textfile_collector
cat <<'EOF' > /etc/cron.d/fail2ban-prometheus-exporter
* * * * * root /usr/local/bin/export-fail2ban-metrics.sh >/dev/null 2>&1
EOF
chmod 0644 /etc/cron.d/fail2ban-prometheus-exporter
/usr/local/bin/export-fail2ban-metrics.sh || true

log_info "Fail2Ban setup complete!"
echo ""
echo "Check status: fail2ban-client status"
echo "Check Traefik jail: fail2ban-client status traefik-auth"
