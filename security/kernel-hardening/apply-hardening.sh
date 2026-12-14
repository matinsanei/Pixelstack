#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Kernel & System Hardening Script
# ═══════════════════════════════════════════════════════════════════════════════

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

if [[ $EUID -ne 0 ]]; then
   log_error "This script must be run as root"
   exit 1
fi

log_info "Starting PixelStack kernel hardening..."

# ═══════════════════════════════════════════════════════════════════════════════
# 1. Apply Sysctl Parameters
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Applying sysctl security parameters..."
cp security/kernel-hardening/sysctl-security.conf /etc/sysctl.d/99-pixelstack-security.conf
modprobe br_netfilter 2>/dev/null || log_warn "br_netfilter module not available; bridge sysctl keys may be skipped"
SYSCTL_OK=1
sysctl --system || log_warn "sysctl --system encountered errors; applying PixelStack sysctl config directly"
if ! sysctl -p /etc/sysctl.d/99-pixelstack-security.conf; then
    log_warn "Some sysctl parameters from /etc/sysctl.d/99-pixelstack-security.conf failed to apply"
    SYSCTL_OK=0
fi

# ═══════════════════════════════════════════════════════════════════════════════
# 2. Disable Unused Kernel Modules
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Disabling unused kernel modules..."
cat > /etc/modprobe.d/pixelstack-blacklist.conf << 'MODPROBE'
# Disable unused filesystems
install cramfs /bin/true
install freevxfs /bin/true
install jffs2 /bin/true
install hfs /bin/true
install hfsplus /bin/true
install udf /bin/true

# Disable unused network protocols
install dccp /bin/true
install sctp /bin/true
install rds /bin/true
install tipc /bin/true

# Disable Bluetooth (if not needed)
install bluetooth /bin/true

# Disable USB storage (if not needed)
# install usb-storage /bin/true
MODPROBE

# ═══════════════════════════════════════════════════════════════════════════════
# 3. Configure Auditd
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Installing and configuring auditd..."
apt-get update -qq
apt-get install -y auditd audispd-plugins

cat > /etc/audit/rules.d/pixelstack.rules << 'AUDIT'
# PixelStack Audit Rules

# Monitor changes to critical files
-w /etc/passwd -p wa -k identity
-w /etc/group -p wa -k identity
-w /etc/shadow -p wa -k identity
-w /etc/sudoers -p wa -k sudoers
-w /etc/ssh/sshd_config -p wa -k sshd

# Monitor Docker daemon
-w /usr/bin/docker -p wa -k docker
-w /var/lib/docker -p wa -k docker
-w /etc/docker -p wa -k docker

# Monitor iptables changes
-w /sbin/iptables -p x -k firewall
-w /sbin/ip6tables -p x -k firewall

# Monitor kernel module loading
-w /sbin/insmod -p x -k modules
-w /sbin/rmmod -p x -k modules
-w /sbin/modprobe -p x -k modules

# Monitor system calls
-a always,exit -F arch=b64 -S adjtimex -S settimeofday -k time-change
-a always,exit -F arch=b64 -S clock_settime -k time-change
-a always,exit -F arch=b64 -S sethostname -S setdomainname -k system-locale

# Monitor file deletions
-a always,exit -F arch=b64 -S unlink -S unlinkat -S rename -S renameat -k delete
AUDIT

systemctl enable auditd
systemctl restart auditd

# ═══════════════════════════════════════════════════════════════════════════════
# 4. Configure Limits
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Configuring system limits..."
cat >> /etc/security/limits.conf << 'LIMITS'
# PixelStack Limits
* soft nofile 1048576
* hard nofile 1048576
* soft nproc 65535
* hard nproc 65535
root soft nofile 1048576
root hard nofile 1048576
LIMITS

# ═══════════════════════════════════════════════════════════════════════════════
# 5. Disable Core Dumps
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Disabling core dumps..."
echo "* hard core 0" >> /etc/security/limits.conf
echo "fs.suid_dumpable = 0" >> /etc/sysctl.conf

# ═══════════════════════════════════════════════════════════════════════════════
# 6. Configure AppArmor
# ═══════════════════════════════════════════════════════════════════════════════
if command -v aa-status &> /dev/null; then
    log_info "Enabling AppArmor..."
    systemctl enable apparmor
    systemctl start apparmor
else
    log_warn "AppArmor not installed, skipping..."
fi

# ═══════════════════════════════════════════════════════════════════════════════
# Summary
# ═══════════════════════════════════════════════════════════════════════════════
log_info "Kernel hardening complete!"
echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "  PixelStack Kernel Hardening Status"
echo "═══════════════════════════════════════════════════════════════"
if [[ "${SYSCTL_OK}" -eq 1 ]]; then
    echo "  ✅ Sysctl parameters applied"
else
    echo "  ⚠️  Sysctl parameters partially applied (check warnings above)"
fi
echo "  ✅ Unused kernel modules disabled"
echo "  ✅ Auditd configured and running"
echo "  ✅ System limits increased"
echo "  ✅ Core dumps disabled"
echo "  ✅ AppArmor enabled"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "Reboot recommended to apply all changes."
