#!/bin/bash

# PixelStack unified CLI aliases.
# Source this file from ~/.bashrc or ~/.zshrc.

PIXELSTACK_CLI_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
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
