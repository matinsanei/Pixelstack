#!/bin/bash

# =============================================
# PgBouncer Monitoring Script
# Usage: ./monitor-pgbouncer.sh
# =============================================

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

CONTAINER_NAME="pixelstack_pgbouncer"
DB_USER="${PGBOUNCER_ADMIN_USER:-postgres}"
DB_PORT="${PGBOUNCER_PORT:-5432}"

echo -e "${CYAN}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║         PgBouncer Real-Time Monitoring                     ║${NC}"
echo -e "${CYAN}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Check if container is running
if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
    echo -e "${RED}❌ Container ${CONTAINER_NAME} is not running!${NC}"
    exit 1
fi

echo -e "${GREEN}✅ PgBouncer container is running${NC}"
echo ""

# Function to execute PgBouncer command
pgb_cmd() {
    docker exec -i "${CONTAINER_NAME}" psql -h 127.0.0.1 -p "${DB_PORT}" -U "${DB_USER}" -d pgbouncer -t -A -c "$1" 2>/dev/null
}

# =============================================
# 1. Pool Statistics
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}📊 POOL STATISTICS${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

STATS=$(pgb_cmd "SHOW STATS;")
echo -e "${CYAN}Database Statistics:${NC}"
echo "$STATS" | awk -F'|' '{printf "  %-20s | Requests: %-10s | Received: %-15s | Sent: %-15s\n", $1, $2, $3, $4}' | head -5

echo ""

# =============================================
# 2. Pool Status
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}🔌 POOL STATUS (Active Connections)${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

POOLS=$(pgb_cmd "SHOW POOLS;")
echo -e "${CYAN}Connection Pools:${NC}"
echo "$POOLS" | awk -F'|' 'NR<=5 {printf "  DB: %-15s | Active: %-3s | Waiting: %-3s | Idle: %-3s | Used: %-3s | Tested: %-3s\n", $1, $9, $10, $11, $12, $13}'

echo ""

# =============================================
# 3. Client Connections
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}👥 CLIENT CONNECTIONS${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

CLIENTS=$(pgb_cmd "SHOW CLIENTS;" | wc -l)
echo -e "${CYAN}Total Active Clients: ${GREEN}${CLIENTS}${NC}"

# Show top 5 clients
echo -e "${CYAN}Recent Client Connections:${NC}"
pgb_cmd "SHOW CLIENTS;" | head -5 | awk -F'|' '{printf "  Client: %-15s | DB: %-15s | State: %-10s\n", $3, $2, $8}'

echo ""

# =============================================
# 4. Server Connections
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}🖥️  SERVER CONNECTIONS${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

SERVERS=$(pgb_cmd "SHOW SERVERS;" | wc -l)
echo -e "${CYAN}Total Server Connections: ${GREEN}${SERVERS}${NC}"

# Show server connection details
echo -e "${CYAN}Server Connection Status:${NC}"
pgb_cmd "SHOW SERVERS;" | head -5 | awk -F'|' '{printf "  Server: %-15s | DB: %-15s | State: %-10s\n", $4, $2, $6}'

echo ""

# =============================================
# 5. Configuration Summary
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}⚙️  CONFIGURATION${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

CONFIG=$(pgb_cmd "SHOW CONFIG;")

# Extract important config values
MAX_CLIENT=$(echo "$CONFIG" | grep "max_client_conn" | awk -F'|' '{print $2}')
POOL_SIZE=$(echo "$CONFIG" | grep "default_pool_size" | awk -F'|' '{print $2}')
POOL_MODE=$(echo "$CONFIG" | grep "pool_mode" | awk -F'|' '{print $2}')

echo -e "${CYAN}Key Settings:${NC}"
echo -e "  Max Client Connections:  ${GREEN}${MAX_CLIENT:-N/A}${NC}"
echo -e "  Default Pool Size:       ${GREEN}${POOL_SIZE:-N/A}${NC}"
echo -e "  Pool Mode:               ${GREEN}${POOL_MODE:-N/A}${NC}"

echo ""

# =============================================
# 6. Performance Metrics
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}⚡ PERFORMANCE METRICS${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

# Calculate connection utilization
if [ ! -z "$MAX_CLIENT" ] && [ ! -z "$CLIENTS" ]; then
    UTILIZATION=$(awk "BEGIN {printf \"%.2f\", ($CLIENTS/$MAX_CLIENT)*100}")
    echo -e "  Connection Utilization:  ${GREEN}${UTILIZATION}%${NC}"
fi

# Show database stats
echo -e "${CYAN}Database Performance:${NC}"
pgb_cmd "SHOW STATS;" | head -2 | awk -F'|' '{
    if (NR==2) {
        requests=$2
        received=$3
        sent=$4
        query_time=$5
        printf "  Total Requests:    %s\n", requests
        printf "  Data Received:     %s bytes\n", received
        printf "  Data Sent:         %s bytes\n", sent
        printf "  Query Time:        %s µs\n", query_time
    }
}'

echo ""

# =============================================
# 7. Health Check
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}🏥 HEALTH CHECK${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

# Check for warnings
WAITING_CLIENTS=$(echo "$POOLS" | awk -F'|' 'NR==2 {print $10}')
if [ ! -z "$WAITING_CLIENTS" ] && [ "$WAITING_CLIENTS" -gt 0 ]; then
    echo -e "${RED}⚠️  Warning: ${WAITING_CLIENTS} clients waiting for connection!${NC}"
else
    echo -e "${GREEN}✅ All clients connected successfully${NC}"
fi

# Check pool utilization
if [ ! -z "$UTILIZATION" ]; then
    if (( $(echo "$UTILIZATION > 80" | bc -l) )); then
        echo -e "${RED}⚠️  Warning: High connection utilization (${UTILIZATION}%)${NC}"
    elif (( $(echo "$UTILIZATION > 60" | bc -l) )); then
        echo -e "${YELLOW}⚠️  Moderate connection utilization (${UTILIZATION}%)${NC}"
    else
        echo -e "${GREEN}✅ Connection utilization healthy (${UTILIZATION}%)${NC}"
    fi
fi

echo ""
echo -e "${CYAN}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║  Use 'docker logs ${CONTAINER_NAME}' for detailed logs     ║${NC}"
echo -e "${CYAN}║  Run 'SHOW HELP;' in pgbouncer for all commands           ║${NC}"
echo -e "${CYAN}╚════════════════════════════════════════════════════════════╝${NC}"
