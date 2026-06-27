#!/bin/bash

# PixelStack Enterprise UI Library
# Interactive terminal menus with arrow-key navigation

# ── Colors ──────────────────────────────────────────────────────────
_UI_RESET='\033[0m'
_UI_BOLD='\033[1m'
_UI_DIM='\033[2m'
_UI_UNDERLINE='\033[4m'

_UI_RED='\033[38;5;196m'
_UI_GREEN='\033[38;5;82m'
_UI_YELLOW='\033[38;5;220m'
_UI_BLUE='\033[38;5;75m'
_UI_PURPLE='\033[38;5;141m'
_UI_CYAN='\033[38;5;87m'
_UI_WHITE='\033[38;5;255m'
_UI_GRAY='\033[38;5;243m'
_UI_BG_BLUE='\033[48;5;236m'
_UI_BG_SELECT='\033[48;5;237m'
_UI_ACCENT='\033[38;5;111m'

# ── Helpers ─────────────────────────────────────────────────────────
_ui_hide_cursor() { printf '\e[?25l'; }
_ui_show_cursor() { printf '\e[?25h'; }
_ui_move_up()     { printf '\e[%dA' "$1"; }
_ui_move_down()   { printf '\e[%dB' "$1"; }
_ui_clear_line()  { printf '\r\e[K'; }
_ui_save_cursor() { printf '\e[s'; }
_ui_restore_cursor() { printf '\e[u'; }

# ── Box Drawing ─────────────────────────────────────────────────────
_ui_line() {
  local char="${1:-─}" width="${2:-60}"
  printf '%0.s─' $(seq 1 "$width")
}

_ui_box() {
  local title="$1" width="${2:-60}"
  local title_len=${#title}
  local pad=$(( (width - title_len - 4) / 2 ))
  local pad2=$(( width - title_len - 4 - pad ))

  printf "${_UI_PURPLE}╔$(printf '═%.0s' $(seq 1 $((width - 2))))╗${_UI_RESET}\n"
  printf "${_UI_PURPLE}║${_UI_RESET}$(printf ' %.0s' $(seq 1 $pad))${_UI_BOLD}${_UI_WHITE}%s${_UI_RESET}$(printf ' %.0s' $(seq 1 $pad2))${_UI_PURPLE}║${_UI_RESET}\n" "$title"
  printf "${_UI_PURPLE}╚$(printf '═%.0s' $(seq 1 $((width - 2))))╝${_UI_RESET}\n"
}

_ui_separator() {
  local width="${1:-60}"
  printf "${_UI_GRAY}  $(printf '·%.0s' $(seq 1 $((width - 4))))${_UI_RESET}\n"
}

# ── Single Select Menu ──────────────────────────────────────────────
# Usage: _ui_select "Title" "item1" "item2" ...
# Returns: sets UI_SELECTED_INDEX and UI_SELECTED_VALUE
ui_select() {
  local title="$1"
  shift
  local items=("$@")
  local count=${#items[@]}
  local selected=0
  local width=55

  if [ "$count" -eq 0 ]; then
    return 1
  fi

  _ui_hide_cursor

  # Print header
  printf '\n'
  _ui_box "$title" "$width"
  printf '\n'

  # Calculate where menu starts (for redrawing)
  local start_line=$((count + 2))

  # Print initial menu
  local i
  for (( i=0; i<count; i++ )); do
    if [ "$i" -eq "$selected" ]; then
      printf "  ${_UI_BG_SELECT}  ${_UI_CYAN}▸${_UI_RESET}${_UI_BG_SELECT} ${_UI_BOLD}${_UI_WHITE}%s${_UI_RESET}${_UI_BG_SELECT}$(printf ' %.0s' $(seq 1 $((width - ${#items[$i]} - 8))))${_UI_RESET}\n" "${items[$i]}"
    else
      printf "  ${_UI_GRAY}    %s${_UI_RESET}\n" "${items[$i]}"
    fi
  done

  # Move cursor back up to the first item
  _ui_move_up "$count"

  # Read input
  while true; do
    # Redraw all items
    for (( i=0; i<count; i++ )); do
      _ui_clear_line
      if [ "$i" -eq "$selected" ]; then
        printf "  ${_UI_CYAN}▸${_UI_BOLD}${_UI_WHITE} %s${_UI_RESET}" "${items[$i]}"
        # Pad to width
        local pad_count=$((width - ${#items[$i]} - 6))
        if [ "$pad_count" -gt 0 ]; then
          printf "${_UI_BG_SELECT}$(printf ' %.0s' $(seq 1 $pad_count))${_UI_RESET}"
        fi
      else
        printf "  ${_UI_GRAY}  %s${_UI_RESET}" "${items[$i]}"
      fi
      printf '\n'
    done

    # Move back up
    _ui_move_up "$count"

    # Read a single key
    local key
    IFS= read -rsn1 key

    case "$key" in
      $'\x1b')
        # Escape sequence - read 2 more bytes
        local seq1 seq2
        IFS= read -rsn1 -t 0.1 seq1
        IFS= read -rsn1 -t 0.1 seq2
        case "${seq1}${seq2}" in
          '[A') # Up arrow
            (( selected-- ))
            [ "$selected" -lt 0 ] && selected=$((count - 1))
            ;;
          '[B') # Down arrow
            (( selected++ ))
            [ "$selected" -ge "$count" ] && selected=0
            ;;
        esac
        ;;
      '') # Enter
        break
        ;;
      'q'|'Q') # Quit
        _ui_show_cursor
        UI_SELECTED_INDEX=-1
        UI_SELECTED_VALUE=""
        return 1
        ;;
    esac
  done

  # Move cursor below the menu
  _ui_move_down 1
  _ui_show_cursor

  UI_SELECTED_INDEX=$selected
  UI_SELECTED_VALUE="${items[$selected]}"
  return 0
}

# ── Multi-Select Menu ───────────────────────────────────────────────
# Usage: _ui_multi_select "Title" "item1" "item2" ...
# Returns: sets UI_MULTI_SELECTED (space-separated indices), UI_MULTI_VALUES (array)
ui_multi_select() {
  local title="$1"
  shift
  local items=("$@")
  local count=${#items[@]}
  local cursor_pos=0
  local width=55
  declare -A selected_map

  if [ "$count" -eq 0 ]; then
    return 1
  fi

  _ui_hide_cursor

  printf '\n'
  _ui_box "$title" "$width"
  printf '\n'
  printf "  ${_UI_DIM}↑↓ navigate  ${_UI_CYAN}Space${_UI_RESET}${_UI_DIM} toggle  ${_UI_GREEN}Enter${_UI_RESET}${_UI_DIM} confirm${_UI_RESET}\n\n"

  # Print initial menu
  local i
  for (( i=0; i<count; i++ )); do
    if [ "$i" -eq "$cursor_pos" ]; then
      if [ "${selected_map[$i]:-0}" = "1" ]; then
        printf "  ${_UI_CYAN}▸${_UI_GREEN} [✓]${_UI_RESET} ${_UI_BOLD}${_UI_WHITE}%s${_UI_RESET}\n" "${items[$i]}"
      else
        printf "  ${_UI_CYAN}▸${_UI_GRAY} [ ]${_UI_RESET} ${_UI_BOLD}${_UI_WHITE}%s${_UI_RESET}\n" "${items[$i]}"
      fi
    else
      if [ "${selected_map[$i]:-0}" = "1" ]; then
        printf "  ${_UI_GREEN}  [✓]${_UI_RESET} ${_UI_WHITE}%s${_UI_RESET}\n" "${items[$i]}"
      else
        printf "  ${_UI_GRAY}    [ ] %s${_UI_RESET}\n" "${items[$i]}"
      fi
    fi
  done

  _ui_move_up "$count"

  while true; do
    for (( i=0; i<count; i++ )); do
      _ui_clear_line
      if [ "$i" -eq "$cursor_pos" ]; then
        if [ "${selected_map[$i]:-0}" = "1" ]; then
          printf "  ${_UI_CYAN}▸${_UI_GREEN} [✓]${_UI_RESET} ${_UI_BOLD}${_UI_WHITE}%s${_UI_RESET}" "${items[$i]}"
        else
          printf "  ${_UI_CYAN}▸${_UI_GRAY} [ ]${_UI_RESET} ${_UI_BOLD}${_UI_WHITE}%s${_UI_RESET}" "${items[$i]}"
        fi
      else
        if [ "${selected_map[$i]:-0}" = "1" ]; then
          printf "  ${_UI_GREEN}  [✓]${_UI_RESET} ${_UI_WHITE}%s${_UI_RESET}" "${items[$i]}"
        else
          printf "  ${_UI_GRAY}    [ ] %s${_UI_RESET}" "${items[$i]}"
        fi
      fi
      printf '\n'
    done

    _ui_move_up "$count"

    local key
    IFS= read -rsn1 key

    case "$key" in
      $'\x1b')
        local seq1 seq2
        IFS= read -rsn1 -t 0.1 seq1
        IFS= read -rsn1 -t 0.1 seq2
        case "${seq1}${seq2}" in
          '[A')
            (( cursor_pos-- ))
            [ "$cursor_pos" -lt 0 ] && cursor_pos=$((count - 1))
            ;;
          '[B')
            (( cursor_pos++ ))
            [ "$cursor_pos" -ge "$count" ] && cursor_pos=0
            ;;
        esac
        ;;
      ' ') # Space - toggle
        if [ "${selected_map[$cursor_pos]:-0}" = "1" ]; then
          selected_map[$cursor_pos]=0
        else
          selected_map[$cursor_pos]=1
        fi
        ;;
      '') # Enter
        break
        ;;
      'q'|'Q')
        _ui_show_cursor
        UI_MULTI_SELECTED=""
        UI_MULTI_VALUES=()
        return 1
        ;;
    esac
  done

  _ui_move_down 1
  _ui_show_cursor

  # Collect results
  UI_MULTI_SELECTED=""
  UI_MULTI_VALUES=()
  for (( i=0; i<count; i++ )); do
    if [ "${selected_map[$i]:-0}" = "1" ]; then
      UI_MULTI_SELECTED+="$i "
      UI_MULTI_VALUES+=("${items[$i]}")
    fi
  done

  if [ ${#UI_MULTI_VALUES[@]} -eq 0 ]; then
    return 1
  fi
  return 0
}

# ── Confirm Dialog ──────────────────────────────────────────────────
# Usage: ui_confirm "Are you sure?" [yes_label] [no_label]
# Returns: 0=yes, 1=no
ui_confirm() {
  local prompt="${1:-Continue?}"
  local yes_label="${2:-Yes}"
  local no_label="${3:-No}"
  local selected=0
  local width=50

  _ui_hide_cursor

  printf '\n'
  printf "  ${_UI_YELLOW}? ${_UI_BOLD}${_UI_WHITE}%s${_UI_RESET}\n\n" "$prompt"
  printf "  ${_UI_CYAN}▸ [${yes_label}]${_UI_RESET}  ${_UI_GRAY}[${no_label}]${_UI_RESET}\n"
  _ui_move_up 1

  while true; do
    _ui_clear_line
    if [ "$selected" -eq 0 ]; then
      printf "  ${_UI_GREEN}▸ [${yes_label}]${_UI_RESET}  ${_UI_GRAY}[${no_label}]${_UI_RESET}"
    else
      printf "  ${_UI_GRAY}  [${yes_label}]${_UI_RESET}  ${_UI_CYAN}▸ [${no_label}]${_UI_RESET}"
    fi
    printf '\n'

    _ui_move_up 1

    local key
    IFS= read -rsn1 key

    case "$key" in
      $'\x1b')
        local seq1 seq2
        IFS= read -rsn1 -t 0.1 seq1
        IFS= read -rsn1 -t 0.1 seq2
        case "${seq1}${seq2}" in
          '[A'|'[D')
            selected=0
            ;;
          '[B'|'[C')
            selected=1
            ;;
        esac
        ;;
      '')
        break
        ;;
      'y'|'Y')
        selected=0
        break
        ;;
      'n'|'N')
        selected=1
        break
        ;;
    esac
  done

  _ui_move_down 1
  _ui_show_cursor

  if [ "$selected" -eq 0 ]; then
    return 0
  else
    printf "  ${_UI_GRAY}Operation cancelled.${_UI_RESET}\n"
    return 1
  fi
}

# ── Progress Spinner ────────────────────────────────────────────────
_ui_spinner_chars=("⠋" "⠙" "⠹" "⠸" "⠼" "⠴" "⠦" "⠧" "⠇" "⠏")
_ui_spinner_pid=""

ui_spinner_start() {
  local message="$1"
  _ui_hide_cursor
  (
    local i=0
    while true; do
      printf "\r  ${_UI_CYAN}${_UI_spinner_chars[$((i % ${#_UI_spinner_chars[@]}))]}${_UI_RESET} ${_UI_BOLD}%s${_UI_RESET} " "$message"
      sleep 0.1
      (( i++ ))
    done
  ) &
  _ui_spinner_pid=$!
  disown
}

ui_spinner_stop() {
  local message="${1:-Done}"
  if [ -n "$_ui_spinner_pid" ] && kill -0 "$_ui_spinner_pid" 2>/dev/null; then
    kill "$_ui_spinner_pid" 2>/dev/null
    wait "$_ui_spinner_pid" 2>/dev/null || true
    _ui_spinner_pid=""
  fi
  printf "\r${_UI_GREEN}  ✓${_UI_RESET} ${_UI_BOLD}%s${_UI_RESET}           \n" "$message"
  _ui_show_cursor
}

# ── Status Table ────────────────────────────────────────────────────
# Usage: ui_status_table "Header" "status|name|detail" ...
# status: ok, warn, error, info, loading
ui_status_table() {
  local title="$1"
  shift
  local entries=("$@")
  local width=60

  printf '\n'
  _ui_box "$title" "$width"
  printf '\n'

  for entry in "${entries[@]}"; do
    IFS='|' read -r status name detail <<< "$entry"
    case "$status" in
      ok)
        printf "  ${_UI_GREEN}●${_UI_RESET}  ${_UI_BOLD}%-24s${_UI_RESET} ${_UI_DIM}%s${_UI_RESET}\n" "$name" "$detail"
        ;;
      warn)
        printf "  ${_UI_YELLOW}●${_UI_RESET}  ${_UI_BOLD}%-24s${_UI_RESET} ${_UI_DIM}%s${_UI_RESET}\n" "$name" "$detail"
        ;;
      error)
        printf "  ${_UI_RED}●${_UI_RESET}  ${_UI_BOLD}%-24s${_UI_RESET} ${_UI_DIM}%s${_UI_RESET}\n" "$name" "$detail"
        ;;
      loading)
        printf "  ${_UI_CYAN}◌${_UI_RESET}  ${_UI_BOLD}%-24s${_UI_RESET} ${_UI_DIM}%s${_UI_RESET}\n" "$name" "$detail"
        ;;
      info|*)
        printf "  ${_UI_BLUE}◆${_UI_RESET}  ${_UI_BOLD}%-24s${_UI_RESET} ${_UI_DIM}%s${_UI_RESET}\n" "$name" "$detail"
        ;;
    esac
  done

  printf '\n'
}

# ── Fancy Print ─────────────────────────────────────────────────────
ui_print_banner() {
  local subtitle="${1:-}"
  printf '\n'
  printf "  ${_UI_PURPLE}╔═══════════════════════════════════════════════════════╗${_UI_RESET}\n"
  printf "  ${_UI_PURPLE}║${_UI_RESET}     ${_UI_BOLD}${_UI_WHITE}🔥 PixelStack Enterprise${_UI_RESET}                         ${_UI_PURPLE}║${_UI_RESET}\n"
  printf "  ${_UI_PURPLE}║${_UI_RESET}     ${_UI_DIM}v${PIXELSTACK_CLI_VERSION}${_UI_RESET}$(printf ' %.0s' $(seq 1 $((42 - ${#PIXELSTACK_CLI_VERSION}))))${_UI_PURPLE}║${_UI_RESET}\n"
  printf "  ${_UI_PURPLE}╚═══════════════════════════════════════════════════════╝${_UI_RESET}\n"
  if [ -n "$subtitle" ]; then
    printf '\n  %s\n' "$subtitle"
  fi
  printf '\n'
}

ui_print_section() {
  local title="$1"
  local width=55
  printf "  ${_UI_ACCENT}%-24s${_UI_RESET} ${_UI_GRAY}$(printf '─%.0s' $(seq 1 $((width - 26))))${_UI_RESET}\n" "$title"
}

ui_print_item() {
  local key="$1" value="$2"
  printf "    ${_UI_CYAN}%-20s${_UI_RESET} %s\n" "$key" "$value"
}
