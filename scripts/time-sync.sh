#!/bin/sh
# ===================================================================
# PixelStack Time Sync — enterprise NTP sync sidecar
#
# WHY: Authelia TOTP/JWT validation depends on the system UTC clock.
#      Containers share the host kernel clock, so clock drift on the
#      server breaks Authelia logins, Saleor webhooks, TLS and more.
#      This sidecar (with cap_add: SYS_TIME) keeps the shared clock
#      synced to NTP on boot AND via cron every 30 minutes.
#
# Runs as root inside a dedicated alpine container with SYS_TIME.
# Uses busybox ntpd (Alpine >= 3.20 ships ntpd, NOT the dropped ntpdate).
# ===================================================================
set -e

# ── ensure cron present (dcron) ───────────────────────────────────
if ! command -v crond >/dev/null 2>&1; then
  apk add --no-cache dcron >/dev/null 2>&1 || true
fi

# NTP pool — overridable via env (space separated). busybox ntpd wants
# comma-separated server list, so convert spaces → commas.
NTP_SERVERS="${NTP_SERVERS:-pool.ntp.org,0.pool.ntp.org,1.pool.ntp.org,2.pool.ntp.org}"

# ── retry boot sync — network may not be ready immediately ────────
for i in 1 2 3 4 5; do
  if timeout 15 busybox ntpd -nq -N -p "$NTP_SERVERS" >/dev/null 2>&1; then
    echo "[time-sync] boot sync OK: $(date -u '+%Y-%m-%d %H:%M:%S UTC')"
    break
  else
    echo "[time-sync] boot sync attempt $i/5 failed — retrying in 3s"
    [ "$i" -lt 5 ] && sleep 3
  fi
done

# ── cron schedule: every 30 minutes ───────────────────────────────
cat > /etc/crontabs/root <<EOF
*/30 * * * * timeout 60 busybox ntpd -nq -N -p ${NTP_SERVERS} >/dev/null 2>&1 && logger -t time-sync "NTP sync OK: \$(date -u '+%Y-%m-%d %H:%M:%S UTC')" || logger -t time-sync "NTP sync failed"
EOF
echo "[time-sync] cron scheduled: every 30 minutes"

# ── run cron in foreground ─────────────────────────────────────────
exec crond -f -l 6