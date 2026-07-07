# PixelStart — Status Report

**Date:** 2026-07-07  
**Session:** PixelStart CLI + License System + Docker Distribution

---

## What We Built

### 1. Supabase Edge Function (`proxy-package`)
- **Location:** `pixelstart/supabase/functions/proxy-package/index.ts`
- **URL:** `https://qnuzhgozszftvvxsnaos.supabase.co/functions/v1/proxy-package`
- **Flow:** License → downloadToken → docker pull command
- **Tables:** `licenses`, `download_tokens`, `license_downloads`, `audit_logs`, `rate_limits`, `license_aggregates`
- **121 license keys** created and active

### 2. CLI (`pixelstart` npm package)
- **npm:** https://www.npmjs.com/package/pixelstart (v1.3.0)
- **Location:** `pixelstart-cli/`
- **Features:**
  - Auto-detect OS (Linux/Windows/macOS)
  - Auto-install missing prerequisites (Node.js, Docker, pnpm)
  - NDA acceptance flow
  - License validation → Docker pull
  - `init`, `pull`, `up`, `down`, `status`, `logs` commands

### 3. Security Measures
- **One-time download tokens** — 15 min expiry, single use
- **Rate limiting** — max 100 downloads/day per license
- **License status** — active/expired/revoked/trial
- **Download logging** — IP, user-agent, timestamp

---

## Current Problem: Docker Pull Fails on Client VM

### What works ✅
- License validation → ✅
- Download token generation → ✅
- Token exchange → ✅
- `docker login ghcr.io` → ✅ (works on dev machine)
- `docker pull` → ✅ (works on dev machine)

### What fails ❌
- **Docker pull fails on client's VM** — "denied" error
- The GitHub PAT token works from our dev machine but not from the client's VM

### Root Cause Analysis
1. **GHCR (GitHub Container Registry) is complicated:**
   - Classic PATs work but expose the token to the client
   - GitHub App installation tokens don't work with GHCR (returns "denied")
   - GHCR scoped tokens (from token exchange endpoint) don't work with `docker login`

2. **The fundamental issue:**
   - Docker needs a `username:password` to authenticate
   - There's no way to create temporary, scoped Docker credentials from a classic PAT
   - GitHub Apps can't generate GHCR-compatible tokens

3. **Possible VM-specific issues:**
   - Docker version mismatch
   - Network/proxy issues
   - `.docker/config.json` credential conflicts

---

## Recommended Solution: Switch to Docker Hub

**Docker Hub is the simplest alternative.** No complex auth, no GitHub Apps, no PATs.

### Option A: Public Image on Docker Hub (Free)
- Push `pixelstack-lite` to Docker Hub as a **public** image
- **No token needed at all** — anyone can pull
- License validation still required for the CLI flow
- Free for public images

### Option B: Private Image on Docker Hub (Paid)
- Docker Hub Pro: $9/month for private images
- Still simpler than GHCR

### Option C: Keep GHCR but Make Package Public
- Change `pixelstack-lite` visibility to `public` on GHCR
- No token needed for pulling
- License validation still required

### Steps to Switch to Docker Hub:
1. Create Docker Hub account (or use existing)
2. `docker login`
3. `docker tag pixelstack-lite:latest <username>/pixelstack-lite:latest`
4. `docker push <username>/pixelstack-lite:latest`
5. Update Edge Function `IMAGE_NAME` env var
6. Update CLI to pull from Docker Hub instead of GHCR

---

## Files Touched

| File | Status |
|------|--------|
| `pixelstart/supabase/functions/proxy-package/index.ts` | Deployed |
| `pixelstart/supabase/migrations/00002_download_tokens.sql` | Applied |
| `pixelstart-cli/src/modules/license.ts` | Updated |
| `pixelstart-cli/src/modules/init.ts` | Updated |
| `pixelstart-cli/src/modules/requirements.ts` | Updated (auto-install) |
| `pixelstart-cli/src/modules/nda.ts` | Updated (10 sections, colorful) |
| `pixelstart-cli/src/modules/logo.ts` | Updated (no frame) |
| `pixelstart-cli/src/modules/ui.ts` | Updated |
| `pixelstart-cli/src/index.ts` | Updated |
| `pixelstart-cli/package.json` | v1.3.0 |

---

## License Keys

- **Test license:** `TEST-LICENSE-12345`
- **Production licenses:** 121 keys in `pixelstart-cli/licenses.txt`
- **Format:** `PS-XXXXXXXX-XXXXXXXX-XXXXXXXX`
- **Limit:** 100 downloads/day per license

---

## What's NOT Done

1. **Docker image distribution** — needs a working registry solution
2. **GitHub App integration** — installed but GHCR doesn't accept installation tokens
3. **`.pem` file cleanup** — private key file still on dev machine
4. **`.npmrc` token** — still has auth token (should be rotated)
5. **GitHub token rotation** — old PAT (`ghp_PSafD5os...`) should be revoked
