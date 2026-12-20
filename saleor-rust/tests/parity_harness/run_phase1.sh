#!/usr/bin/env bash
# Local-only Saleor <-> saleor-rust GraphQL parity harness (Phase 1).
#
# Runs upstream Saleor pytest modules against a running saleor-rust server.
# Usage:
#   ./run_phase1.sh saleor/graphql/product/tests/mutations/test_product_create.py
#   ./run_phase1.sh saleor/graphql/product/tests/mutations/
set -euo pipefail

HARNESS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
UPSTREAM_DIR="${SALEOR_UPSTREAM_DIR:-/tmp/scratchpad/saleor-upstream}"

: "${RUST_PARITY_URL:=http://127.0.0.1:8010/graphql/}"
: "${RUST_PARITY_DB:=saleor_parity}"
: "${PARITY_DB_URL:=postgres://pixelstack:changeme_postgres_password@127.0.0.1:5432/saleor_parity}"

export RUST_PARITY_URL RUST_PARITY_DB
export DATABASE_URL="$PARITY_DB_URL"
# In-process cache only: nothing may keep stale rows between fixture writes.
export CACHE_URL="locmem://"
export PYTHONPATH="$HARNESS_DIR/..:${PYTHONPATH:-}"

TARGETS=("$@")
if [ ${#TARGETS[@]} -eq 0 ]; then
  TARGETS=("saleor/graphql/product/tests/mutations/")
fi

cd "$UPSTREAM_DIR"
exec uv run --no-sync pytest \
  -n0 -p no:randomly \
  -p parity_harness.plugin \
  --reuse-db -q \
  "${TARGETS[@]}"
