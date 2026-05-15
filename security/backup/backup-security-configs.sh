#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Security Configuration Backup
# Backup all security-related configurations
# ═══════════════════════════════════════════════════════════════════════════════

set -euo pipefail

GREEN='\033[0;32m'
NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }

BACKUP_DIR="/opt/pixelstack/backups/security"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
BACKUP_PATH="$BACKUP_DIR/security-backup-$TIMESTAMP"

log_info "Creating security configuration backup..."

mkdir -p "$BACKUP_PATH"

# Backup iptables rules
log_info "Backing up iptables rules..."
iptables-save > "$BACKUP_PATH/iptables.rules"

# Backup sysctl configuration
log_info "Backing up sysctl configuration..."
cp /etc/sysctl.d/99-pixelstack-security.conf "$BACKUP_PATH/" 2>/dev/null || true

# Backup Fail2Ban configuration
log_info "Backing up Fail2Ban configuration..."
cp -r /etc/fail2ban/jail.d "$BACKUP_PATH/fail2ban-jail.d" 2>/dev/null || true
cp -r /etc/fail2ban/filter.d "$BACKUP_PATH/fail2ban-filter.d" 2>/dev/null || true

# Backup audit rules
log_info "Backing up audit rules..."
cp -r /etc/audit/rules.d "$BACKUP_PATH/audit-rules.d" 2>/dev/null || true

# Backup Docker daemon configuration
log_info "Backing up Docker configuration..."
cp /etc/docker/daemon.json "$BACKUP_PATH/" 2>/dev/null || true

# Backup security directory
log_info "Backing up security directory..."
cp -r security "$BACKUP_PATH/"

# Create manifest
cat > "$BACKUP_PATH/MANIFEST.txt" << MANIFEST
PixelStack Security Backup
Created: $(date)
Hostname: $(hostname)
Kernel: $(uname -r)

Contents:
- iptables.rules
- sysctl configuration
- Fail2Ban configuration
- Audit rules
- Docker configuration
- Security scripts and configs
MANIFEST

# Compress backup
log_info "Compressing backup..."
tar -czf "$BACKUP_PATH.tar.gz" -C "$BACKUP_DIR" "security-backup-$TIMESTAMP"
rm -rf "$BACKUP_PATH"

# Set secure permissions
chmod 600 "$BACKUP_PATH.tar.gz"

log_info "Backup complete: $BACKUP_PATH.tar.gz"

# Cleanup old backups (keep last 30 days)
find "$BACKUP_DIR" -name "security-backup-*.tar.gz" -mtime +30 -delete

log_info "Old backups cleaned up (kept last 30 days)"
