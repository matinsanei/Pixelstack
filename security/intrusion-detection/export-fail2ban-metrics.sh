#!/bin/bash
# Export Fail2Ban failed attempt counts for Prometheus node_exporter textfile collector.
set -euo pipefail

OUT_DIR="/var/lib/node_exporter/textfile_collector"
OUT_FILE="${OUT_DIR}/fail2ban.prom"

mkdir -p "$OUT_DIR"
TMP_FILE=$(mktemp "${OUT_FILE}.tmp.XXXXXX")
trap 'rm -f "$TMP_FILE"' EXIT

{
  echo "# HELP fail2ban_failed_attempts_total Total failed attempts recorded by Fail2Ban jails"
  echo "# TYPE fail2ban_failed_attempts_total counter"
  if command -v fail2ban-client >/dev/null 2>&1; then
    jails=$(fail2ban-client status 2>/dev/null | awk -F: '/Jail list:/ {print $2}' | tr ',' ' ')
    for jail in $jails; do
      jail=$(echo "$jail" | xargs)
      [[ -z "$jail" ]] && continue
      failed=$(fail2ban-client status "$jail" 2>/dev/null | awk -F: '/Total failed:/ {print $2}' | xargs)
      failed=${failed:-0}
      echo "fail2ban_failed_attempts_total{jail=\"${jail}\"} ${failed}"
    done
  fi
} > "$TMP_FILE"

chmod 0644 "$TMP_FILE"
mv -f "$TMP_FILE" "$OUT_FILE"
