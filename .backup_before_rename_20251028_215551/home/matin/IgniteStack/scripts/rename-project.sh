#!/bin/bash

# Script to rename project from ignitestack to IgniteStack
# Usage: ./rename-project.sh

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

OLD_NAME="ignitestack"
NEW_NAME="ignitestack"  # lowercase for containers
NEW_NAME_CAPS="IgniteStack"  # for display/comments

PROJECT_DIR="/home/matin/IgniteStack"
BACKUP_DIR="$PROJECT_DIR/.backup_before_rename_$(date +%Y%m%d_%H%M%S)"

echo -e "${YELLOW}════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}   Project Rename: ${OLD_NAME} → ${NEW_NAME_CAPS}${NC}"
echo -e "${YELLOW}════════════════════════════════════════════════════${NC}\n"

# Step 0: Create backup
echo -e "${YELLOW}Step 0: Creating backup...${NC}"
mkdir -p "$BACKUP_DIR"

# Backup all config files
echo "  → Backing up docker-compose files..."
find "$PROJECT_DIR" -type f \( -name "*.yml" -o -name "*.yaml" \) -not -path "*/node_modules/*" -not -path "*/.git/*" -not -path "*/.backup*" -exec cp --parents {} "$BACKUP_DIR/" \;

echo "  → Backing up environment files..."
find "$PROJECT_DIR" -type f -name ".env*" -not -path "*/node_modules/*" -not -path "*/.git/*" -not -path "*/.backup*" -exec cp --parents {} "$BACKUP_DIR/" \;

echo "  → Backing up shell scripts..."
find "$PROJECT_DIR" -type f -name "*.sh" -not -path "*/node_modules/*" -not -path "*/.git/*" -not -path "*/.backup*" -exec cp --parents {} "$BACKUP_DIR/" \;

echo "  → Backing up nginx configs..."
if [ -d "$PROJECT_DIR/nginx" ]; then
    cp -r "$PROJECT_DIR/nginx" "$BACKUP_DIR/"
fi

echo "  → Backing up documentation..."
find "$PROJECT_DIR" -type f \( -name "*.md" -o -name "*.txt" \) -not -path "*/node_modules/*" -not -path "*/.git/*" -not -path "*/.backup*" -exec cp --parents {} "$BACKUP_DIR/" \;

echo -e "${GREEN}✓ Backup created at: $BACKUP_DIR${NC}"
echo -e "${YELLOW}  To restore: cp -r $BACKUP_DIR/* $PROJECT_DIR/${NC}\n"

# Step 1: Stop all containers
echo -e "${YELLOW}Step 1: Stopping all containers...${NC}"
cd "$PROJECT_DIR"
docker compose down 2>/dev/null || true
cd "$PROJECT_DIR/database-infrastructure"
docker compose -f docker-compose.db.yml down 2>/dev/null || true
echo -e "${GREEN}✓ Containers stopped${NC}\n"

# Step 2: Rename in docker-compose files
echo -e "${YELLOW}Step 2: Updating docker-compose files...${NC}"
find "$PROJECT_DIR" -type f \( -name "*.yml" -o -name "*.yaml" \) -not -path "*/node_modules/*" -not -path "*/.git/*" | while read -r file; do
    if grep -q "$OLD_NAME" "$file" 2>/dev/null; then
        echo "  → $file"
        sed -i "s/${OLD_NAME}/${NEW_NAME}/g" "$file"
        sed -i "s/${OLD_NAME^}/${NEW_NAME_CAPS}/g" "$file"
    fi
done
echo -e "${GREEN}✓ Docker compose files updated${NC}\n"

# Step 3: Rename in .env files
echo -e "${YELLOW}Step 3: Updating environment files...${NC}"
find "$PROJECT_DIR" -type f -name ".env*" -not -path "*/node_modules/*" -not -path "*/.git/*" | while read -r file; do
    if grep -q "$OLD_NAME" "$file" 2>/dev/null; then
        echo "  → $file"
        sed -i "s/${OLD_NAME}/${NEW_NAME}/g" "$file"
        sed -i "s/${OLD_NAME^^}/${NEW_NAME^^}/g" "$file"
    fi
done
echo -e "${GREEN}✓ Environment files updated${NC}\n"

# Step 4: Rename in shell scripts
echo -e "${YELLOW}Step 4: Updating shell scripts...${NC}"
find "$PROJECT_DIR" -type f -name "*.sh" -not -path "*/node_modules/*" -not -path "*/.git/*" | while read -r file; do
    if grep -q "$OLD_NAME" "$file" 2>/dev/null; then
        echo "  → $file"
        sed -i "s/${OLD_NAME}/${NEW_NAME}/g" "$file"
        sed -i "s/${OLD_NAME^}/${NEW_NAME_CAPS}/g" "$file"
    fi
done
echo -e "${GREEN}✓ Shell scripts updated${NC}\n"

# Step 5: Rename in nginx configs
echo -e "${YELLOW}Step 5: Updating nginx configurations...${NC}"
find "$PROJECT_DIR/nginx" -type f -name "*.conf" 2>/dev/null | while read -r file; do
    if grep -q "$OLD_NAME" "$file" 2>/dev/null; then
        echo "  → $file"
        sed -i "s/${OLD_NAME}/${NEW_NAME}/g" "$file"
    fi
done
echo -e "${GREEN}✓ Nginx configs updated${NC}\n"

# Step 6: Rename in README and documentation
echo -e "${YELLOW}Step 6: Updating documentation files...${NC}"
find "$PROJECT_DIR" -type f \( -name "*.md" -o -name "*.txt" \) -not -path "*/node_modules/*" -not -path "*/.git/*" | while read -r file; do
    if grep -q "$OLD_NAME" "$file" 2>/dev/null; then
        echo "  → $file"
        sed -i "s/${OLD_NAME}/${NEW_NAME}/g" "$file"
        sed -i "s/${OLD_NAME^}/${NEW_NAME_CAPS}/g" "$file"
        sed -i "s/Ghaem Plast/${NEW_NAME_CAPS}/g" "$file"
        sed -i "s/ghaem-plastic/${NEW_NAME}/g" "$file"
    fi
done
echo -e "${GREEN}✓ Documentation updated${NC}\n"

# Step 7: Remove old containers and networks
echo -e "${YELLOW}Step 7: Cleaning up old Docker resources...${NC}"
docker ps -a --format "{{.Names}}" | grep "^${OLD_NAME}_" | xargs -r docker rm -f 2>/dev/null || true
docker network ls --format "{{.Name}}" | grep "${OLD_NAME}" | xargs -r docker network rm 2>/dev/null || true
docker volume ls --format "{{.Name}}" | grep "${OLD_NAME}" | xargs -r docker volume rm 2>/dev/null || true
echo -e "${GREEN}✓ Old Docker resources removed${NC}\n"

# Step 8: Summary
echo -e "${GREEN}════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}   ✓ Rename Complete!${NC}"
echo -e "${GREEN}════════════════════════════════════════════════════${NC}\n"

echo -e "${YELLOW}Summary of changes:${NC}"
echo -e "  • Container names: ${OLD_NAME}_* → ${NEW_NAME}_*"
echo -e "  • Network name: ${OLD_NAME}-network → ${NEW_NAME}-network"
echo -e "  • All configs updated across:"
echo -e "    - Docker Compose files"
echo -e "    - Environment files"
echo -e "    - Shell scripts"
echo -e "    - Nginx configs"
echo -e "    - Documentation"

echo -e "\n${YELLOW}Next steps:${NC}"
echo -e "  1. Review changes: git diff"
echo -e "  2. Start services: docker compose up -d"
echo -e "  3. Check logs: docker compose logs -f"
echo -e "  4. Commit changes: git commit -am 'Rename project to ${NEW_NAME_CAPS}'"

echo -e "\n${GREEN}Done! 🎉${NC}\n"
