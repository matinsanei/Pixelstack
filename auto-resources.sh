#!/usr/bin/env bash
# ===================================================================
# auto-resources.sh — generate .env.resources from host capacity
# ===================================================================
#
# This script:
#   1. Reads host CPU and RAM.
#   2. Allocates resources per service by weight.
#   3. Writes .env.resources for Docker Compose interpolation.
#
# Usage:
#   ./auto-resources.sh             # default — 85% RAM assigned to containers
#   ./auto-resources.sh --ratio 70  # assign 70% RAM to containers
#   ./auto-resources.sh --dry-run   # print only, do not write the file
#
# ===================================================================

set -euo pipefail

# ── رنگ‌ها ────────────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
BLUE='\033[0;34m'; CYAN='\033[0;36m'; WHITE='\033[1;37m'; NC='\033[0m'
BOLD='\033[1m'

# ── پارامترها ─────────────────────────────────────────────────────
RATIO=85        # درصد رمی که به کانتینرها اختصاص داده می‌شه
DRY_RUN=false
OUTPUT_FILE="$(dirname "$0")/.env.resources"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --ratio)   RATIO="$2";    shift 2 ;;
    --dry-run) DRY_RUN=true;  shift   ;;
    --output)  OUTPUT_FILE="$2"; shift 2 ;;
    *) echo -e "${RED}Unknown parameter: $1${NC}"; exit 1 ;;
  esac
done

# ── خواندن منابع host ──────────────────────────────────────────────
TOTAL_RAM_MB=$(free -m | awk '/^Mem:/{print $2}')
TOTAL_CPUS=$(nproc)

# رم قابل اختصاص (برگه ratio)
USABLE_RAM_MB=$(( TOTAL_RAM_MB * RATIO / 100 ))
# CPU قابل اختصاص (80% برای جلوگیری از starve شدن host)
USABLE_CPUS=$(echo "scale=1; $TOTAL_CPUS * 0.95" | bc)

echo ""
echo -e "${BOLD}${CYAN}╔══════════════════════════════════════════════════════╗${NC}"
echo -e "${BOLD}${CYAN}║       🚀 PixelStack Auto Resource Allocator          ║${NC}"
echo -e "${BOLD}${CYAN}╚══════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "  ${WHITE}Host RAM:${NC}   ${TOTAL_RAM_MB} MB"
echo -e "  ${WHITE}Host CPUs:${NC}  ${TOTAL_CPUS} cores"
echo -e "  ${WHITE}Ratio:${NC}      ${RATIO}%"
echo -e "  ${WHITE}Usable RAM:${NC} ${USABLE_RAM_MB} MB"
echo -e "  ${WHITE}Usable CPU:${NC} ${USABLE_CPUS} cores"
echo ""

# ── تابع تبدیل MB به M/G ──────────────────────────────────────────
mb_to_human() {
  local mb=$1
  if (( mb >= 1024 )); then
    # اگر عدد کامله G بزن، وگرنه با اعشار
    local g=$(( mb / 1024 ))
    local r=$(( mb % 1024 ))
    if (( r == 0 )); then
      echo "${g}G"
    else
      # گرد به نزدیک‌ترین 256M
      local rounded=$(( (mb + 127) / 256 * 256 ))
      if (( rounded >= 1024 )); then
        echo "$(( rounded / 1024 ))G"
      else
        echo "${rounded}M"
      fi
    fi
  else
    # گرد به نزدیک‌ترین 32M
    local rounded=$(( (mb + 15) / 32 * 32 ))
    echo "${rounded}M"
  fi
}

# ── تابع محاسبه CPU با اعشار ─────────────────────────────────────
calc_cpu() {
  echo "scale=1; $1" | bc
}

# ── تعریف سهم هر سرویس از کل RAM (درصد از USABLE_RAM_MB) ─────────
# مجموع همه weight ها = 100
# وزن‌ها بر اساس نقش سرویس:
#   - Varnish: cache بزرگ — بیشترین رم
#   - PostgreSQL Primary: DB اصلی
#   - Nginx Static: سرو فایل استاتیک
#   - HAProxy: load balancer
#   - و ...

# [سرویس] → [weight رم] [weight cpu] [حداقل رم MB] [حداکثر رم MB]
declare -A W_MEM W_CPU MIN_MEM MAX_MEM

# لایه دروازه
W_MEM[traefik]=1;        W_CPU[traefik]=0.08;      MIN_MEM[traefik]=128;   MAX_MEM[traefik]=512
W_MEM[authelia]=1;       W_CPU[authelia]=0.04;     MIN_MEM[authelia]=64;   MAX_MEM[authelia]=512
W_MEM[haproxy]=7;        W_CPU[haproxy]=0.30;      MIN_MEM[haproxy]=512;   MAX_MEM[haproxy]=4096
W_MEM[varnish]=20;       W_CPU[varnish]=0.55;      MIN_MEM[varnish]=2048;  MAX_MEM[varnish]=16384
W_MEM[nginx]=6;          W_CPU[nginx]=0.30;        MIN_MEM[nginx]=512;     MAX_MEM[nginx]=6144

# PostgreSQL
W_MEM[pg_primary]=8;     W_CPU[pg_primary]=0.12;   MIN_MEM[pg_primary]=512;  MAX_MEM[pg_primary]=6144
W_MEM[pg_replica]=5;     W_CPU[pg_replica]=0.10;   MIN_MEM[pg_replica]=256;  MAX_MEM[pg_replica]=4096
W_MEM[pgbouncer]=1;      W_CPU[pgbouncer]=0.04;    MIN_MEM[pgbouncer]=64;   MAX_MEM[pgbouncer]=256

# Redis
W_MEM[redis_master]=3;   W_CPU[redis_master]=0.06; MIN_MEM[redis_master]=256; MAX_MEM[redis_master]=2048
W_MEM[redis_replica]=2;  W_CPU[redis_replica]=0.04; MIN_MEM[redis_replica]=128; MAX_MEM[redis_replica]=1024
W_MEM[redis_sentinel]=0; W_CPU[redis_sentinel]=0.015; MIN_MEM[redis_sentinel]=32; MAX_MEM[redis_sentinel]=128

# ClickHouse
W_MEM[clickhouse]=4;     W_CPU[clickhouse]=0.08;   MIN_MEM[clickhouse]=256; MAX_MEM[clickhouse]=4096

# MinIO
W_MEM[minio_node]=1;     W_CPU[minio_node]=0.07;   MIN_MEM[minio_node]=128; MAX_MEM[minio_node]=1024
W_MEM[minio_lb]=0;       W_CPU[minio_lb]=0.03;     MIN_MEM[minio_lb]=64;    MAX_MEM[minio_lb]=256

# Application
W_MEM[custom_api]=3;     W_CPU[custom_api]=0.15;   MIN_MEM[custom_api]=256; MAX_MEM[custom_api]=2048
W_MEM[social_rust]=1;    W_CPU[social_rust]=0.04;  MIN_MEM[social_rust]=128; MAX_MEM[social_rust]=512
W_MEM[web_frontend]=7;   W_CPU[web_frontend]=0.28; MIN_MEM[web_frontend]=1024; MAX_MEM[web_frontend]=6144
W_MEM[admin_frontend]=2; W_CPU[admin_frontend]=0.07; MIN_MEM[admin_frontend]=128; MAX_MEM[admin_frontend]=1024
W_MEM[strapi]=4;         W_CPU[strapi]=0.15;       MIN_MEM[strapi]=512;    MAX_MEM[strapi]=3072
W_MEM[artemis_api]=2;    W_CPU[artemis_api]=0.07;  MIN_MEM[artemis_api]=128; MAX_MEM[artemis_api]=1024
W_MEM[artemis_fe]=1;     W_CPU[artemis_fe]=0.04;   MIN_MEM[artemis_fe]=64;  MAX_MEM[artemis_fe]=512
W_MEM[ops_center]=1;     W_CPU[ops_center]=0.04;   MIN_MEM[ops_center]=64;  MAX_MEM[ops_center]=512
W_MEM[verdaccio]=1;      W_CPU[verdaccio]=0.04;    MIN_MEM[verdaccio]=64;   MAX_MEM[verdaccio]=512

# Saleor
W_MEM[saleor_api]=6;     W_CPU[saleor_api]=0.15;   MIN_MEM[saleor_api]=512; MAX_MEM[saleor_api]=4096
W_MEM[saleor_worker]=3;  W_CPU[saleor_worker]=0.10; MIN_MEM[saleor_worker]=256; MAX_MEM[saleor_worker]=2048
W_MEM[saleor_dash]=1;    W_CPU[saleor_dash]=0.04;  MIN_MEM[saleor_dash]=64; MAX_MEM[saleor_dash]=512
W_MEM[saleor_db]=3;      W_CPU[saleor_db]=0.07;    MIN_MEM[saleor_db]=256;  MAX_MEM[saleor_db]=2048
W_MEM[saleor_redis]=1;   W_CPU[saleor_redis]=0.04; MIN_MEM[saleor_redis]=64; MAX_MEM[saleor_redis]=1024

# Observability
W_MEM[jaeger]=2;         W_CPU[jaeger]=0.07;       MIN_MEM[jaeger]=128;    MAX_MEM[jaeger]=2048
W_MEM[prometheus]=3;     W_CPU[prometheus]=0.07;   MIN_MEM[prometheus]=256; MAX_MEM[prometheus]=4096
W_MEM[grafana]=1;        W_CPU[grafana]=0.04;      MIN_MEM[grafana]=128;   MAX_MEM[grafana]=1024
W_MEM[mailpit]=0;        W_CPU[mailpit]=0.015;     MIN_MEM[mailpit]=32;    MAX_MEM[mailpit]=256
W_MEM[pg_exp]=0;         W_CPU[pg_exp]=0.015;      MIN_MEM[pg_exp]=32;     MAX_MEM[pg_exp]=128
W_MEM[redis_exp]=0;      W_CPU[redis_exp]=0.01;    MIN_MEM[redis_exp]=32;  MAX_MEM[redis_exp]=256
W_MEM[node_exp]=0;       W_CPU[node_exp]=0.02;     MIN_MEM[node_exp]=32;   MAX_MEM[node_exp]=512
W_MEM[cadvisor]=1;       W_CPU[cadvisor]=0.04;     MIN_MEM[cadvisor]=128;  MAX_MEM[cadvisor]=1024
W_MEM[blackbox]=0;       W_CPU[blackbox]=0.01;     MIN_MEM[blackbox]=32;   MAX_MEM[blackbox]=256
W_MEM[alertmanager]=0;   W_CPU[alertmanager]=0.02; MIN_MEM[alertmanager]=64; MAX_MEM[alertmanager]=512
W_MEM[pgadmin]=1;        W_CPU[pgadmin]=0.04;      MIN_MEM[pgadmin]=64;    MAX_MEM[pgadmin]=512
W_MEM[redis_cmdr]=0;     W_CPU[redis_cmdr]=0.015;  MIN_MEM[redis_cmdr]=32; MAX_MEM[redis_cmdr]=256
W_MEM[pg_backup]=1;      W_CPU[pg_backup]=0.04;    MIN_MEM[pg_backup]=64;  MAX_MEM[pg_backup]=512

# ── محاسبه رم هر سرویس ──────────────────────────────────────────────
# مجموع weight ها
TOTAL_W=0
for k in "${!W_MEM[@]}"; do
  TOTAL_W=$(( TOTAL_W + W_MEM[$k] ))
done

declare -A CALC_MEM CALC_CPU

for k in "${!W_MEM[@]}"; do
  w=${W_MEM[$k]}
  if (( w == 0 )); then
    # سرویس‌های خیلی سبک → حداقل رم
    CALC_MEM[$k]=${MIN_MEM[$k]}
  else
    raw=$(( USABLE_RAM_MB * w / TOTAL_W ))
    # اعمال min/max
    if (( raw < MIN_MEM[$k] )); then raw=${MIN_MEM[$k]}; fi
    if (( raw > MAX_MEM[$k] )); then raw=${MAX_MEM[$k]}; fi
    CALC_MEM[$k]=$raw
  fi

  # CPU: ratio از USABLE_CPUS
  CALC_CPU[$k]=$(echo "scale=2; $USABLE_CPUS * ${W_CPU[$k]}" | bc)
  # حداقل 0.1 core
  is_below=$(echo "${CALC_CPU[$k]} < 0.1" | bc)
  if [[ "$is_below" == "1" ]]; then CALC_CPU[$k]="0.1"; fi
done

# ── تابع format CPU ──────────────────────────────────────────────
fmt_cpu() { printf "%.1f" "$1"; }

# ── نمایش جدول خلاصه ────────────────────────────────────────────
echo -e "${BOLD}${WHITE}┌──────────────────────────┬──────────┬────────────┐${NC}"
echo -e "${BOLD}${WHITE}│ Service                  │ Memory   │ CPU        │${NC}"
echo -e "${BOLD}${WHITE}├──────────────────────────┼──────────┼────────────┤${NC}"

print_row() {
  local name=$1 key=$2
  printf "${CYAN}│${NC} %-24s ${CYAN}│${NC} %-8s ${CYAN}│${NC} %-10s ${CYAN}│${NC}\n" \
    "$name" "$(mb_to_human ${CALC_MEM[$key]})" "$(fmt_cpu ${CALC_CPU[$key]})"
}

print_row "traefik"         traefik
print_row "authelia"        authelia
print_row "haproxy"         haproxy
print_row "varnish"         varnish
print_row "nginx-static"    nginx
print_row "postgres-primary" pg_primary
print_row "postgres-replica" pg_replica
print_row "pgbouncer"       pgbouncer
print_row "redis-master"    redis_master
print_row "redis-replica"   redis_replica
print_row "redis-sentinel"  redis_sentinel
print_row "clickhouse"      clickhouse
print_row "minio-node"      minio_node
print_row "custom-api"      custom_api
print_row "web-frontend"    web_frontend
print_row "strapi"          strapi
print_row "saleor-api"      saleor_api
print_row "saleor-worker"   saleor_worker
print_row "jaeger"          jaeger
print_row "prometheus"      prometheus

echo -e "${BOLD}${WHITE}└──────────────────────────┴──────────┴────────────┘${NC}"
echo ""

if [[ "$DRY_RUN" == "true" ]]; then
  echo -e "${YELLOW}⚠️  dry-run mode — no file was written${NC}"
  exit 0
fi

# ── Write .env.resources ─────────────────────────────────────────
cat > "$OUTPUT_FILE" << EOF
# ===================================================================
# .env.resources — generated by auto-resources.sh
# Generated: $(date '+%Y-%m-%d %H:%M:%S')
# ===================================================================
#
# Host RAM  : ${TOTAL_RAM_MB} MB
# Host CPUs : ${TOTAL_CPUS} cores
# Ratio     : ${RATIO}%
# Usable RAM: ${USABLE_RAM_MB} MB
# Usable CPU: ${USABLE_CPUS} cores
#
# Regenerate with:
#   ./auto-resources.sh
#   ./auto-resources.sh --ratio 70
# ===================================================================

HOST_TOTAL_RAM_MB=${TOTAL_RAM_MB}
HOST_TOTAL_CPUS=${TOTAL_CPUS}

# ── Gateway Layer ─────────────────────────────────────────────────
TRAEFIK_MEM_LIMIT=$(mb_to_human ${CALC_MEM[traefik]})
TRAEFIK_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[traefik] / 4 )))
TRAEFIK_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[traefik]})
TRAEFIK_CPU_RESERVE=$(fmt_cpu $(echo "scale=2; ${CALC_CPU[traefik]} / 4" | bc))

AUTHELIA_MEM_LIMIT=$(mb_to_human ${CALC_MEM[authelia]})
AUTHELIA_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[authelia] / 4 )))
AUTHELIA_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[authelia]})
AUTHELIA_CPU_RESERVE=0.1

HAPROXY_MEM_LIMIT=$(mb_to_human ${CALC_MEM[haproxy]})
HAPROXY_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[haproxy] / 2 )))
HAPROXY_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[haproxy]})
HAPROXY_CPU_RESERVE=$(fmt_cpu $(echo "scale=2; ${CALC_CPU[haproxy]} / 2" | bc))

VARNISH_MEM_LIMIT=$(mb_to_human ${CALC_MEM[varnish]})
VARNISH_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[varnish] * 8 / 10 )))
VARNISH_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[varnish]})
VARNISH_CPU_RESERVE=$(fmt_cpu $(echo "scale=2; ${CALC_CPU[varnish]} / 2" | bc))

NGINX_MEM_LIMIT=$(mb_to_human ${CALC_MEM[nginx]})
NGINX_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[nginx] / 2 )))
NGINX_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[nginx]})
NGINX_CPU_RESERVE=$(fmt_cpu $(echo "scale=2; ${CALC_CPU[nginx]} / 2" | bc))

# ── PostgreSQL Cluster ────────────────────────────────────────────
POSTGRES_PRIMARY_MEM_LIMIT=$(mb_to_human ${CALC_MEM[pg_primary]})
POSTGRES_PRIMARY_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[pg_primary] / 3 )))
POSTGRES_PRIMARY_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[pg_primary]})
POSTGRES_PRIMARY_CPU_RESERVE=$(fmt_cpu $(echo "scale=2; ${CALC_CPU[pg_primary]} / 2" | bc))

POSTGRES_REPLICA_MEM_LIMIT=$(mb_to_human ${CALC_MEM[pg_replica]})
POSTGRES_REPLICA_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[pg_replica] / 4 )))
POSTGRES_REPLICA_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[pg_replica]})
POSTGRES_REPLICA_CPU_RESERVE=$(fmt_cpu $(echo "scale=2; ${CALC_CPU[pg_replica]} / 3" | bc))

PGBOUNCER_MEM_LIMIT=$(mb_to_human ${CALC_MEM[pgbouncer]})
PGBOUNCER_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[pgbouncer] / 4 )))
PGBOUNCER_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[pgbouncer]})
PGBOUNCER_CPU_RESERVE=0.1

# ── Redis Cluster ─────────────────────────────────────────────────
REDIS_MASTER_MEM_LIMIT=$(mb_to_human ${CALC_MEM[redis_master]})
REDIS_MASTER_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[redis_master]})

REDIS_REPLICA_MEM_LIMIT=$(mb_to_human ${CALC_MEM[redis_replica]})
REDIS_REPLICA_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[redis_replica] / 4 )))
REDIS_REPLICA_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[redis_replica]})
REDIS_REPLICA_CPU_RESERVE=0.1

REDIS_SENTINEL_MEM_LIMIT=$(mb_to_human ${CALC_MEM[redis_sentinel]})
REDIS_SENTINEL_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[redis_sentinel] / 4 )))
REDIS_SENTINEL_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[redis_sentinel]})
REDIS_SENTINEL_CPU_RESERVE=0.1

# ── ClickHouse ────────────────────────────────────────────────────
CLICKHOUSE_MEM_LIMIT=$(mb_to_human ${CALC_MEM[clickhouse]})
CLICKHOUSE_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[clickhouse] / 4 )))
CLICKHOUSE_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[clickhouse]})
CLICKHOUSE_CPU_RESERVE=$(fmt_cpu $(echo "scale=2; ${CALC_CPU[clickhouse]} / 2" | bc))

# ── MinIO ─────────────────────────────────────────────────────────
MINIO_NODE_MEM_LIMIT=$(mb_to_human ${CALC_MEM[minio_node]})
MINIO_NODE_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[minio_node] / 4 )))
MINIO_NODE_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[minio_node]})
MINIO_NODE_CPU_RESERVE=0.1

MINIO_LB_MEM_LIMIT=$(mb_to_human ${CALC_MEM[minio_lb]})
MINIO_LB_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[minio_lb] / 4 )))
MINIO_LB_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[minio_lb]})
MINIO_LB_CPU_RESERVE=0.1

# ── Application Layer ─────────────────────────────────────────────
CUSTOM_API_MEM_LIMIT=$(mb_to_human ${CALC_MEM[custom_api]})
CUSTOM_API_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[custom_api] / 4 )))
CUSTOM_API_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[custom_api]})
CUSTOM_API_CPU_RESERVE=$(fmt_cpu $(echo "scale=2; ${CALC_CPU[custom_api]} / 4" | bc))

SOCIAL_RUST_MEM_LIMIT=$(mb_to_human ${CALC_MEM[social_rust]})
SOCIAL_RUST_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[social_rust] / 4 )))
SOCIAL_RUST_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[social_rust]})
SOCIAL_RUST_CPU_RESERVE=$(fmt_cpu $(echo "scale=2; ${CALC_CPU[social_rust] / 4" | bc))

WEB_FRONTEND_MEM_LIMIT=$(mb_to_human ${CALC_MEM[web_frontend]})
WEB_FRONTEND_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[web_frontend] / 2 )))
WEB_FRONTEND_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[web_frontend]})
WEB_FRONTEND_CPU_RESERVE=$(fmt_cpu $(echo "scale=2; ${CALC_CPU[web_frontend]} / 2" | bc))

ADMIN_FRONTEND_MEM_LIMIT=$(mb_to_human ${CALC_MEM[admin_frontend]})
ADMIN_FRONTEND_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[admin_frontend] / 4 )))
ADMIN_FRONTEND_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[admin_frontend]})
ADMIN_FRONTEND_CPU_RESERVE=0.1

STRAPI_MEM_LIMIT=$(mb_to_human ${CALC_MEM[strapi]})
STRAPI_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[strapi] / 4 )))
STRAPI_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[strapi]})
STRAPI_CPU_RESERVE=$(fmt_cpu $(echo "scale=2; ${CALC_CPU[strapi]} / 4" | bc))

ARTEMIS_API_MEM_LIMIT=$(mb_to_human ${CALC_MEM[artemis_api]})
ARTEMIS_API_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[artemis_api] / 4 )))
ARTEMIS_API_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[artemis_api]})
ARTEMIS_API_CPU_RESERVE=0.1

ARTEMIS_FRONTEND_MEM_LIMIT=$(mb_to_human ${CALC_MEM[artemis_fe]})
ARTEMIS_FRONTEND_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[artemis_fe] / 4 )))
ARTEMIS_FRONTEND_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[artemis_fe]})
ARTEMIS_FRONTEND_CPU_RESERVE=0.1

OPS_CENTER_MEM_LIMIT=$(mb_to_human ${CALC_MEM[ops_center]})
OPS_CENTER_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[ops_center] / 4 )))
OPS_CENTER_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[ops_center]})
OPS_CENTER_CPU_RESERVE=0.1

VERDACCIO_MEM_LIMIT=$(mb_to_human ${CALC_MEM[verdaccio]})
VERDACCIO_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[verdaccio] / 4 )))
VERDACCIO_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[verdaccio]})
VERDACCIO_CPU_RESERVE=0.1

# ── Saleor ────────────────────────────────────────────────────────
SALEOR_API_MEM_LIMIT=$(mb_to_human ${CALC_MEM[saleor_api]})
SALEOR_API_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[saleor_api] / 4 )))
SALEOR_API_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[saleor_api]})
SALEOR_API_CPU_RESERVE=$(fmt_cpu $(echo "scale=2; ${CALC_CPU[saleor_api]} / 4" | bc))

SALEOR_WORKER_MEM_LIMIT=$(mb_to_human ${CALC_MEM[saleor_worker]})
SALEOR_WORKER_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[saleor_worker] / 4 )))
SALEOR_WORKER_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[saleor_worker]})
SALEOR_WORKER_CPU_RESERVE=0.1

SALEOR_DASHBOARD_MEM_LIMIT=$(mb_to_human ${CALC_MEM[saleor_dash]})
SALEOR_DASHBOARD_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[saleor_dash] / 4 )))
SALEOR_DASHBOARD_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[saleor_dash]})
SALEOR_DASHBOARD_CPU_RESERVE=0.1

SALEOR_DB_MEM_LIMIT=$(mb_to_human ${CALC_MEM[saleor_db]})
SALEOR_DB_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[saleor_db] / 4 )))
SALEOR_DB_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[saleor_db]})
SALEOR_DB_CPU_RESERVE=0.1

SALEOR_REDIS_MEM_LIMIT=$(mb_to_human ${CALC_MEM[saleor_redis]})
SALEOR_REDIS_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[saleor_redis] / 4 )))
SALEOR_REDIS_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[saleor_redis]})
SALEOR_REDIS_CPU_RESERVE=0.1

# ── Observability ─────────────────────────────────────────────────
JAEGER_MEM_LIMIT=$(mb_to_human ${CALC_MEM[jaeger]})
JAEGER_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[jaeger] / 8 )))
JAEGER_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[jaeger]})
JAEGER_CPU_RESERVE=0.1

MAILPIT_MEM_LIMIT=$(mb_to_human ${CALC_MEM[mailpit]})
MAILPIT_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[mailpit] / 4 )))
MAILPIT_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[mailpit]})
MAILPIT_CPU_RESERVE=0.1

PROMETHEUS_MEM_LIMIT=$(mb_to_human ${CALC_MEM[prometheus]})
PROMETHEUS_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[prometheus]})

GRAFANA_MEM_LIMIT=$(mb_to_human ${CALC_MEM[grafana]})
GRAFANA_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[grafana]})

POSTGRES_EXPORTER_MEM_LIMIT=$(mb_to_human ${CALC_MEM[pg_exp]})
POSTGRES_EXPORTER_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[pg_exp] / 2 )))
POSTGRES_EXPORTER_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[pg_exp]})
POSTGRES_EXPORTER_CPU_RESERVE=0.1

REDIS_EXPORTER_MEM_LIMIT=$(mb_to_human ${CALC_MEM[redis_exp]})
REDIS_EXPORTER_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[redis_exp]})

NODE_EXPORTER_MEM_LIMIT=$(mb_to_human ${CALC_MEM[node_exp]})
NODE_EXPORTER_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[node_exp]})

CADVISOR_MEM_LIMIT=$(mb_to_human ${CALC_MEM[cadvisor]})
CADVISOR_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[cadvisor]})

BLACKBOX_MEM_LIMIT=$(mb_to_human ${CALC_MEM[blackbox]})
BLACKBOX_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[blackbox]})

ALERTMANAGER_MEM_LIMIT=$(mb_to_human ${CALC_MEM[alertmanager]})
ALERTMANAGER_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[alertmanager]})

PGADMIN_MEM_LIMIT=$(mb_to_human ${CALC_MEM[pgadmin]})
PGADMIN_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[pgadmin] / 4 )))
PGADMIN_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[pgadmin]})
PGADMIN_CPU_RESERVE=0.1

REDIS_COMMANDER_MEM_LIMIT=$(mb_to_human ${CALC_MEM[redis_cmdr]})
REDIS_COMMANDER_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[redis_cmdr] / 4 )))
REDIS_COMMANDER_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[redis_cmdr]})
REDIS_COMMANDER_CPU_RESERVE=0.1

POSTGRES_BACKUP_MEM_LIMIT=$(mb_to_human ${CALC_MEM[pg_backup]})
POSTGRES_BACKUP_MEM_RESERVE=$(mb_to_human $(( CALC_MEM[pg_backup] / 4 )))
POSTGRES_BACKUP_CPU_LIMIT=$(fmt_cpu ${CALC_CPU[pg_backup]})
POSTGRES_BACKUP_CPU_RESERVE=0.1
EOF

echo -e "${GREEN}✅ .env.resources written: ${OUTPUT_FILE}${NC}"
echo ""

# ── Summary ───────────────────────────────────────────────────────
TOTAL_ALLOC=0
for k in "${!CALC_MEM[@]}"; do
  TOTAL_ALLOC=$(( TOTAL_ALLOC + CALC_MEM[$k] ))
done
echo -e "  ${WHITE}Total allocated RAM:${NC} $(mb_to_human $TOTAL_ALLOC) / ${TOTAL_RAM_MB}MB"
echo -e "  ${WHITE}Host RAM usage ratio:${NC} $(( TOTAL_ALLOC * 100 / TOTAL_RAM_MB ))%"
echo ""
echo -e "${CYAN}  Apply changes with:${NC}"
echo -e "  ${YELLOW}./pixelstack up${NC}"
echo ""
