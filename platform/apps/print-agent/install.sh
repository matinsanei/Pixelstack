#!/usr/bin/env bash
# PixelStack Local Print Agent — Linux installer + setup wizard
# Usage: bash install.sh
set -u

C_RESET="\033[0m"; C_BOLD="\033[1m"
C_BLUE="\033[94m"; C_CYAN="\033[96m"; C_GREEN="\033[92m"
C_YELLOW="\033[93m"; C_RED="\033[91m"; C_MAG="\033[95m"

banner() {
  echo -e "${C_MAG}${C_BOLD}"
  echo "  ██████╗ ██╗  ██╗██╗    ██╗███████╗██╗      ███████╗████████╗ █████╗  ██████╗██╗  ██╗"
  echo "  ██╔══██╗╚██╗██╔╝██║ ██╔╝██╔════╝██║      ██╔════╝╚══██╔══╝██╔══██╗██╔════╝██║ ██╔╝"
  echo "  ██████╔╝ ╚███╔╝ ██████╔╝ ███████╗██║      █████╗     ██║   ███████║██║     █████╔╝ "
  echo "  ██╔═══╝  ██╔██╗ ██╔═██╗ ╚════██║██║      ██╔══╝     ██║   ██╔══██║██║     ██╔═██╗ "
  echo "  ██║     ██╔╝ ██╗██║  ██╗███████║███████╗ ███████╗   ██║   ██║  ██║╚██████╗██║  ██╗"
  echo "  ╚═╝     ╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝╚══════╝ ╚══════╝   ╚═╝   ╚═╝  ╚═╝ ╚═════╝╚═╝  ╚═╝"
  echo -e "${C_RESET}"
  echo -e "  ${C_CYAN}Local Print Agent — Linux setup${C_RESET}"
  echo ""
}

banner

echo -e "${C_BLUE}[1/3]${C_RESET} Checking Node.js ..."
if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo -e "  ${C_RED}[X] Node.js is NOT installed.${C_RESET}"
  echo -e "  ${C_YELLOW}    Install it, e.g. Debian/Ubuntu:${C_RESET}"
  echo -e "        ${C_BOLD}sudo apt install -y nodejs npm${C_RESET}"
  echo -e "  ${C_YELLOW}    or download from https://nodejs.org${C_RESET}"
  echo ""
  exit 1
fi
echo -e "  ${C_GREEN}[OK]${C_RESET} Node.js $(node -v)"

echo ""
echo -e "${C_BLUE}[2/3]${C_RESET} Installing dependencies (one time, needs internet) ..."
if [ -d node_modules ]; then
  echo -e "  ${C_GREEN}[OK]${C_RESET} Dependencies already installed, skipping."
else
  npm install || { echo -e "\n  ${C_RED}[X] Install failed. Check your internet connection.${C_RESET}"; exit 1; }
  echo -e "  ${C_GREEN}[OK]${C_RESET} Dependencies installed."
fi

echo ""
echo -e "${C_BLUE}[3/3]${C_RESET} Starting the setup wizard ..."
echo ""
echo -e "  ${C_YELLOW}You will need the Endpoint and Token from the admin panel.${C_RESET}"
echo -e "  ${C_YELLOW}(Printers page → Add Printer Agent → copy token)${C_RESET}"
echo ""
node bin/print-agent.js setup || { echo -e "\n  ${C_RED}[X] Setup did not complete.${C_RESET}"; exit 1; }

echo ""
echo -e "  ${C_GREEN}${C_BOLD}  Setup complete!${C_RESET}"
echo -e "  ${C_CYAN}  Note: printing requires Windows (SumatraPDF engine).${C_RESET}"
echo -e "  ${C_CYAN}  On Linux the agent still polls and saves PDFs for inspection.${C_RESET}"
echo ""
exit 0