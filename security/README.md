# PixelStack Enterprise Security Layer

## 🔒 Overview

This directory contains a comprehensive, enterprise-grade security implementation for the PixelStack platform. The security layer is designed to protect a Docker-based headless e-commerce ecosystem running on a single Ubuntu Linux host.

## 📋 Architecture Components

### Current Infrastructure
- **Traefik**: Reverse proxy with TLS termination
- **Authelia**: SSO/Authentication portal
- **PostgreSQL Cluster**: Primary + 2 replicas + PgBouncer
- **Redis Sentinel Cluster**: Master + 2 replicas + 3 sentinels
- **Saleor**: GraphQL e-commerce API + worker
- **Strapi**: Headless CMS
- **Custom API**: Node.js BFF layer
- **Artemis API**: Plugin runtime engine
- **MinIO Cluster**: S3-compatible object storage (4 nodes)
- **Monitoring Stack**: Prometheus, Grafana, Jaeger
- **Performance Layer**: HAProxy, Varnish, NGINX

### Network Configuration
- **Current**: Single flat bridge network (172.20.0.0/16)
- **Target**: Multi-zone segmented architecture

## ��️ Security Layers

### 1. Network Micro-Segmentation (`network/`)
- Multiple isolated Docker networks based on trust zones
- Zero-trust communication policies
- Network diagram and flow documentation

### 2. Host-Level Firewall (`firewall/`)
- iptables/nftables configuration
- Port restrictions (80, 443, 22, 51820)
- Rate limiting and brute-force protection

### 3. Container Security (`container-security/`)
- Non-root user enforcement
- Capability dropping
- Read-only root filesystems
- Seccomp and AppArmor profiles

### 4. Kernel & System Hardening (`kernel-hardening/`)
- sysctl network security parameters
- Kernel module restrictions
- auditd configuration

### 5. Intrusion Detection & Prevention (`intrusion-detection/`)
- Fail2Ban/CrowdSec integration
- ModSecurity WAF for Traefik
- OSSEC/Wazuh file integrity monitoring

### 6. Secrets Management (`secrets/`)
- Docker Secrets migration
- Password rotation scripts
- Secure .env file management

### 7. Security Monitoring (`monitoring/`)
- Prometheus security metrics
- Grafana security dashboards
- Alertmanager rules for suspicious activity

### 8. Backup & Integrity (`backup/`)
- Configuration version control
- Automated backup scripts
- Disaster recovery procedures

### 9. Compliance Validation (`compliance/`)
- Security posture validation
- Compliance checking scripts
- Audit trail generation

## 🚀 Quick Start

### Prerequisites
```bash
# Ubuntu 22.04 LTS or later
# Docker 24.0+ with Compose V2
# Root or sudo access
```

### Installation

1. **Review the security configuration**:
```bash
cd security
cat DEPLOYMENT-GUIDE.md
```

2. **Run the security assessment**:
```bash
sudo ./compliance/security-assessment.sh
```

3. **Apply network segmentation**:
```bash
sudo ./network/apply-network-segmentation.sh
```

4. **Configure host firewall**:
```bash
sudo ./firewall/setup-firewall.sh
```

5. **Apply kernel hardening**:
```bash
sudo ./kernel-hardening/apply-hardening.sh
```

6. **Setup intrusion detection**:
```bash
sudo ./intrusion-detection/setup-ids.sh
```

7. **Migrate secrets**:
```bash
sudo ./secrets/migrate-secrets.sh
```

8. **Deploy security monitoring**:
```bash
sudo ./monitoring/deploy-security-monitoring.sh
```

9. **Validate deployment**:
```bash
sudo ./compliance/validate-security-posture.sh
```

## 📊 Security Zones

### Frontend Zone (DMZ)
- Traefik
- HAProxy
- Varnish
- NGINX

### Application Zone
- Web Frontend (Next.js)
- Admin Frontend (Vite)
- Custom API
- Artemis API

### Backend Zone
- Saleor API
- Saleor Worker
- Strapi CMS

### Data Zone
- PostgreSQL Cluster
- Redis Cluster
- ClickHouse
- MinIO

### Monitoring Zone
- Prometheus
- Grafana
- Jaeger
- Alertmanager

### Management Zone
- Authelia
- PgAdmin
- Redis Commander
- Ops Center

## 🔐 Security Policies

### Network Communication Rules
```
Frontend → Application: ✅ Allowed
Frontend → Backend: ❌ Blocked
Frontend → Data: ❌ Blocked
Application → Backend: ✅ Allowed
Application → Data: ✅ Allowed (via connection pooling)
Backend → Data: ✅ Allowed
Monitoring → All: ✅ Read-only metrics
Management → All: ✅ Admin access (authenticated)
```

## 📈 Monitoring & Alerting

### Security Metrics
- Failed authentication attempts
- Unusual traffic patterns
- High error rates (401, 403, 500)
- Brute-force attack indicators
- File integrity violations
- Container escape attempts

### Alert Channels
- Email notifications
- Slack/Discord webhooks
- PagerDuty integration
- SMS alerts (critical only)

## 🔄 Maintenance

### Daily Tasks
- Review security logs
- Check alert notifications
- Monitor failed login attempts

### Weekly Tasks
- Review firewall logs
- Update security rules
- Rotate non-critical secrets

### Monthly Tasks
- Full security audit
- Penetration testing
- Update security patches
- Review access controls

## 📚 Documentation

- [Deployment Guide](DEPLOYMENT-GUIDE.md)
- [Network Architecture](network/NETWORK-DIAGRAM.md)
- [Firewall Rules](firewall/FIREWALL-RULES.md)
- [Container Security](container-security/CONTAINER-SECURITY.md)
- [Incident Response](INCIDENT-RESPONSE.md)
- [Disaster Recovery](backup/DISASTER-RECOVERY.md)

## 🆘 Emergency Contacts

### Security Incidents
1. Isolate affected containers
2. Review logs in `/var/log/pixelstack-security/`
3. Run incident response playbook
4. Contact security team

### Support
- Security Team: security@pixelstack.cloud
- DevOps Team: devops@pixelstack.cloud
- Emergency Hotline: +1-XXX-XXX-XXXX

## ⚠️ Important Notes

1. **Backup First**: Always backup current configuration before applying changes
2. **Test in Staging**: Test all security changes in a staging environment
3. **Monitor Impact**: Watch for performance degradation after applying security rules
4. **Document Changes**: Keep detailed logs of all security modifications
5. **Regular Updates**: Security is an ongoing process, not a one-time setup

## 📝 License

Copyright © 2025 PixelStack. All rights reserved.

## 🤝 Contributing

Security improvements are welcome! Please follow responsible disclosure practices.

---

**Last Updated**: 2026-05-15
**Version**: 1.0.0
**Maintained By**: PixelStack Security Team
