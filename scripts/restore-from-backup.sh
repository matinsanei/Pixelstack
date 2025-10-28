#!/bin/bash

# Script to restore project from backup
# Usage: ./restore-from-backup.sh [backup_directory]

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

PROJECT_DIR="/home/matin/IgniteStack"

# Check if backup directory is provided
if [ -z "$1" ]; then
    echo -e "${RED}Error: Please provide backup directory${NC}"
    echo -e "Usage: $0 <backup_directory>"
    echo -e "\nAvailable backups:"
    ls -ld "$PROJECT_DIR"/.backup_before_rename_* 2>/dev/null || echo "  No backups found"
    exit 1
fi

BACKUP_DIR="$1"

if [ ! -d "$BACKUP_DIR" ]; then
    echo -e "${RED}Error: Backup directory not found: $BACKUP_DIR${NC}"
    exit 1
fi

echo -e "${YELLOW}════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}   Restoring from Backup${NC}"
echo -e "${YELLOW}════════════════════════════════════════════════════${NC}\n"

echo -e "${YELLOW}Backup location: ${NC}$BACKUP_DIR"
echo -e "${RED}WARNING: This will overwrite current files!${NC}"
read -p "Continue? (yes/no): " confirm

if [ "$confirm" != "yes" ]; then
    echo -e "${YELLOW}Restore cancelled${NC}"
    exit 0
fi

# Stop containers
echo -e "\n${YELLOW}Stopping containers...${NC}"
cd "$PROJECT_DIR"
docker compose down 2>/dev/null || true
cd "$PROJECT_DIR/database-infrastructure"
docker compose -f docker-compose.db.yml down 2>/dev/null || true

# Restore files
echo -e "${YELLOW}Restoring files...${NC}"
cd "$BACKUP_DIR"
cp -rv home/matin/IgniteStack/* "$PROJECT_DIR/" 2>/dev/null || cp -rv ./* "$PROJECT_DIR/"

echo -e "\n${GREEN}════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}   ✓ Restore Complete!${NC}"
echo -e "${GREEN}════════════════════════════════════════════════════${NC}\n"

echo -e "${YELLOW}Next steps:${NC}"
echo -e "  1. Review restored files"
echo -e "  2. Start services: docker compose up -d"
echo -e "  3. Check status: docker compose ps"

echo -e "\n${GREEN}Done! 🎉${NC}\n"
