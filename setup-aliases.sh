#!/bin/bash

# IgniteStack CLI Aliases and Shortcuts

# Add this to your ~/.bashrc or ~/.zshrc for easy access:

# Main CLI alias
alias ignite="/home/matin/IgniteStack/ignite-cli.sh"

# Quick commands
alias ignite-start="ignite start"
alias ignite-stop="ignite stop"
alias ignite-restart="ignite restart"
alias ignite-status="ignite status"
alias ignite-logs="ignite logs"
alias ignite-cleanup="ignite cleanup"

# Development shortcuts
alias ig="ignite"
alias igs="ignite start"
alias igx="ignite stop"
alias igr="ignite restart"
alias igst="ignite status"
alias igl="ignite logs"

# Function for easy service log viewing
ignite-log() {
    if [ -z "$1" ]; then
        echo "Usage: ignite-log <service-name>"
        echo "Available services: nginx, custom-api, web-frontend, admin-frontend, mongodb, custom-redis, saleor-api, saleor-dashboard, saleor-db, saleor-redis, strapi, jaeger, mailpit, serverfrontend"
        return 1
    fi
    ignite logs "$1"
}

# Quick status check with auto-refresh
ignite-watch() {
    watch -n 5 "ignite status"
}

echo "IgniteStack CLI aliases loaded! 🔥"
echo "Use 'ignite' to launch the CLI or try these shortcuts:"
echo "  igs    - Start services"
echo "  igx    - Stop services" 
echo "  igr    - Restart services"
echo "  igst   - Show status"
echo "  igl    - Show logs"