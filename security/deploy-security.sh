#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Security Deployment Master Script
# Deploy complete enterprise-grade security layer
# ═══════════════════════════════════════════════════════════════════════════════

set -euo pipefail

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }
log_step() { echo -e "${BLUE}[STEP]${NC} $1"; }

if [[ $EUID -ne 0 ]]; then
   log_error "This script must be run as root"
   exit 1
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "  PixelStack Enterprise Security Deployment"
echo "  Version 1.0.0"
echo "═══════════════════════════════════════════════════════════════"
echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# Pre-flight Checks
# ═══════════════════════════════════════════════════════════════════════════════
log_step "Running pre-flight checks..."

if ! command -v docker &> /dev/null; then
    log_error "Docker is not installed"
    exit 1
fi

if ! command -v docker compose &> /dev/null; then
    log_error "Docker Compose is not installed"
    exit 1
fi

log_info "Pre-flight checks passed"
echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# Step 1: Backup Current Configuration
# ═══════════════════════════════════════════════════════════════════════════════
log_step "Step 1: Backing up current configuration..."

mkdir -p /opt/pixelstack/backups/security
./security/backup/backup-security-configs.sh

log_info "Backup completed"
echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# Step 2: Generate Secrets
# ═══════════════════════════════════════════════════════════════════════════════
log_step "Step 2: Generating secure secrets..."

read -p "Generate new secrets? (yes/no): " generate_secrets
if [[ "$generate_secrets" == "yes" ]]; then
    ./security/secrets/generate-secrets.sh
    log_warn "Please review and update .env with generated secrets before continuing"
    read -p "Press Enter when ready to continue..."
else
    log_info "Skipping secret generation"
fi

echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# Step 3: Apply Kernel Hardening
# ═══════════════════════════════════════════════════════════════════════════════
log_step "Step 3: Applying kernel hardening..."

./security/kernel-hardening/apply-hardening.sh

log_info "Kernel hardening applied"
echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# Step 4: Configure Host Firewall
# ═══════════════════════════════════════════════════════════════════════════════
log_step "Step 4: Configuring host firewall..."

read -p "Enter trusted SSH IPs (comma-separated, e.g., 192.168.1.0/24,10.0.0.5): " trusted_ips
export TRUSTED_SSH_IPS="${trusted_ips:-192.168.0.0/16}"

./security/firewall/setup-firewall.sh

log_info "Firewall configured"
echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# Step 5: Setup Intrusion Detection
# ═══════════════════════════════════════════════════════════════════════════════
log_step "Step 5: Setting up intrusion detection (Fail2Ban)..."

./security/intrusion-detection/setup-fail2ban.sh

log_info "Fail2Ban configured"
echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# Step 6: Deploy Network Segmentation
# ═══════════════════════════════════════════════════════════════════════════════
log_step "Step 6: Deploying network segmentation..."

log_info "Creating segmented Docker networks..."
docker network create pixelstack-dmz --subnet 172.20.1.0/24 2>/dev/null || log_warn "DMZ network already exists"
docker network create pixelstack-frontend --subnet 172.20.10.0/24 2>/dev/null || log_warn "Frontend network already exists"
docker network create pixelstack-api --subnet 172.20.20.0/24 2>/dev/null || log_warn "API network already exists"
docker network create pixelstack-database --subnet 172.20.30.0/24 --internal 2>/dev/null || log_warn "Database network already exists"
docker network create pixelstack-cache --subnet 172.20.40.0/24 --internal 2>/dev/null || log_warn "Cache network already exists"
docker network create pixelstack-monitoring --subnet 172.20.50.0/24 2>/dev/null || log_warn "Monitoring network already exists"
docker network create pixelstack-storage --subnet 172.20.60.0/24 2>/dev/null || log_warn "Storage network already exists"

log_info "Network segmentation deployed"
echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# Step 7: Apply Container Security Profiles
# ═══════════════════════════════════════════════════════════════════════════════
log_step "Step 7: Applying container security profiles..."

# Copy seccomp profiles
mkdir -p /etc/docker/seccomp-profiles
cp security/container-security/seccomp-traefik.json /etc/docker/seccomp-profiles/

log_info "Container security profiles applied"
echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# Step 8: Deploy Security Monitoring
# ═══════════════════════════════════════════════════════════════════════════════
log_step "Step 8: Deploying security monitoring..."

# Copy Prometheus rules
mkdir -p database-infrastructure/monitoring/prometheus/alerts
cp security/monitoring/prometheus-security-rules.yml database-infrastructure/monitoring/prometheus/alerts/

# Copy Grafana dashboard
mkdir -p database-infrastructure/monitoring/grafana/dashboards
cp security/monitoring/grafana-security-dashboard.json database-infrastructure/monitoring/grafana/dashboards/

log_info "Security monitoring deployed"
echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# Step 9: Restart Services with Security Configurations
# ═══════════════════════════════════════════════════════════════════════════════
log_step "Step 9: Restarting services with security configurations..."

log_warn "This will restart all PixelStack services"
read -p "Continue? (yes/no): " restart_confirm

if [[ "$restart_confirm" == "yes" ]]; then
    log_info "Stopping services..."
    docker compose down
    
    log_info "Starting services with security profiles..."
    docker compose \
        -f docker-compose.yml \
        -f security/network/docker-compose.networks.yml \
        -f security/container-security/docker-compose.security.yml \
        up -d
    
    log_info "Services restarted with security configurations"
else
    log_warn "Service restart skipped. Apply manually with:"
    echo "  docker compose -f docker-compose.yml -f security/network/docker-compose.networks.yml -f security/container-security/docker-compose.security.yml up -d"
fi

echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# Step 10: Run Security Audit
# ═══════════════════════════════════════════════════════════════════════════════
log_step "Step 10: Running security compliance audit..."

sleep 10  # Wait for services to stabilize

./security/compliance/security-audit.sh || log_warn "Some security checks failed. Review the output above."

echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# Summary
# ═══════════════════════════════════════════════════════════════════════════════
echo "═══════════════════════════════════════════════════════════════"
echo "  Security Deployment Complete!"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "✅ Kernel hardening applied"
echo "✅ Host firewall configured"
echo "✅ Intrusion detection enabled (Fail2Ban)"
echo "✅ Network segmentation deployed"
echo "✅ Container security profiles applied"
echo "✅ Security monitoring configured"
echo ""
echo "Next Steps:"
echo "1. Review security audit results above"
echo "2. Test application functionality"
echo "3. Configure Alertmanager notifications"
echo "4. Schedule regular security audits (cron)"
echo "5. Review Grafana security dashboard: https://monitor.pixelstack.cloud"
echo ""
echo "Useful Commands:"
echo "  - View firewall rules: iptables -L -n -v"
echo "  - Check Fail2Ban status: fail2ban-client status"
echo "  - Run security audit: ./security/compliance/security-audit.sh"
echo "  - Rotate secrets: ./security/secrets/rotate-secrets.sh <service>"
echo "  - Backup configs: ./security/backup/backup-security-configs.sh"
echo ""
echo "═══════════════════════════════════════════════════════════════"
