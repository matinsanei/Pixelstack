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

if ! grep -q '/opt/pixelstack/traefik/logs/access.log' /var/ossec/etc/ossec.conf; then
  python3 - << 'EOF'
from pathlib import Path

conf_path = Path("/var/ossec/etc/ossec.conf")
content = conf_path.read_text()
snippet = """
  <!-- File Integrity Monitoring -->
  <syscheck>
    <directories check_all="yes" realtime="yes">/etc/docker</directories>
    <directories check_all="yes" realtime="yes">/opt/pixelstack/security</directories>
    <directories check_all="yes" realtime="yes">/etc/fail2ban</directories>
    <directories check_all="yes" realtime="yes">/etc/ssh</directories>
    <directories check_all="yes" realtime="yes">/etc/iptables</directories>
    <ignore>/etc/docker/daemon.json.bak</ignore>
  </syscheck>

  <!-- Log Analysis -->
  <localfile>
    <log_format>json</log_format>
    <location>/opt/pixelstack/traefik/logs/access.log</location>
  </localfile>

  <!-- Docker Monitoring -->
  <wodle name="docker-listener">
    <disabled>no</disabled>
  </wodle>
"""
idx = content.rfind("</ossec_config>")
if idx == -1:
    raise SystemExit("Missing </ossec_config> in ossec.conf")
conf_path.write_text(content[:idx] + snippet + content[idx:])
EOF
fi

systemctl enable wazuh-agent
systemctl start wazuh-agent

log_info "Wazuh agent installed and configured"
log_info "Check status: systemctl status wazuh-agent"
