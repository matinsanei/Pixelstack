#!/bin/bash

# Dry-run script to show what will be changed
# Usage: ./preview-rename.sh

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

OLD_NAME="ignitestack"
NEW_NAME="ignitestack"
PROJECT_DIR="/home/matin/IgniteStack"

echo -e "${BLUE}════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}   Preview: Files that will be changed${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════${NC}\n"

count=0

echo -e "${YELLOW}Docker Compose files:${NC}"
while IFS= read -r file; do
    if grep -q "$OLD_NAME" "$file" 2>/dev/null; then
        matches=$(grep -c "$OLD_NAME" "$file" 2>/dev/null)
        echo -e "  ${GREEN}✓${NC} $file (${matches} occurrences)"
        ((count+=matches))
    fi
done < <(find "$PROJECT_DIR" -type f \( -name "*.yml" -o -name "*.yaml" \) -not -path "*/node_modules/*" -not -path "*/.git/*")

echo -e "\n${YELLOW}Environment files:${NC}"
while IFS= read -r file; do
    if grep -q "$OLD_NAME" "$file" 2>/dev/null; then
        matches=$(grep -c "$OLD_NAME" "$file" 2>/dev/null)
        echo -e "  ${GREEN}✓${NC} $file (${matches} occurrences)"
        ((count+=matches))
    fi
done < <(find "$PROJECT_DIR" -type f -name ".env*" -not -path "*/node_modules/*" -not -path "*/.git/*")

echo -e "\n${YELLOW}Shell scripts:${NC}"
while IFS= read -r file; do
    if grep -q "$OLD_NAME" "$file" 2>/dev/null; then
        matches=$(grep -c "$OLD_NAME" "$file" 2>/dev/null)
        echo -e "  ${GREEN}✓${NC} $file (${matches} occurrences)"
        ((count+=matches))
    fi
done < <(find "$PROJECT_DIR" -type f -name "*.sh" -not -path "*/node_modules/*" -not -path "*/.git/*")

echo -e "\n${YELLOW}Nginx configs:${NC}"
if [ -d "$PROJECT_DIR/nginx" ]; then
    while IFS= read -r file; do
        if grep -q "$OLD_NAME" "$file" 2>/dev/null; then
            matches=$(grep -c "$OLD_NAME" "$file" 2>/dev/null)
            echo -e "  ${GREEN}✓${NC} $file (${matches} occurrences)"
            ((count+=matches))
        fi
    done < <(find "$PROJECT_DIR/nginx" -type f -name "*.conf")
fi

echo -e "\n${YELLOW}Documentation:${NC}"
while IFS= read -r file; do
    if grep -q "$OLD_NAME" "$file" 2>/dev/null; then
        matches=$(grep -c "$OLD_NAME" "$file" 2>/dev/null)
        echo -e "  ${GREEN}✓${NC} $file (${matches} occurrences)"
        ((count+=matches))
    fi
done < <(find "$PROJECT_DIR" -type f \( -name "*.md" -o -name "*.txt" \) -not -path "*/node_modules/*" -not -path "*/.git/*")

echo -e "\n${BLUE}════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}   Summary${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════${NC}\n"

echo -e "Total occurrences to replace: ${GREEN}${count}${NC}"
echo -e "Old name: ${YELLOW}${OLD_NAME}${NC}"
echo -e "New name: ${GREEN}${NEW_NAME}${NC}"

echo -e "\n${YELLOW}Example changes:${NC}"
echo -e "  • Container: ${OLD_NAME}_nginx → ${NEW_NAME}_nginx"
echo -e "  • Network: ${OLD_NAME}-network → ${NEW_NAME}-network"
echo -e "  • Volumes: ${OLD_NAME}_* → ${NEW_NAME}_*"

echo -e "\n${GREEN}To proceed: ./scripts/rename-project.sh${NC}"
echo -e "${YELLOW}To restore: ./scripts/restore-from-backup.sh <backup_dir>${NC}\n"
