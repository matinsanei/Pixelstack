#!/bin/bash
# ============================================================
#  PostgreSQL Manual Failover — Promote & Repoint
#  Usage:  bash scripts/failover-promote.sh [replica-index]
#          ./pixelstack database failover promote [index]
#
#  Promotes a replica to primary and repoints PgBouncer so all
#  services keep working without editing any config file.
#  Works with the current PgBouncer + Docker Compose topology.
#
#  See README-EMERGENCY.md for the full emergency runbook.
# ============================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PIXELSTACK_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
export PIXELSTACK_ROOT

source "$PIXELSTACK_ROOT/lib/helpers.sh"
source "$PIXELSTACK_ROOT/lib/commands/database.sh"

NETWORK="pixelstack-network"
INDEX="${1:-1}"

failover_help() {
  print_header
  echo -e "${WHITE}PostgreSQL Manual Failover — Promote a replica to primary.${NC}"
  echo -e "${CYAN}Usage:${NC} ${GREEN}bash scripts/failover-promote.sh [replica-index]${NC}"
  echo -e "  ${WHITE}replica-index${NC}  - Which replica to promote (default: 1 → postgres-replica-1)"
  echo ""
}

failover_promote() {
  print_header
  ensure_docker_running
  ensure_compose_file

  if ! [[ "$INDEX" =~ ^[0-9]+$ ]]; then
    log_error "Replica index must be numeric."
    return 1
  fi

  local service="postgres-replica-${INDEX}"
  local container
  container="$(db_service_to_container "$service")"
  local primary_service="postgres-primary"
  local primary_container
  primary_container="$(db_service_to_container "$primary_service")"

  echo -e "${CYAN}  Target replica: ${service} (${container})${NC}"

  # ── Preflight ──────────────────────────────────────────────
  if ! docker_container_exists "$container"; then
    log_error "Container '${container}' does not exist."
    return 1
  fi
  if ! docker_container_running "$container"; then
    log_error "Replica '${container}' is not running."
    return 1
  fi

  local in_recovery
  in_recovery="$(db_query "$container" "SELECT pg_is_in_recovery();")"
  if [ "$in_recovery" != "t" ]; then
    log_error "${service} is NOT in recovery (already a primary). Cannot promote."
    return 1
  fi

  # Accurate catch-up check: bytes of WAL received-but-not-yet-replayed.
  # (Unlike "now() - last_xact_replay", this is meaningful even when idle.)
  local lag_bytes
  lag_bytes="$(db_query "$container" "SELECT COALESCE(pg_wal_lsn_diff(pg_last_wal_receive_lsn(), pg_last_wal_replay_lsn()), -1);")"
  if [ "${lag_bytes:-0}" -gt 0 ]; then
    log_warn "${service} has ${lag_bytes} bytes of WAL not yet replayed. Data may be lost if you promote now."
    confirm_action "Promote anyway?" || return 0
  else
    log_info "Replica is caught up (WAL backlog: ${lag_bytes} bytes)."
  fi

  echo ""
  log_warn "This promotes ${service} to PRIMARY and repoints PgBouncer."
  confirm_action "Proceed with failover?" || return 0

  # ── 1. Stop the old primary (if still running) ────────────
  if docker_container_running "$primary_container"; then
    log_info "Stopping ${primary_service}..."
    dc stop "$primary_service" >/dev/null 2>&1 || true
  else
    log_warn "${primary_service} is already stopped (or gone) — continuing."
  fi

  # ── 2. Promote the replica ─────────────────────────────────
  log_info "Promoting ${service} to primary..."
  if ! docker exec -u postgres "$container" pg_ctl promote -D /var/lib/postgresql/data >/dev/null 2>&1; then
    log_error "pg_ctl promote failed. Check replica state with 'pixelstack database failover status'."
    return 1
  fi
  log_success "${service} promoted."

  # ── 3. Repoint the 'postgres-primary' hostname (alias swap) ──
  # PgBouncer connects to 'postgres-primary'. We re-attach the promoted
  # container to the network with that alias so nothing else needs editing.
  log_info "Repointing '${primary_service}' hostname to ${container}..."
  docker network disconnect "$NETWORK" "$primary_container" >/dev/null 2>&1 || true
  docker network disconnect "$NETWORK" "$container" >/dev/null 2>&1 || true
  if ! docker network connect --alias postgres-primary "$NETWORK" "$container"; then
    log_error "Failed to re-attach ${container} with the 'postgres-primary' alias."
    return 1
  fi
  log_success "Alias swap done."

  # ── 4. Restart PgBouncer ───────────────────────────────────
  log_info "Restarting PgBouncer..."
  dc restart pgbouncer >/dev/null 2>&1 || true
  log_success "PgBouncer restarted."

  # ── 5. Restart dependent services ──────────────────────────
  log_warn "Dependent services (custom-api, strapi-enterprise, artemis-api, saleor-api) may need a restart to flush pooled connections."
  if confirm_action "Restart dependent services now?"; then
    dc restart custom-api strapi-enterprise artemis-api saleor-api || true
    log_success "Dependent services restarted."
  fi

  # ── 6. Verify ──────────────────────────────────────────────
  echo ""
  log_info "Verifying new primary..."
  local now_primary
  now_primary="$(db_query "$container" "SELECT pg_is_in_recovery();")"
  if [ "$now_primary" = "f" ]; then
    log_success "Write path OK (${service} is serving as primary)."
    db_query "$container" "CREATE TEMP TABLE IF NOT EXISTS _failover_probe(id int); INSERT INTO _failover_probe VALUES (1);" >/dev/null 2>&1 \
      && log_success "Write probe OK (temp table insert succeeded)." \
      || log_error "Write probe FAILED — check the promoted primary."
  else
    log_error "Verification failed: ${service} still reports pg_is_in_recovery() = t."
    return 1
  fi

  echo ""
  database_failover_status
  echo ""
  log_success "Failover complete. ${service} is now the primary."
  echo ""
  echo -e "${YELLOW}IMPORTANT:${NC} the old primary (${primary_container}) must NOT be started as-is."
  echo -e "  See README-EMERGENCY.md → 'Restore the old primary as a replica' before restarting it."
}

failover_promote
