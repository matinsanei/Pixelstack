#!/usr/bin/env bash
# Sync all submodules. Run from the monorepo root.
#
#   ./scripts/sync-submodules.sh           # checkout what monorepo pins (server + daily pull)
#   ./scripts/sync-submodules.sh latest    # pull newest service code, commit + push pins (local dev only)
set -euo pipefail

MODE="${1:-checkout}"

git pull origin main
git submodule update --init --recursive

if [[ "$MODE" == "latest" ]]; then
  git submodule update --remote --merge
  if [[ -n "$(git status --porcelain)" ]]; then
    git add platform cms-middleware hub saleor-rust
    git commit -m "chore: bump submodules to latest"
    git push origin main
    # keep the deploy mirror in sync (server pulls from here)
    git push pixelstack-platform main || echo "note: pixelstack-platform remote not configured, skipped"
  else
    echo "all submodules already at latest"
  fi
fi

echo "done ($MODE)"
