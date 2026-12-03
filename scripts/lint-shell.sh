#!/usr/bin/env bash
set -euo pipefail

if ! command -v shellcheck >/dev/null 2>&1; then
  echo "shellcheck is not installed; install it to lint scripts/*.sh and security/*.sh"
  exit 1
fi

find scripts security -type f -name '*.sh' -print0 | xargs -0 shellcheck -S warning
