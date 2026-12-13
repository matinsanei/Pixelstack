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
  TMP_CONF=$(mktemp)
  awk '
    /<\/ossec_config>/ && !done {
      print "  <!-- File Integrity Monitoring -->"
      print "  <syscheck>"
      print "    <directories check_all=\"yes\" realtime=\"yes\">/etc/docker</directories>"
      print "    <directories check_all=\"yes\" realtime=\"yes\">/opt/pixelstack/security</directories>"
      print "    <directories check_all=\"yes\" realtime=\"yes\">/etc/fail2ban</directories>"
      print "    <directories check_all=\"yes\" realtime=\"yes\">/etc/ssh</directories>"
      print "    <directories check_all=\"yes\" realtime=\"yes\">/etc/iptables</directories>"
      print "    <ignore>/etc/docker/daemon.json.bak</ignore>"
      print "  </syscheck>"
      print ""
      print "  <!-- Log Analysis -->"
      print "  <localfile>"
      print "    <log_format>json</log_format>"
      print "    <location>/opt/pixelstack/traefik/logs/access.log</location>"
      print "  </localfile>"
      print ""
      print "  <!-- Docker Monitoring -->"
      print "  <wodle name=\"docker-listener\">"
      print "    <disabled>no</disabled>"
      print "  </wodle>"
      done=1
    }
    { print }
  ' /var/ossec/etc/ossec.conf > "$TMP_CONF" && mv "$TMP_CONF" /var/ossec/etc/ossec.conf
fi

systemctl enable wazuh-agent
systemctl start wazuh-agent

log_info "Wazuh agent installed and configured"
log_info "Check status: systemctl status wazuh-agent"
