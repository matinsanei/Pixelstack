#!/bin/bash

# PixelStack CLI Installer
# This script installs the PixelStack CLI globally on your system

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
echo -e "${PURPLE}║${CYAN}           ${FIRE}${FIRE}${FIRE} ${WHITE}PixelStack CLI Installer${NC}${CYAN} ${FIRE}${FIRE}${FIRE}                  ${PURPLE}║${NC}"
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
CLI_SCRIPT="$CURRENT_DIR/pixelstack"

# Check if CLI script exists
if [ ! -f "$CLI_SCRIPT" ]; then
    echo -e "${RED}${CROSS} CLI script not found: $CLI_SCRIPT${NC}"
    echo -e "${YELLOW}Please run this installer from the PixelStack project directory.${NC}"
    exit 1
fi

echo -e "${CYAN}${GEAR} Found CLI script: $CLI_SCRIPT${NC}"

# Determine installation directory
if [ "$EUID" -eq 0 ]; then
    INSTALL_DIR="/usr/local/bin"
    INSTALL_PATH="$INSTALL_DIR/pixelstack"
    LEGACY_INSTALL_PATH="$INSTALL_DIR/ignite"
else
    INSTALL_DIR="$HOME/.local/bin"
    INSTALL_PATH="$INSTALL_DIR/pixelstack"
    LEGACY_INSTALL_PATH="$INSTALL_DIR/ignite"
    # Create directory if it doesn't exist
    mkdir -p "$INSTALL_DIR"
fi

echo -e "${CYAN}${GEAR} Installation directory: $INSTALL_DIR${NC}"

# Create symlink or copy script
echo -e "${YELLOW}Choose installation method:${NC}"
echo -e "${GREEN}1)${NC} Create symlink (recommended for development)"
echo -e "${BLUE}2)${NC} Install launcher script (recommended for production)"
echo ""
echo -ne "${WHITE}Choose [1-2]: ${NC}"
read choice

case $choice in
    1)
        echo ""
        echo -e "${CYAN}${GEAR} Creating development launcher...${NC}"
        
        # Remove existing installation
        if [ -f "$INSTALL_PATH" ] || [ -L "$INSTALL_PATH" ]; then
            if ! rm -f "$INSTALL_PATH"; then
                echo -e "${RED}${CROSS} Failed to remove existing launcher at $INSTALL_PATH!${NC}"
                exit 1
            fi
        fi
        
        # Install a launcher so PIXELSTACK_ROOT resolves to the repo directory
        if printf '#!/bin/bash\nexec %q "$@"\n' "$CLI_SCRIPT" > "$INSTALL_PATH"
        then
            chmod +x "$INSTALL_PATH"
            echo -e "${GREEN}${CHECK} Development launcher created successfully!${NC}"
        else
            echo -e "${RED}${CROSS} Failed to create launcher!${NC}"
            exit 1
        fi
        ;;
    2)
        echo ""
        echo -e "${CYAN}${GEAR} Installing launcher script...${NC}"
        
        # Remove existing installation so redirection cannot follow an old symlink
        if [ -f "$INSTALL_PATH" ] || [ -L "$INSTALL_PATH" ]; then
            if ! rm -f "$INSTALL_PATH"; then
                echo -e "${RED}${CROSS} Failed to remove existing launcher at $INSTALL_PATH!${NC}"
                exit 1
            fi
        fi
        
        # Install a stable launcher so the modular CLI can still find lib/commands.
        if printf '#!/bin/bash\nexec %q "$@"\n' "$CLI_SCRIPT" > "$INSTALL_PATH"
        then
            chmod +x "$INSTALL_PATH"
            echo -e "${GREEN}${CHECK} Launcher installed successfully!${NC}"
        else
            echo -e "${RED}${CROSS} Failed to install launcher!${NC}"
            exit 1
        fi
        ;;
    *)
        echo -e "${RED}${CROSS} Invalid option!${NC}"
        exit 1
        ;;
esac

# Backward-compatible legacy command name.
if [ -e "$LEGACY_INSTALL_PATH" ] || [ -L "$LEGACY_INSTALL_PATH" ]; then
    rm -f "$LEGACY_INSTALL_PATH"
fi
ln -s "$INSTALL_PATH" "$LEGACY_INSTALL_PATH" 2>/dev/null || true

# Add to PATH if needed
if [ "$EUID" -ne 0 ]; then
    # Check if ~/.local/bin is in PATH
    if [[ ":$PATH:" != *":$HOME/.local/bin:"* ]]; then
        echo ""
        echo -e "${YELLOW}⚠️  $HOME/.local/bin is not in your PATH${NC}"
        echo -e "${CYAN}${GEAR} Adding to your shell configuration...${NC}"
        
        # Detect user's login shell and add to appropriate config file
        case "$(basename "${SHELL:-}")" in
            zsh)
                CONFIG_FILE="$HOME/.zshrc"
                ;;
            bash)
                CONFIG_FILE="$HOME/.bashrc"
                ;;
            *)
                CONFIG_FILE="$HOME/.profile"
                ;;
        esac
        
        echo "" >> "$CONFIG_FILE"
        echo "# PixelStack CLI Path" >> "$CONFIG_FILE"
        echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$CONFIG_FILE"
        
        echo -e "${GREEN}${CHECK} Added to $CONFIG_FILE${NC}"
        echo -e "${YELLOW}Please restart your terminal or run: source $CONFIG_FILE${NC}"
    fi
fi

# Install aliases if requested
echo ""
echo -e "${CYAN}${GEAR} Install CLI aliases? (psx, psup, psdown, etc.)${NC}"
echo -ne "${WHITE}Install aliases? [y/N]: ${NC}"
read -n 1 install_aliases
echo

if [[ $install_aliases =~ ^[Yy]$ ]]; then
    ALIASES_SCRIPT="$CURRENT_DIR/setup-aliases.sh"
    
    if [ -f "$ALIASES_SCRIPT" ]; then
        # Source the aliases setup
        source "$ALIASES_SCRIPT"
        
        # Add aliases to user's login shell config
        case "$(basename "${SHELL:-}")" in
            zsh)
                CONFIG_FILE="$HOME/.zshrc"
                ;;
            bash)
                CONFIG_FILE="$HOME/.bashrc"
                ;;
            *)
                CONFIG_FILE="$HOME/.profile"
                ;;
        esac
        
        if [ "$CONFIG_FILE" = "$HOME/.profile" ]; then
            cat >> "$CONFIG_FILE" << 'ALIAS_EOF'

# PixelStack CLI Aliases
alias psx='pixelstack'
alias psup='pixelstack start'
alias psdown='pixelstack stop'
alias psrestart='pixelstack restart'
alias psstatus='pixelstack status'
alias pslogs='pixelstack logs'
ALIAS_EOF
        else
            echo "" >> "$CONFIG_FILE"
            echo "# PixelStack CLI Aliases" >> "$CONFIG_FILE"
            echo "source \"$ALIASES_SCRIPT\"" >> "$CONFIG_FILE"
        fi
        
        echo -e "${GREEN}${CHECK} Aliases installed!${NC}"
    else
        echo -e "${YELLOW}⚠️  Aliases script not found: $ALIASES_SCRIPT${NC}"
    fi
fi

echo ""
echo -e "${GREEN}${SPARKLES} Installation completed successfully! ${SPARKLES}${NC}"
echo ""
echo -e "${CYAN}${ROCKET} You can now use the CLI with:${NC}"
echo -e "${WHITE}  pixelstack${NC}           - Show unified CLI help"
echo -e "${WHITE}  pixelstack start${NC}     - Start all services"
echo -e "${WHITE}  pixelstack status${NC}    - Show Docker Compose status"
echo -e "${WHITE}  pixelstack k8s help${NC}  - Show Kubernetes commands"
echo -e "${WHITE}  pixelstack --help${NC}    - Show help"

if [[ $install_aliases =~ ^[Yy]$ ]]; then
    echo ""
    echo -e "${CYAN}${GEAR} Quick aliases available:${NC}"
    echo -e "${WHITE}  psx${NC}             - Launch CLI"
    echo -e "${WHITE}  psup${NC}            - Start services"
    echo -e "${WHITE}  psdown${NC}          - Stop services"
    echo -e "${WHITE}  psrestart${NC}       - Restart services"
    echo -e "${WHITE}  psstatus${NC}        - Show status"
    echo -e "${WHITE}  pslogs${NC}          - Show logs"
fi

echo ""
echo -e "${PURPLE}${FIRE} Happy coding with PixelStack! ${FIRE}${NC}"
echo ""
