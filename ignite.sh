#!/bin/bash

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
WHITE='\033[1;37m'
NC='\033[0m' # No Color

# Unicode symbols
ROCKET="🚀"
FIRE="🔥"
LIGHTNING="⚡"
GEAR="⚙️"
SPARKLES="✨"
STOP="🛑"

# ─────────────────────────────────────────────────────────────────────────────
# Resource env files
# .env.resources را auto-generate می‌کنیم اگر وجود نداشته باشد
# ─────────────────────────────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ENV_RESOURCES="$SCRIPT_DIR/.env.resources"

ensure_resources() {
    if [ ! -f "$ENV_RESOURCES" ]; then
        echo -e "${YELLOW}${GEAR} .env.resources پیدا نشد — در حال تولید خودکار...${NC}"
        "$SCRIPT_DIR/auto-resources.sh"
    fi
}

# تمام دستورات docker compose از این تابع عبور می‌کنند
# تا .env.resources همیشه لود بشه
dc() {
    set -a
    # shellcheck source=/dev/null
    [ -f "$SCRIPT_DIR/.env" ]           && source "$SCRIPT_DIR/.env"
    [ -f "$SCRIPT_DIR/.env.resources" ] && source "$SCRIPT_DIR/.env.resources"
    set +a
    sudo --preserve-env docker compose "$@"
}

show_header() {
    clear
    echo ""
    echo -e "${PURPLE}╔══════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${PURPLE}║                    ${WHITE}${FIRE} PixelStack Platform ${FIRE}${PURPLE}                     ║${NC}"
    echo -e "${PURPLE}╚══════════════════════════════════════════════════════════════╝${NC}"
    echo ""
}

if [ "$1" = "up" ] || [ "$1" = "start" ]; then
    show_header
    echo -e "${GREEN}${ROCKET} Starting PixelStack Platform...${NC}"
    echo ""

    ensure_resources

    echo -e "${CYAN}${LIGHTNING} Building and starting all services...${NC}"
    dc up -d --build
    
    echo ""
    echo -e "${GREEN}${SPARKLES} PixelStack is igniting! ${SPARKLES}${NC}"
    echo -e "${YELLOW}${GEAR} Running status check in 3 seconds...${NC}"
    sleep 3
    
    ./scripts/status.sh

elif [ "$1" = "down" ] || [ "$1" = "stop" ]; then
    show_header
    echo -e "${YELLOW}${STOP} Stopping PixelStack Platform...${NC}"
    echo ""
    
    dc down
    
    echo ""
    echo -e "${RED}${STOP} PixelStack has been stopped gracefully${NC}"
    echo ""

elif [ "$1" = "restart" ]; then
    show_header
    echo -e "${YELLOW}${GEAR} Restarting PixelStack Platform...${NC}"
    echo ""
    
    ensure_resources

    echo -e "${RED}${STOP} Stopping services...${NC}"
    dc down
    
    echo ""
    echo -e "${GREEN}${ROCKET} Starting services...${NC}"
    dc up -d --build
    
    echo ""
    echo -e "${GREEN}${SPARKLES} PixelStack has been restarted! ${SPARKLES}${NC}"
    echo -e "${YELLOW}${GEAR} Running status check in 3 seconds...${NC}"
    sleep 3
    
    ./scripts/status.sh

elif [ "$1" = "logs" ]; then
    show_header
    echo -e "${BLUE}${GEAR} Showing PixelStack logs...${NC}"
    echo ""
    
    if [ -n "$2" ]; then
        echo -e "${CYAN}Following logs for service: ${WHITE}$2${NC}"
        dc logs -f "$2"
    else
        echo -e "${CYAN}Following all service logs...${NC}"
        dc logs -f
    fi

elif [ "$1" = "resources" ]; then
    show_header
    echo -e "${CYAN}${GEAR} Resource Management${NC}"
    echo ""

    if [ "$2" = "regen" ]; then
        RATIO_ARG=""
        [ -n "$3" ] && RATIO_ARG="--ratio $3"
        "$SCRIPT_DIR/auto-resources.sh" $RATIO_ARG
        echo ""
        echo -e "${YELLOW}برای اعمال تغییرات:${NC}"
        echo -e "  ${GREEN}./ignite.sh up${NC}  یا  ${GREEN}dc up -d${NC}"
    elif [ "$2" = "show" ]; then
        "$SCRIPT_DIR/auto-resources.sh" --dry-run
    else
        echo -e "${WHITE}دستورات resource:${NC}"
        echo -e "  ${GREEN}./ignite.sh resources show${NC}        - نمایش تخصیص فعلی"
        echo -e "  ${GREEN}./ignite.sh resources regen${NC}       - تولید مجدد با 85% RAM"
        echo -e "  ${GREEN}./ignite.sh resources regen 70${NC}    - تولید مجدد با 70% RAM"
    fi

elif [ "$1" = "security" ]; then
    show_header
    echo -e "${CYAN}${GEAR} Security Management${NC}"
    echo ""

    if [ "$2" = "regen-auth" ]; then
        # Regenerate monitoring BasicAuth password
        NEW_PASS="${3:-}"
        if [ -z "$NEW_PASS" ]; then
            NEW_PASS=$(openssl rand -base64 14 | tr -d '=/+' | head -c 16)
            echo -e "${YELLOW}No password provided — generated random:${NC} ${WHITE}$NEW_PASS${NC}"
        fi
        NEW_HASH=$(openssl passwd -apr1 "$NEW_PASS")
        # Update hash in middlewares.yml
        sed -i "s|\"admin:\\\$apr1\\\$[^\"]*\"|\"admin:$NEW_HASH\"|g" "$SCRIPT_DIR/traefik/middlewares.yml"
        # Update MONITOR_ADMIN_PASS in .env
        sed -i "s|^MONITOR_ADMIN_PASS=.*|MONITOR_ADMIN_PASS=$NEW_PASS|" "$SCRIPT_DIR/.env"
        echo -e "${GREEN}✔ Monitoring password updated${NC}"
        echo -e "  ${WHITE}User:${NC} admin"
        echo -e "  ${WHITE}Pass:${NC} ${YELLOW}$NEW_PASS${NC}"
        echo -e "  ${WHITE}Hash:${NC} $NEW_HASH"
        echo ""
        echo -e "${YELLOW}Restart Traefik to apply:${NC}"
        echo -e "  ${GREEN}dc restart traefik${NC}"
    elif [ "$2" = "ssl-email" ]; then
        # Update Let's Encrypt email
        if [ -z "$3" ]; then
            echo -e "${RED}Usage: ./ignite.sh security ssl-email your@email.com${NC}"
        else
            sed -i "s|^LETSENCRYPT_EMAIL=.*|LETSENCRYPT_EMAIL=$3|" "$SCRIPT_DIR/.env"
            echo -e "${GREEN}✔ Let's Encrypt email set to: ${WHITE}$3${NC}"
            echo -e "${YELLOW}Restart Traefik to apply:${NC} ${GREEN}dc restart traefik${NC}"
        fi
    elif [ "$2" = "check-certs" ]; then
        # Show current Let's Encrypt cert status
        ACME_FILE="$SCRIPT_DIR/traefik/letsencrypt/acme.json"
        if [ -f "$ACME_FILE" ]; then
            echo -e "${GREEN}✔ acme.json exists${NC}"
            python3 -c "
import json, datetime
with open('$ACME_FILE') as f:
    data = json.load(f)
resolver = data.get('letsencrypt', {})
certs = resolver.get('Certificates', [])
if not certs:
    print('  No certificates yet — Let\\'s Encrypt will provision on first request')
for c in certs:
    domain = c.get('domain', {}).get('main', 'unknown')
    print(f'  Domain: {domain}')
" 2>/dev/null || echo -e "${YELLOW}  acme.json exists but no certs yet (waiting for DNS)${NC}"
        else
            echo -e "${YELLOW}  acme.json not found — Let's Encrypt not yet activated${NC}"
            echo -e "  Make sure DNS *.pixelstack.cloud → your server IP is configured"
        fi
    else
        echo -e "${WHITE}Security commands:${NC}"
        echo -e "  ${GREEN}./ignite.sh security regen-auth [pass]${NC}  - Regenerate monitoring BasicAuth password"
        echo -e "  ${GREEN}./ignite.sh security ssl-email <email>${NC}   - Set Let's Encrypt email"
        echo -e "  ${GREEN}./ignite.sh security check-certs${NC}         - Check SSL certificate status"
        echo ""
        echo -e "${WHITE}Protected monitoring routes (user: admin):${NC}"
        echo -e "  ${CYAN}prometheus.pixelstack.cloud${NC}   - Prometheus metrics"
        echo -e "  ${CYAN}tracing.pixelstack.cloud${NC}      - Jaeger traces"
        echo -e "  ${CYAN}alerts.pixelstack.cloud${NC}       - Alertmanager"
        echo -e "  ${CYAN}redis.pixelstack.cloud${NC}        - Redis Commander"
        echo -e "  ${CYAN}mail.pixelstack.cloud${NC}         - Mailpit"
        echo -e "  ${CYAN}traefik.pixelstack.cloud${NC}      - Traefik dashboard"
        echo -e "  ${CYAN}ops.pixelstack.cloud${NC}          - Ops Center"
    fi

else
    show_header
    echo -e "${WHITE}Usage: ${CYAN}./ignite.sh${NC} ${YELLOW}[command]${NC}"
    echo ""
    echo -e "${CYAN}Available commands:${NC}"
    echo -e "  ${GREEN}up/start${NC}              - Start all services"
    echo -e "  ${RED}down/stop${NC}             - Stop all services"
    echo -e "  ${YELLOW}restart${NC}               - Restart all services"
    echo -e "  ${BLUE}logs [service]${NC}        - Show logs (optionally for specific service)"
    echo -e "  ${CYAN}resources show${NC}        - نمایش تخصیص منابع"
    echo -e "  ${CYAN}resources regen [%]${NC}   - تولید مجدد .env.resources"
    echo -e "  ${PURPLE}security regen-auth${NC}   - Regenerate monitoring password"
    echo -e "  ${PURPLE}security ssl-email${NC}    - Set Let's Encrypt email"
    echo -e "  ${PURPLE}security check-certs${NC}  - Check SSL certificate status"
    echo ""
    echo -e "${PURPLE}Examples:${NC}"
    echo -e "  ${WHITE}./ignite.sh up${NC}"
    echo -e "  ${WHITE}./ignite.sh logs custom-api${NC}"
    echo -e "  ${WHITE}./ignite.sh resources regen 80${NC}"
    echo -e "  ${WHITE}./ignite.sh security regen-auth MyNewPass123${NC}"
fi
