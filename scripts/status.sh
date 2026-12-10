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
CHECK="✅"
CROSS="❌"
CLOCK="⏳"
ROCKET="🚀"
FIRE="🔥"
STAR="⭐"
LIGHTNING="⚡"
GEAR="⚙️"

clear

echo ""
echo -e "${PURPLE}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${PURPLE}║                    ${WHITE}${FIRE} PixelStack Platform ${FIRE}${PURPLE}                     ║${NC}"
echo -e "${PURPLE}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""

echo -e "${CYAN}${LIGHTNING} Checking Docker Services Status...${NC}"
echo ""

# Function to get container status
get_status() {
    local container_name=$1
    local status
    status=$(docker inspect --format='{{.State.Status}}' "$container_name" 2>/dev/null)
    local health
    health=$(docker inspect --format='{{.State.Health.Status}}' "$container_name" 2>/dev/null)
    
    if [ "$status" = "running" ]; then
        if [ "$health" = "healthy" ] || [ "$health" = "" ]; then
            echo -e "${GREEN}${CHECK} Running${NC}"
        elif [ "$health" = "unhealthy" ]; then
            echo -e "${YELLOW}${CLOCK} Unhealthy${NC}"
        else
            echo -e "${YELLOW}${CLOCK} Starting${NC}"
        fi
    elif [ "$status" = "exited" ]; then
        echo -e "${RED}${CROSS} Stopped${NC}"
    else
        echo -e "${RED}${CROSS} Not Found${NC}"
    fi
}

# Service definitions
declare -A services=(
    ["pixelstack_nginx"]="${ROCKET} Nginx Proxy"
    ["pixelstack_custom_api"]="${GEAR} Custom API"
    ["pixelstack_web_frontend"]="${STAR} Web Frontend"
    ["pixelstack_admin_frontend"]="${STAR} Admin Frontend"
    ["pixelstack_serverfrontend"]="${STAR} Server Frontend"
    ["pixelstack_strapi"]="${GEAR} Strapi CMS"
    ["pixelstack_mongodb"]="${GEAR} MongoDB"
    ["pixelstack_custom_redis"]="${GEAR} Custom Redis"
    ["pixelstack_saleor_api"]="${ROCKET} Saleor API"
    ["pixelstack_saleor_dashboard"]="${STAR} Saleor Dashboard"
    ["pixelstack_saleor_db"]="${GEAR} Saleor Database"
    ["pixelstack_saleor_redis"]="${GEAR} Saleor Redis"
    ["pixelstack_jaeger"]="${GEAR} Jaeger Tracing"
    ["pixelstack_mailpit"]="${GEAR} Mailpit"
)

# Check each service
for container in "${!services[@]}"; do
    status=$(get_status $container)
    printf "%-35s %s\n" "${services[$container]}" "$status"
done

echo ""
echo -e "${BLUE}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║                        ${WHITE}Quick Access URLs${BLUE}                        ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""

echo -e "${CYAN}${ROCKET} Web Frontend:${NC}      http://localhost"
echo -e "${CYAN}${STAR} Admin Frontend:${NC}    http://localhost/admin"
echo -e "${CYAN}${GEAR} Server Control:${NC}    http://localhost/server"
echo -e "${CYAN}${GEAR} Strapi CMS:${NC}       http://localhost:1337"
echo -e "${CYAN}${ROCKET} Saleor API:${NC}       http://localhost/api/saleor"
echo -e "${CYAN}${GEAR} Mailpit:${NC}          http://localhost:8025"
echo -e "${CYAN}${GEAR} Jaeger:${NC}           http://localhost:16686"

echo ""

# Count running containers
running_count=$(docker ps --filter "name=pixelstack_" --format "table {{.Names}}" | grep -c pixelstack_ 2>/dev/null || echo "0")
total_count=${#services[@]}

if [ "$running_count" -eq "$total_count" ]; then
    echo -e "${GREEN}${FIRE} All services are running perfectly! ${FIRE}${NC}"
    echo -e "${GREEN}${LIGHTNING} PixelStack is fully operational! ${LIGHTNING}${NC}"
elif [ "$running_count" -gt 0 ]; then
    echo -e "${YELLOW}${CLOCK} $running_count/$total_count services are running${NC}"
else
    echo -e "${RED}${CROSS} No services are currently running${NC}"
fi

echo ""
echo -e "${PURPLE}${STAR} Happy coding with PixelStack! ${STAR}${NC}"
echo ""
