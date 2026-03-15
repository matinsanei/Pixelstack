#!/bin/bash

# =====================================================
# 🎫 PixelStack License Generator CLI
# =====================================================
# This script provides a convenient CLI utility for
# generating and registering new license records.
#
# Usage:
#   ./create-license.sh
#   ./create-license.sh --key MYKEY-2026 --type DEV --days 365
# =====================================================

set -e

# ANSI color codes used for formatted CLI output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # Reset terminal color

# Default configuration values
LICENSE_KEY=""
LICENSE_TYPE="DEV"
DAYS=365
IS_ACTIVE=true
MAX_ACTIVATIONS=1

# Supabase connection configuration (override via environment variables if needed)
SUPABASE_PROJECT_REF="${SUPABASE_PROJECT_REF:-ecctqsbsofriwgimnwvb}"
SUPABASE_DB_PASSWORD="${SUPABASE_DB_PASSWORD:-your-db-password}"
SUPABASE_URL="https://${SUPABASE_PROJECT_REF}.supabase.co"

print_banner() {
    echo -e "${BLUE}"
    echo "╔═══════════════════════════════════════════════════╗"
    echo "║   🎫 PixelStack License Generator                ║"
    echo "║   Create new licenses for your customers         ║"
    echo "╚═══════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

print_usage() {
    echo -e "${YELLOW}Usage:${NC}"
    echo "  $0 [options]"
    echo ""
    echo -e "${YELLOW}Options:${NC}"
    echo "  --key KEY           License key (default: auto-generated)"
    echo "  --type TYPE         License type: DEV, TRIAL, PRODUCTION, ENTERPRISE (default: DEV)"
    echo "  --days DAYS         Number of days before license expiration (default: 365)"
    echo "  --inactive          Create the license in an inactive state"
    echo "  --max-activations N Maximum number of allowed device activations (default: 1)"
    echo "  --customer NAME     Customer name to be stored in metadata"
    echo "  --help              Display this help message"
    echo ""
    echo -e "${YELLOW}Examples:${NC}"
    echo "  $0 --key MATIN-2026 --type DEV --days 365"
    echo "  $0 --type TRIAL --days 30 --customer \"John Doe\""
    echo "  $0 --type ENTERPRISE --max-activations 10 --customer \"Big Corp\""
}

generate_license_key() {
    local prefix="$1"
    local date=$(date +%Y%m%d)
    local random=$(openssl rand -hex 3 | tr '[:lower:]' '[:upper:]')

    # Generates a structured license key using the format:
    # PREFIX-YYYYMMDD-RANDOMHEX
    echo "${prefix}-${date}-${random}"
}

create_license() {
    local key="$1"
    local type="$2"
    local days="$3"
    local active="$4"
    local max_act="$5"
    local customer="$6"
    
    # Calculate the license expiration timestamp in UTC
    local expiry_date=$(date -d "+${days} days" -u +"%Y-%m-%d %H:%M:%S+00")
    
    # Construct JSON metadata payload
    local metadata='{"created_by": "cli", "created_at": "'$(date -u +"%Y-%m-%dT%H:%M:%SZ")'"'
    if [ ! -z "$customer" ]; then
        metadata+=', "customer": "'$customer'"'
    fi
    metadata+='}'
    
    # SQL statement used to create the license record
    local sql="INSERT INTO licenses (license_key, is_active, expiry_date, license_type, max_activations, metadata) VALUES ('${key}', ${active}, '${expiry_date}', '${type}', ${max_act}, '${metadata}'::jsonb) RETURNING license_key, expiry_date, license_type;"
    
    echo -e "${BLUE}Creating license...${NC}"
    echo -e "${YELLOW}License Key:${NC} ${key}"
    echo -e "${YELLOW}Type:${NC} ${type}"
    echo -e "${YELLOW}Expiry:${NC} ${expiry_date}"
    echo -e "${YELLOW}Max Activations:${NC} ${max_act}"
    if [ ! -z "$customer" ]; then
        echo -e "${YELLOW}Customer:${NC} ${customer}"
    fi
    echo ""
    
    # Execute the SQL statement using Supabase CLI if available
    if command -v npx &> /dev/null && [ -f "supabase/config.toml" ]; then
        echo "$sql" | npx supabase db execute
        if [ $? -eq 0 ]; then
            echo -e "${GREEN}✓ License created successfully!${NC}"
            echo ""
            echo -e "${YELLOW}You can now use this license key:${NC}"
            echo -e "${GREEN}${key}${NC}"
            echo ""
            echo -e "${BLUE}Test it with:${NC}"
            echo "  curl -X POST http://localhost:10101/validate-license \\"
            echo "    -H 'Content-Type: application/json' \\"
            echo "    -d '{\"license_key\": \"${key}\", \"hardware_id\": \"test-hw-id\"}'"
        else
            echo -e "${RED}✗ Failed to create license${NC}"
            return 1
        fi
    else
        # Fallback path when Supabase CLI is not available
        echo -e "${YELLOW}ℹ Supabase CLI not found. Here's the SQL to run manually:${NC}"
        echo ""
        echo "$sql"
        echo ""
        echo -e "${BLUE}Run this in Supabase SQL Editor:${NC}"
        echo "  https://supabase.com/dashboard/project/${SUPABASE_PROJECT_REF}/editor"
    fi
}

# Variable used to store optional customer metadata
CUSTOMER_NAME=""

# Parse CLI arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --key)
            LICENSE_KEY="$2"
            shift 2
            ;;
        --type)
            LICENSE_TYPE="$2"
            shift 2
            ;;
        --days)
            DAYS="$2"
            shift 2
            ;;
        --inactive)
            IS_ACTIVE=false
            shift
            ;;
        --max-activations)
            MAX_ACTIVATIONS="$2"
            shift 2
            ;;
        --customer)
            CUSTOMER_NAME="$2"
            shift 2
            ;;
        --help)
            print_banner
            print_usage
            exit 0
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            print_usage
            exit 1
            ;;
    esac
done

# =====================================================
# Main Execution Flow
# =====================================================

print_banner

# Generate a license key automatically if not provided
if [ -z "$LICENSE_KEY" ]; then
    LICENSE_KEY=$(generate_license_key "$LICENSE_TYPE")
    echo -e "${BLUE}Generated license key: ${GREEN}${LICENSE_KEY}${NC}"
    echo ""
fi

# Validate license type against supported values
case $LICENSE_TYPE in
    DEV|TRIAL|PRODUCTION|ENTERPRISE)
        ;;
    *)
        echo -e "${RED}Invalid license type: $LICENSE_TYPE${NC}"
        echo "Valid types: DEV, TRIAL, PRODUCTION, ENTERPRISE"
        exit 1
        ;;
esac

# Create the license record
create_license "$LICENSE_KEY" "$LICENSE_TYPE" "$DAYS" "$IS_ACTIVE" "$MAX_ACTIVATIONS" "$CUSTOMER_NAME"

echo ""
echo -e "${GREEN}═══════════════════════════════════════════════════${NC}"
echo -e "${BLUE}📊 Quick Stats:${NC}"
echo ""

# Display license statistics if Supabase CLI is available
if command -v npx &> /dev/null && [ -f "supabase/config.toml" ]; then
    echo "SELECT license_type, COUNT(*) as count FROM licenses GROUP BY license_type;" | npx supabase db execute 2>/dev/null || true
fi

echo -e "${GREEN}═══════════════════════════════════════════════════${NC}"
