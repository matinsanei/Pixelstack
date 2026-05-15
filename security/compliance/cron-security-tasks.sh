#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Security Cron Tasks Setup
# Automate security maintenance tasks
# ═══════════════════════════════════════════════════════════════════════════════

set -euo pipefail

GREEN='\033[0;32m'
NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }

if [[ $EUID -ne 0 ]]; then
   echo "This script must be run as root"
   exit 1
fi

log_info "Setting up security cron tasks..."

PIXELSTACK_DIR="/opt/pixelstack"

# Create cron file
cat > /etc/cron.d/pixelstack-security << CRON
# PixelStack Security Automated Tasks

# Daily security audit (3 AM)
0 3 * * * root cd $PIXELSTACK_DIR && ./security/compliance/security-audit.sh >> /var/log/pixelstack-security-audit.log 2>&1

# Daily security configuration backup (2 AM)
0 2 * * * root cd $PIXELSTACK_DIR && ./security/backup/backup-security-configs.sh >> /var/log/pixelstack-security-backup.log 2>&1

# Weekly secrets rotation reminder (Monday 9 AM)
0 9 * * 1 root echo "Reminder: Rotate PixelStack secrets (90 days recommended)" | mail -s "PixelStack Security: Secrets Rotation Reminder" root

# Daily log rotation check (1 AM)
0 1 * * * root find /opt/pixelstack/traefik/logs -name "*.log" -size +1G -exec truncate -s 0 {} \;

# Weekly Docker image vulnerability scan (Sunday 4 AM)
0 4 * * 0 root docker images --format "{{.Repository}}:{{.Tag}}" | grep pixelstack | xargs -I {} trivy image {} >> /var/log/pixelstack-vuln-scan.log 2>&1

# Daily Fail2Ban status report (8 AM)
0 8 * * * root fail2ban-client status | mail -s "PixelStack Fail2Ban Daily Report" root

# Hourly check for security updates
0 * * * * root apt-get update -qq && apt-get upgrade -s | grep -i security | mail -s "PixelStack Security Updates Available" root

# Daily cleanup of old backups (keep 30 days)
0 5 * * * root find /opt/pixelstack/backups -type f -mtime +30 -delete

# Weekly firewall rule validation (Saturday 3 AM)
0 3 * * 6 root iptables-save > /opt/pixelstack/backups/iptables-weekly-$(date +\%Y\%m\%d).rules

# Daily Docker container security check
0 6 * * * root docker ps --format '{{.Names}}' | xargs -I {} docker inspect {} | grep -i "Privileged.*true" && echo "WARNING: Privileged containers detected" | mail -s "PixelStack Security Alert" root
CRON

chmod 644 /etc/cron.d/pixelstack-security

log_info "Security cron tasks configured"
log_info "Tasks will run automatically according to schedule"
echo ""
echo "Configured tasks:"
echo "  - Daily security audit (3 AM)"
echo "  - Daily configuration backup (2 AM)"
echo "  - Weekly secrets rotation reminder (Monday 9 AM)"
echo "  - Daily log rotation (1 AM)"
echo "  - Weekly vulnerability scan (Sunday 4 AM)"
echo "  - Daily Fail2Ban report (8 AM)"
echo "  - Hourly security update check"
echo "  - Daily backup cleanup (5 AM)"
echo "  - Weekly firewall backup (Saturday 3 AM)"
echo "  - Daily container security check (6 AM)"
