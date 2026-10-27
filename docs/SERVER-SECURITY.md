# Server Security Hardening — 2026-10-23

Production server `45.139.10.75` (srv2451772331, Ubuntu 26.04) was hardened
after an active SSH brute-force wave was detected: **4,397 failed password
attempts in 24h**, top single source `109.94.165.70` (1,212 attempts).
No attacker ever logged in — successful sessions came only from the owner's
Iranian ISP IPs.

> **Never commit the root password to this repo.** It lives only in the
> owner's head / password manager. This document intentionally contains
> no credentials.

## Current state (changed tonight)

| Layer | Before | Now |
|-------|--------|-----|
| SSH password auth | enabled, root password login from anywhere | **disabled** — keys only (`PasswordAuthentication no`, `PermitRootLogin prohibit-password`) |
| Brute-force defense | none | **fail2ban** active: 3 failures / 10 min → 24h ban, escalating up to 1 week |
| Firewall (UFW) | inactive | **active** — default deny incoming; only 22, 80/443, coturn (3478 tcp+udp, 5349 tcp, UDP 49160–49260) open |
| Known attacker IPs | free | manually denied in UFW (109.94.165.70, 45.159.197.253, 78.110.120.117, 185.18.212.47) |
| Unattended upgrades | active | active (unchanged) |

Docker exposure was already correct: only Traefik (80/443) and coturn are
published publicly; Postgres/Redis/MinIO/Strapi/Saleor bind to 127.0.0.1.

## THE SSH KEY — critical asset

The **only** working SSH login is the ed25519 key generated tonight:

- Desktop copy: `~/.ssh/id_ed25519_server` (+ `.pub`)
- Server copy: `/root/.ssh/authorized_keys` (it is the **only** key there)

**If this key is lost, the server is unreachable.** Back it up now:

1. Copy `id_ed25519_server` (private) to a USB stick AND a password manager /
   encrypted backup. Do not store it in Telegram chats you don't control.
2. Recommended: add a **second** key on another device (phone) so one lost
   device can not lock everything out.

This desktop now connects with a simple alias:

```bash
ssh pixelstack-server          # or: ssh root@45.139.10.75
```

(cli config: `~/.ssh/config` Host `pixelstack-server` → IdentityFile
`id_ed25519_server`)

## Adding a new device (Termux / other laptop)

Passwordless with no console access — generate per device, then add its pub:

```bash
# on Termux: pkg install openssh
ssh-keygen -t ed25519 -f ~/.ssh/id_server -N ''
cat ~/.ssh/id_server.pub
```

Append the `ssh-ed25519 ...` line to `/root/.ssh/authorized_keys` **from a
machine that already has access**, then from the new device:

```bash
ssh -i ~/.ssh/id_server root@45.139.10.75
```

Alternative: copy the desktop's private key file to the other device
(`chmod 600` it there).

## Emergency: re-enable password login temporarily

Only from a machine that already has key access:

```bash
ssh pixelstack-server
sed -i 's/^PasswordAuthentication no/PasswordAuthentication yes/' \
  /etc/ssh/sshd_config.d/01-hardening-first.conf
systemctl restart ssh
# ...do the thing...
sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' \
  /etc/ssh/sshd_config.d/01-hardening-first.conf
systemctl restart ssh
```

## Useful commands

```bash
ssh pixelstack-server                       # log in
fail2ban-client status sshd                 # who is banned
ufw status numbered                         # firewall rules
journalctl -u ssh --since '24 hours ago'    # brute-force log
docker ps                                   # 45 containers expected
```

## Ops notes

- SSH config drop-ins live in `/etc/ssh/sshd_config.d/`:
  `01-hardening-first.conf` (PasswordAuthentication no) and
  `40-hardening.conf` (root prohibit-password, X11Forwarding no,
  MaxAuthTries 3). The `50-cloud-init.conf` / `60-cloudimg-settings.conf`
  files are **superseded** by `01-…` because sshd takes the first value.
- fail2ban jail: `/etc/fail2ban/jail.local` (`sshd` aggressive mode).
- UFW: `DEFAULT_FORWARD_POLICY=ACCEPT` (Docker interplay) in
  `/etc/default/ufw`; forwarding must stay open or containers break.
- Traefik dashboard, DB, Redis, MinIO, mailpit etc. are all 127.0.0.1-only —
  reach them over an SSH tunnel, never by re-publishing their ports:
  `ssh -L 8089:127.0.0.1:8089 pixelstack-server`
