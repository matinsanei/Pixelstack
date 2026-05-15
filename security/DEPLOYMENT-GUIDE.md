# PixelStack Enterprise Security Layer - Deployment Guide
# ═══════════════════════════════════════════════════════════════════════════════

## Overview

This security layer provides **10 layers of defense** for PixelStack:

1. **Host Firewall** - iptables/nftables with rate limiting
2. **Kernel Hardening** - sysctl, ASLR, SYN cookies
3. **Network Segmentation** - 7 isolated Docker networks
4. **Container Security** - cap_drop, read-only, non-root
5. **Seccomp/AppArmor** - Syscall filtering, MAC
6. **WAF** - Coraza + OWASP CRS
7. **IDS/IPS** - Fail2Ban + CrowdSec + Wazuh
8. **Secrets Management** - Rotation, 600 perms
9. **Security Monitoring** - Prometheus + Grafana + Alertmanager
10. **Compliance** - Daily audits, backups, automation

---

## Quick Deployment (10 Steps)

### Prerequisites
- Ubuntu 20.04+ or Debian 11+
- Docker & Docker Compose installed
- Root access
- PixelStack already running

### Step 1: Backup Current State
```bash
sudo mkdir -p /opt/pixelstack/backups
sudo docker compose down
sudo cp -r . /opt/pixelstack/backups/pre-security-$(date +%Y%m%d)
```

### Step 2: Generate Secrets
```bash
sudo ./security/secrets/generate-secrets.sh
# Review: security/secrets/generated/.env.secrets
# Update your .env file with new secrets
```

### Step 3: Apply Kernel Hardening
```bash
sudo ./security/kernel-hardening/apply-hardening.sh
```

### Step 4: Configure Host Firewall
```bash
# Replace with your actual trusted IP
export TRUSTED_SSH_IPS="203.0.113.0/24,198.51.100.5/32"
sudo ./security/firewall/setup-firewall.sh
```

### Step 5: Install AppArmor Profiles
```bash
sudo ./security/container-security/install-apparmor-profiles.sh
```

### Step 6: Setup Fail2Ban
```bash
sudo ./security/intrusion-detection/setup-fail2ban.sh
```

### Step 7: Create Segmented Networks
```bash
docker network create pixelstack-dmz        --subnet 172.20.1.0/24
docker network create pixelstack-frontend   --subnet 172.20.10.0/24
docker network create pixelstack-api        --subnet 172.20.20.0/24
docker network create pixelstack-database   --subnet 172.20.30.0/24 --internal
docker network create pixelstack-cache      --subnet 172.20.40.0/24 --internal
docker network create pixelstack-monitoring --subnet 172.20.50.0/24
docker network create pixelstack-storage    --subnet 172.20.60.0/24
```

### Step 8: Deploy with Security Profiles
```bash
docker compose \
  -f docker-compose.yml \
  -f security/network/docker-compose.networks.yml \
  -f security/container-security/docker-compose.security.yml \
  up -d
```

### Step 9: Copy Monitoring Configs
```bash
sudo cp security/monitoring/prometheus-security-rules.yml \
  database-infrastructure/monitoring/prometheus/alerts/

sudo cp security/monitoring/grafana-security-dashboard.json \
  database-infrastructure/monitoring/grafana/dashboards/

sudo cp security/monitoring/alertmanager-config.yml \
  database-infrastructure/monitoring/alertmanager/alertmanager.yml

# Restart monitoring stack
docker compose restart prometheus grafana alertmanager
```

### Step 10: Run Security Audit
```bash
sudo ./security/compliance/security-audit.sh
```

---

## Post-Deployment

### Setup Automated Tasks
```bash
sudo ./security/compliance/cron-security-tasks.sh
```

### Test Security
```bash
# Test firewall
sudo iptables -L -n -v

# Test Fail2Ban
sudo fail2ban-client status traefik-auth

# Test network isolation
docker network inspect pixelstack-database | grep Internal
# Should show: "Internal": true

# Test container capabilities
docker inspect pixelstack_traefik_proxy | grep -A10 CapDrop
# Should show: "ALL"

# Access Grafana security dashboard
# https://monitor.pixelstack.cloud
```

### Verify Services
```bash
# All services should be healthy
docker compose ps

# Check logs for errors
docker compose logs --tail=50 traefik
docker compose logs --tail=50 custom-api
```

---

## Maintenance

### Daily
- Review Fail2Ban bans: `sudo fail2ban-client status`
- Check Grafana security dashboard
- Review Prometheus alerts

### Weekly
- Run security audit: `sudo ./security/compliance/security-audit.sh`
- Review backup logs: `/var/log/pixelstack-security-backup.log`

### Monthly
- Rotate Redis password: `sudo ./security/secrets/rotate-secrets.sh redis`

### Quarterly (Every 90 Days)
- Rotate all secrets: `sudo ./security/secrets/rotate-secrets.sh all`
- Review and update firewall rules
- Update security profiles

---

## Troubleshooting

### Services Won't Start
```bash
# Check network connectivity
docker network ls
docker network inspect pixelstack-api

# Check container logs
docker compose logs <service-name>

# Temporarily disable security profiles
docker compose -f docker-compose.yml up -d
```

### Firewall Blocking Legitimate Traffic
```bash
# View blocked IPs
sudo iptables -L -n -v | grep DROP

# Temporarily allow all traffic (DANGEROUS)
sudo iptables -P INPUT ACCEPT

# Re-apply firewall
sudo ./security/firewall/setup-firewall.sh
```

### Fail2Ban Banning Legitimate IPs
```bash
# Unban an IP
sudo fail2ban-client set traefik-auth unbanip 203.0.113.5

# Whitelist an IP permanently
sudo nano /etc/fail2ban/jail.d/traefik.conf
# Add: ignoreip = 203.0.113.0/24
sudo systemctl restart fail2ban
```

### Container Permission Issues
```bash
# Check if running as non-root
docker exec <container> whoami

# Check volume permissions
docker exec <container> ls -la /path/to/volume

# Fix permissions
sudo chown -R 1000:1000 /path/on/host
```

---

## Rollback

If you need to rollback to pre-security state:

```bash
# Stop services
docker compose down

# Remove security networks
docker network rm pixelstack-dmz pixelstack-frontend pixelstack-api \
  pixelstack-database pixelstack-cache pixelstack-monitoring pixelstack-storage

# Restore original docker-compose
docker compose -f docker-compose.yml up -d

# Restore firewall (if needed)
sudo iptables -F
sudo iptables -P INPUT ACCEPT
sudo iptables -P FORWARD ACCEPT
sudo iptables -P OUTPUT ACCEPT
```

---

## Security Contacts

- **Security Issues**: security@pixelstack.cloud
- **Infrastructure**: ops@pixelstack.cloud
- **Emergency**: Use PagerDuty integration

---

## Compliance Standards

This security layer helps meet:
- ✅ PCI-DSS (network segmentation, encryption, monitoring)
- ✅ HIPAA (access controls, audit logs, encryption)
- ✅ SOC 2 (security monitoring, incident response)
- ✅ ISO 27001 (information security management)
- ✅ GDPR (data protection, access controls)

---

## Additional Resources

- Network Diagram: `security/network/network-diagram.md`
- Full Documentation: `security/dev.readme.md`
- Audit Script: `security/compliance/security-audit.sh`
- Backup Script: `security/backup/backup-security-configs.sh`

---

**Last Updated**: 2025-05-15  
**Version**: 1.0.0  
**Maintainer**: PixelStack Security Team
