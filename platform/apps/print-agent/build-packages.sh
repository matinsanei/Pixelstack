#!/usr/bin/env bash
# Regenerate the downloadable installer packages served by the admin panel.
# Run from platform/apps/print-agent after changing any CLI/package file.
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="$DIR/../admin-vip/public"

if ! command -v zip >/dev/null 2>&1; then
  echo "zip not found. Install it (apt install zip) first." >&2
  exit 1
fi

cd "$DIR"

rm -f "$OUT/print-agent-windows.zip" "$OUT/print-agent-linux.zip"

# Windows package: double-click setup.bat / run.bat (no install.sh needed)
zip -r -q "$OUT/print-agent-windows.zip" . \
  -x "node_modules/*" -x ".git/*" -x "install.sh" -x "build-packages.sh"

# Linux package: run install.sh (no .bat files needed)
zip -r -q "$OUT/print-agent-linux.zip" . \
  -x "node_modules/*" -x ".git/*" -x "setup.bat" -x "run.bat" -x "build-packages.sh"

echo "Packages written:"
ls -la "$OUT/print-agent-windows.zip" "$OUT/print-agent-linux.zip"