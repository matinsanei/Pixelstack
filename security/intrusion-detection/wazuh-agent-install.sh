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
python3 - "$OSSEC_CONF" << 'PYEOF'
import re
import sys
from pathlib import Path

conf_path = Path(sys.argv[1])
content = conf_path.read_text(encoding="utf-8")

snippet = """  <!-- File Integrity Monitoring -->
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

parts = content.rsplit("</ossec_config>", 1)
if len(parts) != 2:
    raise SystemExit(f"Error: </ossec_config> not found in {conf_path}")

before, after = parts
traefik_log = "/opt/pixelstack/traefik/logs/access.log"
has_in_before = traefik_log in before
has_misplaced_after = bool(re.search(r"<(syscheck|localfile|wodle)\b", after))

if has_in_before and not has_misplaced_after:
    sys.exit(0)

block_re = re.compile(
    r"(?:[ \t]*<!--[^\n]*-->[ \t]*\n)?[ \t]*<(syscheck|localfile|wodle)\b[^>]*>.*?</\1>[ \t]*\n?",
    re.DOTALL,
)
extracted = [m.group(0).strip("\n") for m in block_re.finditer(after)]
cleaned_after = block_re.sub("", after)
if cleaned_after and not cleaned_after.strip():
    cleaned_after = "\n" if after.endswith("\n") else ""

if not has_in_before:
    if any(traefik_log in blk for blk in extracted):
        insert = "\n\n".join(extracted) + "\n"
    elif extracted:
        insert = "\n\n".join(extracted) + "\n\n" + snippet
    else:
        insert = snippet
    if before and not before.endswith("\n"):
        before += "\n"
    before = f"{before}\n{insert}"

conf_path.write_text(f"{before}</ossec_config>{cleaned_after}", encoding="utf-8")
PYEOF

systemctl enable wazuh-agent
systemctl start wazuh-agent

log_info "Wazuh agent installed and configured"
log_info "Check status: systemctl status wazuh-agent"
