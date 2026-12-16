#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Host Firewall Configuration
# Enterprise-grade iptables rules for Docker host security
# ═══════════════════════════════════════════════════════════════════════════════

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
TRUSTED_IPS="${TRUSTED_SSH_IPS:-10.0.0.0/8,192.168.0.0/16}"
SSH_PORT="${SSH_PORT:-22}"
HTTP_PORT="80"
HTTPS_PORT="443"
WIREGUARD_PORT="${WIREGUARD_PORT:-51820}"

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if running as root
if [[ $EUID -ne 0 ]]; then
   log_error "This script must be run as root"
   exit 1
fi

log_info "Starting PixelStack firewall configuration..."

if [[ -z "${TRUSTED_SSH_IPS:-}" ]]; then
    log_warn "TRUSTED_SSH_IPS is not set; SSH access will be restricted to private networks only ($TRUSTED_IPS). Set TRUSTED_SSH_IPS to avoid public SSH lockout."
fi

# Backup existing rules
log_info "Backing up existing iptables rules..."
iptables-save > /opt/pixelstack/backups/iptables-backup-$(date +%Y%m%d-%H%M%S).rules || true

# ═══════════════════════════════════════════════════════════════════════════════
# 1. FLUSH EXISTING RULES (Clean Slate)
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Flushing existing INPUT rules (preserving Docker chains & NAT)..."
iptables -F INPUT
iptables -F PIXELSTACK_LOGGING 2>/dev/null || true
iptables -X PIXELSTACK_LOGGING 2>/dev/null || true
iptables -F PIXELSTACK_SSH_LIMIT 2>/dev/null || true
iptables -X PIXELSTACK_SSH_LIMIT 2>/dev/null || true

# ═══════════════════════════════════════════════════════════════════════════════
# 2. DEFAULT POLICIES (Deny All INPUT, Allow Specific)
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Setting default policies..."
iptables -P INPUT DROP
iptables -P OUTPUT ACCEPT

# ═══════════════════════════════════════════════════════════════════════════════
# 3. ALLOW LOOPBACK
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Allowing loopback traffic..."
iptables -A INPUT -i lo -j ACCEPT
iptables -A OUTPUT -o lo -j ACCEPT

# ═══════════════════════════════════════════════════════════════════════════════
# 4. ALLOW ESTABLISHED CONNECTIONS
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Allowing established and related connections..."
iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT

# ═══════════════════════════════════════════════════════════════════════════════
# 5. ANTI-SPOOFING (Drop Invalid Packets)
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Enabling anti-spoofing protection..."
iptables -A INPUT -m conntrack --ctstate INVALID -j DROP
iptables -A INPUT -p tcp ! --syn -m conntrack --ctstate NEW -j DROP
iptables -A INPUT -p tcp --tcp-flags ALL NONE -j DROP
iptables -A INPUT -p tcp --tcp-flags ALL ALL -j DROP

# ═══════════════════════════════════════════════════════════════════════════════
# 6. RATE LIMITING FOR SSH (Brute Force Protection)
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Configuring SSH rate limiting..."
iptables -N PIXELSTACK_SSH_LIMIT
iptables -A PIXELSTACK_SSH_LIMIT -m recent --name ssh --set
iptables -A PIXELSTACK_SSH_LIMIT -m recent --name ssh --update --seconds 60 --hitcount 4 -j LOG --log-prefix "SSH_BRUTE_FORCE: "
iptables -A PIXELSTACK_SSH_LIMIT -m recent --name ssh --update --seconds 60 --hitcount 4 -j DROP
iptables -A PIXELSTACK_SSH_LIMIT -j ACCEPT

# Allow SSH only from trusted IPs
log_info "Allowing SSH from trusted IPs: $TRUSTED_IPS"
IFS=',' read -ra IP_ARRAY <<< "$TRUSTED_IPS"
for ip in "${IP_ARRAY[@]}"; do
    iptables -A INPUT -p tcp --dport $SSH_PORT -s "$ip" -j PIXELSTACK_SSH_LIMIT
done

# Log and drop SSH from untrusted sources
iptables -A INPUT -p tcp --dport $SSH_PORT -j LOG --log-prefix "SSH_BLOCKED: "
iptables -A INPUT -p tcp --dport $SSH_PORT -j DROP

# ═══════════════════════════════════════════════════════════════════════════════
# 7. ALLOW HTTP/HTTPS (Public Web Traffic)
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Allowing HTTP/HTTPS traffic..."
iptables -A INPUT -p tcp --dport $HTTP_PORT -m conntrack --ctstate NEW -m limit --limit 100/second --limit-burst 200 -j ACCEPT
iptables -A INPUT -p tcp --dport $HTTPS_PORT -m conntrack --ctstate NEW -m limit --limit 100/second --limit-burst 200 -j ACCEPT

# ═══════════════════════════════════════════════════════════════════════════════
# 8. ALLOW WIREGUARD (Optional VPN)
# ═══════════════════════════════════════════════════════════════════════════════
if [[ -n "${ENABLE_WIREGUARD:-}" ]]; then
    log_info "Allowing WireGuard on port $WIREGUARD_PORT..."
    iptables -A INPUT -p udp --dport $WIREGUARD_PORT -j ACCEPT
fi

# ═══════════════════════════════════════════════════════════════════════════════
# 9. ALLOW ICMP (Ping) with Rate Limiting
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Allowing ICMP with rate limiting..."
iptables -A INPUT -p icmp --icmp-type echo-request -m limit --limit 1/second -j ACCEPT
iptables -A INPUT -p icmp --icmp-type echo-request -j DROP

# ═══════════════════════════════════════════════════════════════════════════════
# 10. DOCKER NETWORK RULES
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Configuring Docker network rules..."

# Allow Docker bridge networks (INPUT only; Docker manages FORWARD & isolation chains)
iptables -A INPUT -i br-+ -j ACCEPT

# Block direct access to Docker daemon socket from containers
iptables -A INPUT -i docker0 -p tcp --dport 2375 -j DROP
iptables -A INPUT -i docker0 -p tcp --dport 2376 -j DROP

# Restart Docker if running so it recreates its chains and NAT rules after flush
if command -v systemctl &>/dev/null && systemctl is-active --quiet docker; then
    log_info "Restarting Docker to restore container chains and NAT rules..."
    systemctl restart docker
fi

# ═══════════════════════════════════════════════════════════════════════════════
# 11. LOGGING (Dropped Packets)
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Enabling logging for dropped packets..."
iptables -N PIXELSTACK_LOGGING
iptables -A INPUT -j PIXELSTACK_LOGGING
iptables -A PIXELSTACK_LOGGING -m limit --limit 5/min -j LOG --log-prefix "IPTABLES_DROPPED: " --log-level 4
iptables -A PIXELSTACK_LOGGING -j DROP

# ═══════════════════════════════════════════════════════════════════════════════
# 12. SAVE RULES
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Saving iptables rules..."
if command -v netfilter-persistent &> /dev/null; then
    netfilter-persistent save
elif command -v iptables-save &> /dev/null; then
    mkdir -p /etc/iptables
    iptables-save > /etc/iptables/rules.v4
else
    log_warn "Could not find netfilter-persistent or iptables-save"
fi

# ═══════════════════════════════════════════════════════════════════════════════
# 13. ENABLE ON BOOT
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Enabling firewall on boot..."
systemctl enable netfilter-persistent 2>/dev/null || true

# ═══════════════════════════════════════════════════════════════════════════════
# SUMMARY
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Firewall configuration complete!"
echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "  PixelStack Firewall Status"
echo "═══════════════════════════════════════════════════════════════"
echo "  ✅ Default INPUT Policy: DROP (Deny All; Docker manages FORWARD)"
echo "  ✅ Allowed Ports: $HTTP_PORT, $HTTPS_PORT, $SSH_PORT (trusted IPs only)"
echo "  ✅ SSH Rate Limiting: 4 attempts per 60 seconds"
echo "  ✅ Anti-Spoofing: Enabled"
echo "  ✅ Docker Networks: Allowed"
echo "  ✅ Logging: Enabled"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "To view current rules: iptables -L -n -v"
echo "To view NAT rules: iptables -t nat -L -n -v"
echo ""
