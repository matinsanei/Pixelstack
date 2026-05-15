# PixelStack Enterprise Security Layer
# ═══════════════════════════════════════════════════════════════════════════════

## File Tree

security/
├── deploy-security.sh                    # Master deployment script
├── dev.readme                            # This file
│
├── network/
│   ├── network-diagram.md                # Architecture & trust zones
│   └── docker-compose.networks.yml       # Network segmentation override
│
├── firewall/
│   ├── setup-firewall.sh                 # iptables host firewall
│   └── nftables-alternative.conf         # nftables alternative
│
├── container-security/
│   ├── docker-compose.security.yml       # cap_drop, read_only, seccomp
│   ├── seccomp-traefik.json              # Seccomp profile for Traefik
│   ├── apparmor-traefik.profile          # AppArmor profile for Traefik
│   ├── apparmor-nginx.profile            # AppArmor profile for Nginx
│   └── install-apparmor-profiles.sh      # Install AppArmor profiles
│
├── kernel-hardening/
│   ├── sysctl-security.conf              # Kernel sysctl parameters
│   └── apply-hardening.sh                # Apply all kernel hardening
│
├── intrusion-detection/
│   ├── fail2ban-traefik.conf             # Fail2Ban jail config
│   ├── fail2ban-traefik-auth.filter      # Auth failure filter
│   ├── fail2ban-traefik-botsearch.filter # Bot/scanner filter
│   ├── setup-fail2ban.sh                 # Install & configure Fail2Ban
│   ├── traefik-waf-plugin.yml            # Coraza WAF rules for Traefik
│   ├── crowdsec-docker-compose.yml       # CrowdSec integration
│   └── wazuh-agent-install.sh            # Wazuh FIM agent
│
├── secrets/
│   ├── generate-secrets.sh               # Generate all random secrets
│   ├── rotate-secrets.sh                 # Rotate secrets per service
│   └── .gitignore                        # Prevent secret commits
│
├── monitoring/
│   ├── prometheus-security-rules.yml     # Prometheus alert rules
│   ├── grafana-security-dashboard.json   # Grafana security dashboard
│   └── alertmanager-config.yml           # Alertmanager routing
│
├── backup/
│   └── backup-security-configs.sh        # Backup all security configs
│
└── compliance/
    ├── security-audit.sh                 # Compliance check script
    └── cron-security-tasks.sh            # Automate security tasks

═══════════════════════════════════════════════════════════════════════════════

## Quick Start (Production Deployment)

### Step 1 — Generate Secrets
  sudo ./security/secrets/generate-secrets.sh
  # Review generated file, then update .env

### Step 2 — Kernel Hardening
  sudo ./security/kernel-hardening/apply-hardening.sh

### Step 3 — Host Firewall
  sudo TRUSTED_SSH_IPS="YOUR_IP/32" ./security/firewall/setup-firewall.sh

### Step 4 — AppArmor Profiles
  sudo ./security/container-security/install-apparmor-profiles.sh

### Step 5 — Fail2Ban
  sudo ./security/intrusion-detection/setup-fail2ban.sh

### Step 6 — Create Docker Networks
  docker network create pixelstack-dmz       --subnet 172.20.1.0/24
  docker network create pixelstack-frontend  --subnet 172.20.10.0/24
  docker network create pixelstack-api       --subnet 172.20.20.0/24
  docker network create pixelstack-database  --subnet 172.20.30.0/24 --internal
  docker network create pixelstack-cache     --subnet 172.20.40.0/24 --internal
  docker network create pixelstack-monitoring --subnet 172.20.50.0/24
  docker network create pixelstack-storage   --subnet 172.20.60.0/24

### Step 7 — Deploy with Security Overrides
  docker compose \
    -f docker-compose.yml \
    -f security/network/docker-compose.networks.yml \
    -f security/container-security/docker-compose.security.yml \
    up -d

### Step 8 — Run Audit
  sudo ./security/compliance/security-audit.sh

### Step 9 — Setup Cron Tasks
  sudo ./security/compliance/cron-security-tasks.sh

═══════════════════════════════════════════════════════════════════════════════

## Network Trust Zones

  INTERNET
      │
  [Firewall: 80/443/22]
      │
  [Traefik DMZ]  172.20.1.0/24
      │
  ┌───┴──────────────────────┐
  │                          │
  [Frontend]            [API Layer]
  172.20.10.0/24        172.20.20.0/24
                             │
              ┌──────────────┼──────────────┐
              │              │              │
         [Database]      [Cache]       [Storage]
         172.20.30.0/24  172.20.40.0/24 172.20.60.0/24
         INTERNAL        INTERNAL

  [Monitoring] 172.20.50.0/24  →  scrapes all zones

═══════════════════════════════════════════════════════════════════════════════

## Security Layers Summary

  Layer 1 — Host Firewall       iptables/nftables, SSH rate-limit, DDoS protection
  Layer 2 — Kernel Hardening    sysctl, ASLR, SYN cookies, source validation
  Layer 3 — Network Segments    7 isolated Docker networks, internal DB/Cache
  Layer 4 — Container Security  cap_drop ALL, no-new-privileges, read-only FS
  Layer 5 — Seccomp/AppArmor    Syscall filtering, mandatory access control
  Layer 6 — WAF                 Coraza + OWASP CRS on Traefik
  Layer 7 — IDS/IPS             Fail2Ban + CrowdSec + Wazuh FIM
  Layer 8 — Secrets             Randomized, 600 perms, rotation scripts
  Layer 9 — Monitoring          Prometheus rules + Grafana + Alertmanager
  Layer 10 — Compliance         Daily audit, backup, cron automation

═══════════════════════════════════════════════════════════════════════════════

## Useful Commands

  # View firewall rules
  sudo iptables -L -n -v

  # Check Fail2Ban
  sudo fail2ban-client status
  sudo fail2ban-client status traefik-auth

  # Run security audit
  sudo ./security/compliance/security-audit.sh

  # Rotate a secret
  sudo ./security/secrets/rotate-secrets.sh postgres
  sudo ./security/secrets/rotate-secrets.sh redis
  sudo ./security/secrets/rotate-secrets.sh minio
  sudo ./security/secrets/rotate-secrets.sh authelia

  # Backup security configs
  sudo ./security/backup/backup-security-configs.sh

  # Check AppArmor status
  sudo aa-status

  # Check container capabilities
  docker inspect <container> | grep -A5 CapDrop

  # Check network isolation
  docker network inspect pixelstack-database | grep Internal

═══════════════════════════════════════════════════════════════════════════════

## Secret Rotation Schedule (Recommended)

  Every 30 days  — Redis password
  Every 60 days  — MinIO credentials
  Every 90 days  — PostgreSQL passwords, JWT secrets
  Every 90 days  — Authelia secrets
  Immediately    — Any suspected compromise

═══════════════════════════════════════════════════════════════════════════════
