# Xray LAN Proxy — Mobile Testing Tunnel

Route all phone traffic through your laptop over WiFi. Access PixelStack exactly as if browsing on the laptop — including all `*.pixelstack.cloud` subdomains, APIs, media, and dashboards.

## How it works

```
Phone (v2rayNG) ──WiFi──▶ Laptop (Xray :31238) ──▶ Internet / localhost services
```

- Xray runs a **VLESS** proxy on port `31238` (no encryption overhead on LAN).
- **Config is auto-generated** on every `start` with the laptop's current IP — no hardcoded IPs.
- DNS queries from the phone are resolved **on the laptop** (reads `/etc/hosts`).
- `sniffing` extracts the real domain from HTTP/TLS headers for proper routing.
- `*.pixelstack.cloud` domains resolve to the laptop's current LAN IP, so the phone reaches Traefik, MinIO, APIs, etc. directly.

## Prerequisites

1. **Xray core** installed on the laptop:
   ```bash
   curl -L -o /tmp/xray.zip https://github.com/XTLS/Xray-core/releases/latest/download/Xray-linux-64.zip
   unzip /tmp/xray.zip -d /tmp/xray-install
   sudo cp /tmp/xray-install/xray /usr/local/bin/xray
   sudo chmod +x /usr/local/bin/xray
   ```

2. **v2rayNG** installed on the Android phone (Play Store).

3. **qrencode** (optional, for QR display):
   ```bash
   sudo apt install qrencode
   ```

4. **mkcert CA** installed on the phone (needed for HTTPS trust):
   ```bash
   # Serve the CA cert temporarily
   cd .xray && python3 -m http.server 31240 --bind 0.0.0.0
   ```
   Then on the phone browser: `http://<LAPTOP_IP>:31240/mkcert-rootCA.pem`
   Install it: Settings → Security → Encryption & credentials → CA certificate.

## Usage

```bash
./xray-proxy start      # Start + show QR code + phone setup instructions
./xray-proxy stop       # Stop
./xray-proxy restart    # Restart
./xray-proxy status     # Show status + connection info
./xray-proxy link       # Print vless:// link
./xray-proxy qr         # Show QR code in terminal
./xray-proxy logs       # Tail live logs
```

## Phone setup (v2rayNG)

1. Open v2rayNG → tap **+** (top right) → **Scan QR Code**
2. Scan the QR code shown by `./xray-proxy start`
3. Go to **≡** menu → **Settings**:
   - **Routing rules** → **Global** (not "Bypass private" — private IPs include `127.0.0.1` which breaks localhost-resolved domains)
   - **DNS routing** → **ON** (DNS must go through the tunnel)
4. Go back → select the profile → tap **V** to connect

## Why these settings matter

| Issue | Cause | Fix |
|-------|-------|-----|
| Images don't load | `media.pixelstack.cloud` resolves to `127.0.0.1` — Android VPN can't capture loopback traffic | Xray DNS resolves `*.pixelstack.cloud` to laptop's real LAN IP instead |
| TLS certificate errors | Site uses `mkcert` self-signed certs — phone doesn't trust the CA | Install `mkcert-rootCA.pem` on the phone |
| Some traffic bypasses tunnel | "Bypass private" routing skips `127.0.0.1` and `10.x.x.x` traffic | Use "Global" routing in v2rayNG |

## Config details

- **Port**: `31238` (VLESS TCP)
- **UUID**: `24aba207-f9af-428c-9377-37779699ffe0`
- **DNS**: resolves `*.pixelstack.cloud` → laptop LAN IP, other domains via system DNS + 8.8.8.8 fallback
- **Sniffing**: enabled with `destOverride` for HTTP/TLS domain extraction
- **Config file**: `.xray/config.json`
- **Logs**: `.xray/xray.log`
