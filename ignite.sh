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

show_header() {
    clear
    echo ""
    echo -e "${PURPLE}╔══════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${PURPLE}║                    ${WHITE}${FIRE} IgniteStack Platform ${FIRE}${PURPLE}                     ║${NC}"
    echo -e "${PURPLE}╚══════════════════════════════════════════════════════════════╝${NC}"
    echo ""
}

if [ "$1" = "up" ] || [ "$1" = "start" ]; then
    show_header
    echo -e "${GREEN}${ROCKET} Starting IgniteStack Platform...${NC}"
    echo ""
    
    echo -e "${CYAN}${LIGHTNING} Building and starting all services...${NC}"
    sudo docker compose up -d --build
    
    echo ""
    echo -e "${GREEN}${SPARKLES} IgniteStack is igniting! ${SPARKLES}${NC}"
    echo -e "${YELLOW}${GEAR} Running status check in 3 seconds...${NC}"
    sleep 3
    
    ./scripts/status.sh

elif [ "$1" = "down" ] || [ "$1" = "stop" ]; then
    show_header
    echo -e "${YELLOW}${STOP} Stopping IgniteStack Platform...${NC}"
    echo ""
    
    sudo docker compose down
    
    echo ""
    echo -e "${RED}${STOP} IgniteStack has been stopped gracefully${NC}"
    echo ""

elif [ "$1" = "restart" ]; then
    show_header
    echo -e "${YELLOW}${GEAR} Restarting IgniteStack Platform...${NC}"
    echo ""
    
    echo -e "${RED}${STOP} Stopping services...${NC}"
    sudo docker compose down
    
    echo ""
    echo -e "${GREEN}${ROCKET} Starting services...${NC}"
    sudo docker compose up -d --build
    
    echo ""
    echo -e "${GREEN}${SPARKLES} IgniteStack has been restarted! ${SPARKLES}${NC}"
    echo -e "${YELLOW}${GEAR} Running status check in 3 seconds...${NC}"
    sleep 3
    
    ./scripts/status.sh

elif [ "$1" = "logs" ]; then
    show_header
    echo -e "${BLUE}${GEAR} Showing IgniteStack logs...${NC}"
    echo ""
    
    if [ -n "$2" ]; then
        echo -e "${CYAN}Following logs for service: ${WHITE}$2${NC}"
        sudo docker compose logs -f "$2"
    else
        echo -e "${CYAN}Following all service logs...${NC}"
        sudo docker compose logs -f
    fi

else
    show_header
    echo -e "${WHITE}Usage: ${CYAN}./ignite.sh${NC} ${YELLOW}[command]${NC}"
    echo ""
    echo -e "${CYAN}Available commands:${NC}"
    echo -e "  ${GREEN}up/start${NC}     - Start all services"
    echo -e "  ${RED}down/stop${NC}    - Stop all services"
    echo -e "  ${YELLOW}restart${NC}      - Restart all services"
    echo -e "  ${BLUE}logs [service]${NC} - Show logs (optionally for specific service)"
    echo ""
    echo -e "${PURPLE}Examples:${NC}"
    echo -e "  ${WHITE}./ignite.sh up${NC}"
    echo -e "  ${WHITE}./ignite.sh logs custom-api${NC}"
    echo -e "  ${WHITE}./ignite.sh restart${NC}"
    echo ""
fi
