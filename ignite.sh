#!/bin/bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "⚠️  ./ignite.sh is a legacy wrapper. Use ./pixelstack instead." >&2
exec "$SCRIPT_DIR/pixelstack" "$@"
