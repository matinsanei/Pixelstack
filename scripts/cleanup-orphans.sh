#!/bin/bash

# 🎨 Colors
CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
WHITE='\033[1;37m'
NC='\033[0m'

echo -e "${CYAN}╔════════════════════════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║${WHITE}              🧹 Cleanup Orphan Containers                     ${CYAN}║${NC}"
echo -e "${CYAN}╚════════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Find all orphan containers
ORPHANS=$(docker ps -a --format '{{.Names}}' | grep pixelstack | sort)

if [ -z "$ORPHANS" ]; then
    echo -e "${GREEN}✅ No orphan containers found!${NC}"
    exit 0
fi

echo -e "${YELLOW}📋 Found pixelstack containers:${NC}"
echo ""

# Show status of each container
echo -e "${CYAN}Container Status:${NC}"
docker ps -a --format "table {{.Names}}\t{{.Status}}\t{{.Image}}" | head -1
docker ps -a --format "table {{.Names}}\t{{.Status}}\t{{.Image}}" | grep pixelstack

echo ""
echo -e "${YELLOW}⚠️  This will remove all stopped/orphan containers${NC}"
echo -e "${YELLOW}   Running containers will be stopped first${NC}"
echo ""
read -p "Do you want to continue? (y/n): " confirm

if [[ $confirm != "y" ]]; then
    echo -e "${RED}Cancelled${NC}"
    exit 0
fi

echo ""
echo -e "${CYAN}🔄 Processing containers...${NC}"
echo ""

# Stop all running containers first
echo -e "${YELLOW}Stopping running containers...${NC}"
docker ps -q --filter "name=pixelstack" | xargs -r docker stop 2>/dev/null || true
echo ""

# Remove all containers
echo -e "${YELLOW}Removing containers...${NC}"
docker ps -aq --filter "name=pixelstack" | xargs -r docker rm 2>/dev/null || true
echo ""

# Remove unused networks
echo -e "${YELLOW}Removing unused networks...${NC}"
docker network prune -f
echo ""

# Remove unused volumes (optional - be careful!)
echo ""
read -p "Do you want to remove unused volumes? (y/n): " remove_volumes

if [[ $remove_volumes == "y" ]]; then
    echo ""
    echo -e "${RED}⚠️  WARNING: This will delete unused data!${NC}"
    read -p "Are you sure? Type 'DELETE' to confirm: " final_confirm
    
    if [[ $final_confirm == "DELETE" ]]; then
        echo -e "${YELLOW}Removing unused volumes...${NC}"
        docker volume prune -f
    else
        echo -e "${YELLOW}Skipping volume cleanup${NC}"
    fi
fi

echo ""
echo -e "${GREEN}✅ Cleanup completed!${NC}"
echo ""
echo -e "${CYAN}📊 Current status:${NC}"
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | grep -E "NAMES|pixelstack" || echo "No pixelstack containers running"
echo ""
echo -e "${YELLOW}💡 To restart services:${NC}"
echo -e "   ${WHITE}./ignite-cli.sh${NC}"
echo ""
