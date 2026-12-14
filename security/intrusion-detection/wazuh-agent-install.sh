#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# Wazuh Agent Installation for File Integrity Monitoring
# ═══════════════════════════════════════════════════════════════════════════════

set -euo pipefail

GREEN='\033[0;32m'
NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }

if [[ $EUID -ne 0 ]]; then
   echo "This script must be run as root"
   exit 1
fi

WAZUH_MANAGER="${WAZUH_MANAGER:-wazuh-manager.example.com}"
WAZUH_AGENT_NAME="${WAZUH_AGENT_NAME:-pixelstack-$(hostname)}"

log_info "Installing Wazuh agent..."

# Add Wazuh repository
curl -s https://packages.wazuh.com/key/GPG-KEY-WAZUH | gpg --no-default-keyring --keyring gnupg-ring:/usr/share/keyrings/wazuh.gpg --import && chmod 644 /usr/share/keyrings/wazuh.gpg
echo "deb [signed-by=/usr/share/keyrings/wazuh.gpg] https://packages.wazuh.com/4.x/apt/ stable main" | tee -a /etc/apt/sources.list.d/wazuh.list

apt-get update
WAZUH_MANAGER="$WAZUH_MANAGER" WAZUH_AGENT_NAME="$WAZUH_AGENT_NAME" apt-get install -y wazuh-agent

log_info "Configuring Wazuh agent for PixelStack..."

OSSEC_CONF="/var/ossec/etc/ossec.conf"

if ! grep -q '</ossec_config>' "$OSSEC_CONF"; then
  echo "Missing </ossec_config> in $OSSEC_CONF" >&2
  exit 1
fi

SNIPPET=""

if ! grep -q '/opt/pixelstack/security' "$OSSEC_CONF"; then
  SNIPPET+=$'\n  <!-- File Integrity Monitoring -->\n  <syscheck>\n    <directories check_all="yes" realtime="yes">/etc/docker</directories>\n    <directories check_all="yes" realtime="yes">/opt/pixelstack/security</directories>\n    <directories check_all="yes" realtime="yes">/etc/fail2ban</directories>\n    <directories check_all="yes" realtime="yes">/etc/ssh</directories>\n    <directories check_all="yes" realtime="yes">/etc/iptables</directories>\n    <ignore>/etc/docker/daemon.json.bak</ignore>\n  </syscheck>\n'
fi

if ! grep -q '/opt/pixelstack/traefik/logs/access.log' "$OSSEC_CONF"; then
  SNIPPET+=$'\n  <!-- Log Analysis -->\n  <localfile>\n    <log_format>json</log_format>\n    <location>/opt/pixelstack/traefik/logs/access.log</location>\n  </localfile>\n'
fi

if ! grep -q '<wodle name="docker-listener">' "$OSSEC_CONF"; then
  SNIPPET+=$'\n  <!-- Docker Monitoring -->\n  <wodle name="docker-listener">\n    <disabled>no</disabled>\n  </wodle>\n'
fi

if [[ -n "$SNIPPET" ]]; then
  TMP_CONF=$(mktemp)
  trap 'rm -f "$TMP_CONF"' EXIT
  SNIPPET="$SNIPPET" awk '
    { lines[NR] = $0; if (index($0, "</ossec_config>") > 0) last_idx = NR }
    END {
      for (i = 1; i <= NR; i++) {
        if (i == last_idx) {
          pos = index(lines[i], "</ossec_config>")
          before = substr(lines[i], 1, pos - 1)
          after = substr(lines[i], pos)
          printf "%s%s%s\n", before, ENVIRON["SNIPPET"], after
        } else {
          print lines[i]
        }
      }
    }
  ' "$OSSEC_CONF" > "$TMP_CONF"
  mv "$TMP_CONF" "$OSSEC_CONF"
  trap - EXIT
fi

systemctl enable wazuh-agent
systemctl start wazuh-agent

log_info "Wazuh agent installed and configured"
log_info "Check status: systemctl status wazuh-agent"
