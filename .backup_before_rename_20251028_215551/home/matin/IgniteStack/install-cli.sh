#!/bin/bash

# IgniteStack CLI Installer
# This script installs the IgniteStack CLI globally on your system

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
WHITE='\033[1;37m'
NC='\033[0m'

# Unicode symbols
ROCKET="🚀"
FIRE="🔥"
CHECK="✅"
CROSS="❌"
GEAR="⚙️"
SPARKLES="✨"

echo ""
echo -e "${PURPLE}╔═══════════════════════════════════════════════════════════════════════════╗${NC}"
echo -e "${PURPLE}║${CYAN}           ${FIRE}${FIRE}${FIRE} ${WHITE}IgniteStack CLI Installer${NC}${CYAN} ${FIRE}${FIRE}${FIRE}                  ${PURPLE}║${NC}"
echo -e "${PURPLE}╚═══════════════════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Check if running as root
if [ "$EUID" -eq 0 ]; then
    echo -e "${YELLOW}⚠️  Running as root. CLI will be installed system-wide.${NC}"
else
    echo -e "${CYAN}${GEAR} Installing CLI for current user.${NC}"
fi

# Get current directory
CURRENT_DIR="$(pwd)"
CLI_SCRIPT="$CURRENT_DIR/ignite-cli.sh"

# Check if CLI script exists
if [ ! -f "$CLI_SCRIPT" ]; then
    echo -e "${RED}${CROSS} CLI script not found: $CLI_SCRIPT${NC}"
    echo -e "${YELLOW}Please run this installer from the IgniteStack project directory.${NC}"
    exit 1
fi

echo -e "${CYAN}${GEAR} Found CLI script: $CLI_SCRIPT${NC}"

# Determine installation directory
if [ "$EUID" -eq 0 ]; then
    INSTALL_DIR="/usr/local/bin"
    INSTALL_PATH="$INSTALL_DIR/ignite"
else
    INSTALL_DIR="$HOME/.local/bin"
    INSTALL_PATH="$INSTALL_DIR/ignite"
    # Create directory if it doesn't exist
    mkdir -p "$INSTALL_DIR"
fi

echo -e "${CYAN}${GEAR} Installation directory: $INSTALL_DIR${NC}"

# Create symlink or copy script
echo -e "${YELLOW}Choose installation method:${NC}"
echo -e "${GREEN}1)${NC} Create symlink (recommended for development)"
echo -e "${BLUE}2)${NC} Copy script (recommended for production)"
echo ""
echo -ne "${WHITE}Choose [1-2]: ${NC}"
read choice

case $choice in
    1)
        echo ""
        echo -e "${CYAN}${GEAR} Creating symlink...${NC}"
        
        # Remove existing installation
        if [ -f "$INSTALL_PATH" ] || [ -L "$INSTALL_PATH" ]; then
            rm -f "$INSTALL_PATH"
        fi
        
        # Create symlink
        if ln -s "$CLI_SCRIPT" "$INSTALL_PATH"; then
            echo -e "${GREEN}${CHECK} Symlink created successfully!${NC}"
        else
            echo -e "${RED}${CROSS} Failed to create symlink!${NC}"
            exit 1
        fi
        ;;
    2)
        echo ""
        echo -e "${CYAN}${GEAR} Copying script...${NC}"
        
        # Copy script
        if cp "$CLI_SCRIPT" "$INSTALL_PATH"; then
            chmod +x "$INSTALL_PATH"
            echo -e "${GREEN}${CHECK} Script copied successfully!${NC}"
        else
            echo -e "${RED}${CROSS} Failed to copy script!${NC}"
            exit 1
        fi
        ;;
    *)
        echo -e "${RED}${CROSS} Invalid option!${NC}"
        exit 1
        ;;
esac

# Add to PATH if needed
if [ "$EUID" -ne 0 ]; then
    # Check if ~/.local/bin is in PATH
    if [[ ":$PATH:" != *":$HOME/.local/bin:"* ]]; then
        echo ""
        echo -e "${YELLOW}⚠️  $HOME/.local/bin is not in your PATH${NC}"
        echo -e "${CYAN}${GEAR} Adding to your shell configuration...${NC}"
        
        # Detect shell and add to appropriate config file
        if [ -n "$ZSH_VERSION" ]; then
            CONFIG_FILE="$HOME/.zshrc"
        elif [ -n "$BASH_VERSION" ]; then
            CONFIG_FILE="$HOME/.bashrc"
        else
            CONFIG_FILE="$HOME/.profile"
        fi
        
        echo "" >> "$CONFIG_FILE"
        echo "# IgniteStack CLI Path" >> "$CONFIG_FILE"
        echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$CONFIG_FILE"
        
        echo -e "${GREEN}${CHECK} Added to $CONFIG_FILE${NC}"
        echo -e "${YELLOW}Please restart your terminal or run: source $CONFIG_FILE${NC}"
    fi
fi

# Install aliases if requested
echo ""
echo -e "${CYAN}${GEAR} Install CLI aliases? (ig, igs, igx, igr, etc.)${NC}"
echo -ne "${WHITE}Install aliases? [y/N]: ${NC}"
read -n 1 install_aliases
echo

if [[ $install_aliases =~ ^[Yy]$ ]]; then
    ALIASES_SCRIPT="$CURRENT_DIR/setup-aliases.sh"
    
    if [ -f "$ALIASES_SCRIPT" ]; then
        # Source the aliases setup
        source "$ALIASES_SCRIPT"
        
        # Add aliases to shell config
        if [ -n "$ZSH_VERSION" ]; then
            CONFIG_FILE="$HOME/.zshrc"
        elif [ -n "$BASH_VERSION" ]; then
            CONFIG_FILE="$HOME/.bashrc"
        else
            CONFIG_FILE="$HOME/.profile"
        fi
        
        echo "" >> "$CONFIG_FILE"
        echo "# IgniteStack CLI Aliases" >> "$CONFIG_FILE"
        echo "source \"$ALIASES_SCRIPT\"" >> "$CONFIG_FILE"
        
        echo -e "${GREEN}${CHECK} Aliases installed!${NC}"
    else
        echo -e "${YELLOW}⚠️  Aliases script not found: $ALIASES_SCRIPT${NC}"
    fi
fi

echo ""
echo -e "${GREEN}${SPARKLES} Installation completed successfully! ${SPARKLES}${NC}"
echo ""
echo -e "${CYAN}${ROCKET} You can now use the CLI with:${NC}"
echo -e "${WHITE}  ignite${NC}           - Launch interactive CLI"
echo -e "${WHITE}  ignite start${NC}     - Start all services"
echo -e "${WHITE}  ignite status${NC}    - Show status dashboard"
echo -e "${WHITE}  ignite --help${NC}    - Show help"

if [[ $install_aliases =~ ^[Yy]$ ]]; then
    echo ""
    echo -e "${CYAN}${GEAR} Quick aliases available:${NC}"
    echo -e "${WHITE}  ig${NC}              - Launch CLI"
    echo -e "${WHITE}  igs${NC}             - Start services"
    echo -e "${WHITE}  igx${NC}             - Stop services"
    echo -e "${WHITE}  igr${NC}             - Restart services"
    echo -e "${WHITE}  igst${NC}            - Show status"
    echo -e "${WHITE}  igl${NC}             - Show logs"
fi

echo ""
echo -e "${PURPLE}${FIRE} Happy coding with IgniteStack! ${FIRE}${NC}"
echo ""