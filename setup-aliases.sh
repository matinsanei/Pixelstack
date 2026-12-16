#!/bin/bash

# PixelStack unified CLI aliases.
# Source this file from ~/.bashrc or ~/.zshrc.

if [ -n "${ZSH_VERSION:-}" ]; then
    _PIXELSTACK_ALIAS_SRC="${(%):-%x}"
elif [ -n "${BASH_VERSION:-}" ]; then
    _PIXELSTACK_ALIAS_SRC="${BASH_SOURCE[0]}"
else
    _PIXELSTACK_ALIAS_SRC="$0"
fi
PIXELSTACK_CLI_ROOT="$(cd "$(dirname "$_PIXELSTACK_ALIAS_SRC")" && pwd)"
PIXELSTACK_CLI="$PIXELSTACK_CLI_ROOT/pixelstack"

alias pixelstack="$PIXELSTACK_CLI"
alias psx="pixelstack"
alias psup="pixelstack start"
alias psdown="pixelstack stop"
alias psrestart="pixelstack restart"
alias psstatus="pixelstack status"
alias pslogs="pixelstack logs"
alias psk8s="pixelstack k8s"
alias pssecurity="pixelstack security"

echo "PixelStack unified CLI aliases loaded."
echo "Use 'pixelstack' or shortcuts: psx, psup, psdown, psstatus, pslogs, psk8s."
