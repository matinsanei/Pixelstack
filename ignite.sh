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
    elif [ "$2" = "change-password" ]; then
        # Change Authelia user password
        UNAME="${3:-admin}"
        UPASS="${4:-}"
        if [ -z "$UPASS" ]; then
            echo -e "${RED}Usage: ./ignite.sh security change-password <username> <new-password>${NC}"
        else
            NEW_HASH=$(docker run --rm authelia/authelia:latest authelia crypto hash generate argon2 --password "$UPASS" 2>/dev/null | grep -oP '\$argon2.*')
            if [ -z "$NEW_HASH" ]; then
                echo -e "${RED}Failed to generate hash (is Docker running?)${NC}"
            else
                # Replace the password line for this user in users_database.yml
                python3 -c "
import re, sys
with open('$SCRIPT_DIR/authelia/users_database.yml', 'r') as f:
    content = f.read()
# Find user block and replace password line
pattern = r'(  $UNAME:\n(?:.*\n)*?    password: )\"[^\"]+\"'
replacement = r'\1\"$NEW_HASH\"'
new_content = re.sub(pattern, replacement, content, flags=re.MULTILINE)
with open('$SCRIPT_DIR/authelia/users_database.yml', 'w') as f:
    f.write(new_content)
print('done')
" 2>/dev/null || sed -i "s|    password: \".*\"|    password: \"$NEW_HASH\"|" "$SCRIPT_DIR/authelia/users_database.yml"
                echo -e "${GREEN}✔ Password changed for user: ${WHITE}$UNAME${NC}"
                echo -e "  ${WHITE}New hash:${NC} $NEW_HASH"
                echo -e "${YELLOW}Authelia auto-reloads users_database.yml — no restart needed.${NC}"
            fi
        fi
    elif [ "$2" = "add-user" ]; then
        # Add a new user to Authelia
        UNAME="${3:-}"
        UPASS="${4:-}"
        UEMAIL="${5:-${3}@pixelstack.cloud}"
        UGROUP="${6:-monitoring}"
        if [ -z "$UNAME" ] || [ -z "$UPASS" ]; then
            echo -e "${RED}Usage: ./ignite.sh security add-user <username> <password> [email] [group]${NC}"
            echo -e "  Groups: ${CYAN}admins${NC} (Tier 1 - requires 2FA)  |  ${CYAN}monitoring${NC} (Tier 2 - password only)"
        else
            NEW_HASH=$(docker run --rm authelia/authelia:latest authelia crypto hash generate argon2 --password "$UPASS" 2>/dev/null | grep -oP '\$argon2.*')
            if [ -z "$NEW_HASH" ]; then
                echo -e "${RED}Failed to generate hash (is Docker running?)${NC}"
            else
                cat >> "$SCRIPT_DIR/authelia/users_database.yml" << USEREOF

  $UNAME:
    disabled: false
    displayname: "$UNAME"
    password: "$NEW_HASH"
    email: $UEMAIL
    groups:
      - $UGROUP
USEREOF
                echo -e "${GREEN}✔ User '${WHITE}$UNAME${GREEN}' added (group: ${WHITE}$UGROUP${GREEN})${NC}"
                echo -e "${YELLOW}Authelia auto-reloads — no restart needed.${NC}"
                if [ "$UGROUP" = "admins" ]; then
                    echo -e "${CYAN}ℹ User is in 'admins' group → must enroll TOTP at:${NC}"
                    echo -e "  ${WHITE}https://auth.pixelstack.cloud${NC}"
                fi
            fi
        fi
    elif [ "$2" = "rotate-secrets" ]; then
        # Rotate all Authelia secrets
        echo -e "${YELLOW}${GEAR} Rotating Authelia secrets...${NC}"
        NEW_JWT=$(openssl rand -hex 32)
        NEW_SESSION=$(openssl rand -hex 32)
        NEW_STORAGE=$(openssl rand -hex 32)
        sed -i "s|^AUTHELIA_JWT_SECRET=.*|AUTHELIA_JWT_SECRET=$NEW_JWT|" "$SCRIPT_DIR/.env"
        sed -i "s|^AUTHELIA_SESSION_SECRET=.*|AUTHELIA_SESSION_SECRET=$NEW_SESSION|" "$SCRIPT_DIR/.env"
        sed -i "s|^AUTHELIA_STORAGE_ENCRYPTION_KEY=.*|AUTHELIA_STORAGE_ENCRYPTION_KEY=$NEW_STORAGE|" "$SCRIPT_DIR/.env"
        echo -e "${GREEN}✔ Secrets rotated in .env${NC}"
        echo -e "${RED}⚠ All active sessions will be invalidated!${NC}"
        echo -e "${YELLOW}Restart Authelia to apply:${NC} ${GREEN}dc restart authelia${NC}"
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
        echo -e "  ${GREEN}./ignite.sh security regen-auth [pass]${NC}           - Rotate BasicAuth fallback password"
        echo -e "  ${GREEN}./ignite.sh security ssl-email <email>${NC}           - Set Let's Encrypt email"
        echo -e "  ${GREEN}./ignite.sh security check-certs${NC}                 - Check SSL certificate status"
        echo -e "  ${GREEN}./ignite.sh security change-password <u> <p>${NC}     - Change Authelia user password"
        echo -e "  ${GREEN}./ignite.sh security add-user <u> <p> [e] [g]${NC}   - Add new Authelia user"
        echo -e "  ${GREEN}./ignite.sh security rotate-secrets${NC}              - Rotate all Authelia secrets"
        echo ""
        echo -e "${WHITE}Auth Tiers:${NC}"
        echo -e "  ${RED}🔴 Tier 1 — two_factor${NC} (password + TOTP required):"
        echo -e "     ${CYAN}redis${NC} · ${CYAN}traefik${NC} · ${CYAN}ops${NC} · ${CYAN}alerts${NC}"
        echo -e "  ${YELLOW}🟡 Tier 2 — one_factor${NC} (password only):"
        echo -e "     ${CYAN}prometheus${NC} · ${CYAN}tracing${NC} · ${CYAN}mail${NC} · ${CYAN}db${NC} · ${CYAN}monitor${NC}"
        echo -e "  ${WHITE}Login portal:${NC} https://auth.pixelstack.cloud"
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
    echo -e "  ${PURPLE}security regen-auth${NC}   - Rotate BasicAuth fallback password"
    echo -e "  ${PURPLE}security ssl-email${NC}    - Set Let's Encrypt email"
    echo -e "  ${PURPLE}security check-certs${NC}  - Check SSL certificate status"
    echo -e "  ${PURPLE}security change-password${NC} - Change Authelia user password"
    echo -e "  ${PURPLE}security add-user${NC}     - Add new Authelia user"
    echo -e "  ${PURPLE}security rotate-secrets${NC} - Rotate Authelia secrets"
    echo ""
    echo -e "${PURPLE}Examples:${NC}"
    echo -e "  ${WHITE}./ignite.sh up${NC}"
    echo -e "  ${WHITE}./ignite.sh logs custom-api${NC}"
    echo -e "  ${WHITE}./ignite.sh resources regen 80${NC}"
    echo -e "  ${WHITE}./ignite.sh security regen-auth MyNewPass123${NC}"
fi
