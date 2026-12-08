# deploy-from-ghcr.sh — Offline GHCR → Server Deployer

Deploy Docker images to a production server that **cannot reach ghcr.io**
(e.g. private packages, blocked network). The script pulls images on the
local machine (which must have GHCR access), compresses them, ships them
over SSH with a **resumable** transfer, loads them remotely, and recreates
the compose services — all idempotent and safe to re-run.

## Quick start

```bash
# Fully interactive — asks everything:
./scripts/deploy-from-ghcr.sh

# Fully automated:
GHCR_DEPLOY_PASSWORD='...' ./scripts/deploy-from-ghcr.sh --yes \
  --remote pixelstack-platform \
  --tag main-d402614 \
  --services "custom-api web-frontend" \
  --host 158.255.74.54 --user root --path /home/matin/PixelStack-Enterprise
```

## How it decides WHAT to pull

1. Runs `git remote -v` in the repo root. You pick one of the remotes
   (or pass `--remote <name>`).
2. The remote URL is parsed into `owner/repo` and lowercased, giving the
   GHCR registry: `https://github.com/pixelstack-labs/pixelstack-platform.git`
   → `ghcr.io/pixelstack-labs/pixelstack-platform`.
3. Default image tag follows this project's CI convention
   `<branch>-<short-sha>`, e.g. `main-d402614`. Override with `--tag`.
4. Images = `<registry>/<service>:<tag>` for each service in
   `--services` (quote multiple values: `"custom-api web-frontend"`).

## What it does, step by step

| Step | Action | Resume behavior |
|------|--------|-----------------|
| Pull | `docker pull` locally | Skipped if image already exists locally (`--force` re-pulls) |
| Compress | `docker save \| gzip` → `/tmp/ghcr-deploy/<img>.tar.gz` | Skipped if a `.done` marker exists; otherwise rebuilt from scratch |
| Transfer | `rsync -P --partial --append-verify --inplace` → `/root/imports/` on server | Resumes mid-file from where it stopped; live % progress shown |
| Load | `gunzip -c ... \| docker load` on server | Cheap; always runs |
| Retag | `docker tag <new-image> <tag-currently-used-by-container>` | See "Retag trick" below |
| Recreate | `cd <path> && docker compose up -d <services>` | Idempotent |
| Health | Prints `docker ps` table + per-service healthcheck status | — |

### The retag trick (no docker-compose.yml edits)

Production compose files often pin an older registry/tag, e.g.
`image: ghcr.io/soroosh-assa/pixel-cicd/custom-api:latest`. Instead of
editing compose on the server, the script reads the exact image name the
running container uses:

```bash
docker ps --filter label=com.docker.compose.service=custom-api --format '{{.Image}}'
# → ghcr.io/soroosh-assa/pixel-cicd/custom-api:latest
```

and retags the freshly loaded image under that same name before running
`docker compose up -d`. Rollback = retag the previous image back and
`up -d` again. Old images are never deleted automatically.

## Interrupted? Just run it again

Every step is detected and skipped when already done:

- pulled images exist locally → pull skipped
- `.tar.gz.done` marker present → compression skipped
- rsync resumes the partial file byte-for-byte
- load/retag/up are naturally idempotent

Use `--force` only when you deliberately want everything redone.

## Flags & environment

| Flag / Env | Purpose |
|---|---|
| `--yes` | Skip confirmation prompts (credentials still required) |
| `--force` | Re-pull and re-compress even if cached |
| `--remote <name>` | Git remote used to infer the registry |
| `--tag <tag>` | Image tag (default `branch-shortsha`) |
| `--services "<a b>"` | Space-separated service list — **must be quoted** |
| `--host/--user/--path` | Server SSH host, user, and compose directory |
| `GHCR_DEPLOY_PASSWORD` | SSH password via env (avoids interactive prompt) |

Non-secret defaults (last chosen remote/host/user/path/services) persist
in `~/.ghcr-deploy.conf` (chmod 600). **The password is never stored.**

## Requirements (local machine)

`docker`, `rsync`, `sshpass`, `git`. The local machine needs a working
`docker login ghcr.io` for the private packages; the server needs none.

## Known limitations

- Multi-value `--services` must be quoted, otherwise extra words are
  rejected as unknown arguments.
- The server-side health check relies on compose labels; services without
  a Docker healthcheck are reported as such rather than failing.
- Password-based SSH only (no key auth path yet). If you switch the server
  to SSH keys, replace `sshpass` usage in `run_ssh()`/rsync accordingly.
