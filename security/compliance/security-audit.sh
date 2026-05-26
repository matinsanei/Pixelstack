#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Security Compliance Audit
# Validate security posture against declared configuration
# ═══════════════════════════════════════════════════════════════════════════════

set -euo pipefail

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

PASS=0
FAIL=0
WARN=0

check_pass() {
    echo -e "${GREEN}✓${NC} $1"
    ((PASS+=1))
}

check_fail() {
    echo -e "${RED}✗${NC} $1"
    ((FAIL+=1))
}

check_warn() {
    echo -e "${YELLOW}⚠${NC} $1"
    ((WARN+=1))
}

echo "═══════════════════════════════════════════════════════════════"
echo "  PixelStack Security Compliance Audit"
echo "  $(date)"
echo "═══════════════════════════════════════════════════════════════"
echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# 1. Firewall Checks
# ═══════════════════════════════════════════════════════════════════════════════
echo "🔥 Firewall Configuration"
echo "─────────────────────────────────────────────────────────────────"

if iptables -L -n | grep -q "DROP"; then
    check_pass "Default DROP policy is active"
else
    check_fail "Default DROP policy is NOT active"
fi

if iptables -L -n | grep -q "SSH_RATE_LIMIT"; then
    check_pass "SSH rate limiting is configured"
else
    check_fail "SSH rate limiting is NOT configured"
fi

if iptables -L -n | grep -q "dpt:80"; then
    check_pass "HTTP port 80 is allowed"
else
    check_warn "HTTP port 80 is NOT allowed"
fi

if iptables -L -n | grep -q "dpt:443"; then
    check_pass "HTTPS port 443 is allowed"
else
    check_fail "HTTPS port 443 is NOT allowed"
fi

echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# 2. Kernel Hardening Checks
# ═══════════════════════════════════════════════════════════════════════════════
echo "🛡️  Kernel Hardening"
echo "─────────────────────────────────────────────────────────────────"

if sysctl net.ipv4.tcp_syncookies | grep -q "= 1"; then
    check_pass "SYN cookies are enabled"
else
    check_fail "SYN cookies are NOT enabled"
fi

if sysctl net.ipv4.conf.all.rp_filter | grep -q "= 1"; then
    check_pass "Source address verification is enabled"
else
    check_fail "Source address verification is NOT enabled"
fi

if sysctl kernel.randomize_va_space | grep -q "= 2"; then
    check_pass "ASLR is fully enabled"
else
    check_fail "ASLR is NOT fully enabled"
fi

if sysctl kernel.dmesg_restrict | grep -q "= 1"; then
    check_pass "dmesg access is restricted"
else
    check_warn "dmesg access is NOT restricted"
fi

echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# 3. Container Security Checks
# ═══════════════════════════════════════════════════════════════════════════════
echo "🐳 Container Security"
echo "─────────────────────────────────────────────────────────────────"

TRAEFIK_CONTAINER=$(docker ps --filter "label=com.docker.compose.project=pixelstack" --filter "label=com.docker.compose.service=traefik" --format '{{.Names}}' | head -n 1)
if [[ -n "$TRAEFIK_CONTAINER" ]]; then
    if docker inspect "$TRAEFIK_CONTAINER" 2>/dev/null | grep -q "no-new-privileges"; then
        check_pass "Traefik has no-new-privileges enabled"
    else
        check_warn "Traefik does NOT have no-new-privileges enabled"
    fi
else
    check_warn "Traefik container is not running"
fi

PRIVILEGED_CONTAINERS=$(docker ps --filter "label=com.docker.compose.project=pixelstack" --format '{{.Names}}' | while read container; do
    if docker inspect "$container" 2>/dev/null | grep -q '"Privileged": true'; then
        echo "$container"
    fi
done)

if [[ -z "$PRIVILEGED_CONTAINERS" ]]; then
    check_pass "No privileged containers found"
else
    check_fail "Privileged containers found: $PRIVILEGED_CONTAINERS"
fi

echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# 4. Network Segmentation Checks
# ═══════════════════════════════════════════════════════════════════════════════
echo "🌐 Network Segmentation"
echo "─────────────────────────────────────────────────────────────────"

if docker network ls | grep -q "pixelstack-database"; then
    if docker network inspect pixelstack-database 2>/dev/null | grep -q '"Internal": true'; then
        check_pass "Database network is internal"
    else
        check_fail "Database network is NOT internal"
    fi
else
    check_warn "Database network not found (using flat network)"
fi

if docker network ls | grep -q "pixelstack-cache"; then
    if docker network inspect pixelstack-cache 2>/dev/null | grep -q '"Internal": true'; then
        check_pass "Cache network is internal"
    else
        check_fail "Cache network is NOT internal"
    fi
else
    check_warn "Cache network not found (using flat network)"
fi

echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# 5. Secrets Management Checks
# ═══════════════════════════════════════════════════════════════════════════════
echo "🔐 Secrets Management"
echo "─────────────────────────────────────────────────────────────────"

if [[ -f ".env" ]]; then
    ENV_PERMS=$(stat -c "%a" .env)
    if [[ "$ENV_PERMS" == "600" ]] || [[ "$ENV_PERMS" == "400" ]]; then
        check_pass ".env file has secure permissions ($ENV_PERMS)"
    else
        check_fail ".env file has insecure permissions ($ENV_PERMS)"
    fi
else
    check_warn ".env file not found"
fi

if grep -q "password.*=.*password" .env 2>/dev/null; then
    check_fail "Default passwords detected in .env"
else
    check_pass "No obvious default passwords in .env"
fi

echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# 6. Service Checks
# ═══════════════════════════════════════════════════════════════════════════════
echo "🔧 Security Services"
echo "─────────────────────────────────────────────────────────────────"

if systemctl is-active --quiet fail2ban; then
    check_pass "Fail2Ban is running"
else
    check_warn "Fail2Ban is NOT running"
fi

if systemctl is-active --quiet auditd; then
    check_pass "Auditd is running"
else
    check_warn "Auditd is NOT running"
fi

if command -v aa-status &> /dev/null; then
    if aa-status --enabled 2>/dev/null; then
        check_pass "AppArmor is enabled"
    else
        check_warn "AppArmor is NOT enabled"
    fi
else
    check_warn "AppArmor is not installed"
fi

echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# Summary
# ═══════════════════════════════════════════════════════════════════════════════
echo "═══════════════════════════════════════════════════════════════"
echo "  Audit Summary"
echo "═══════════════════════════════════════════════════════════════"
echo -e "  ${GREEN}Passed:${NC}  $PASS"
echo -e "  ${RED}Failed:${NC}  $FAIL"
echo -e "  ${YELLOW}Warnings:${NC} $WARN"
echo "═══════════════════════════════════════════════════════════════"
echo ""

if [[ $FAIL -gt 0 ]]; then
    echo "⚠️  Security audit FAILED. Please address the issues above."
    exit 1
else
    echo "✅ Security audit PASSED!"
    exit 0
fi
