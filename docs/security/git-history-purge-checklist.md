# Git History Purge & Secret Rotation Checklist

Before making this repository public, all historical commits containing private keys, credentials, or database backups must be rewritten and all exposed secrets rotated.

## 1. Secrets to Rotate Immediately
- Wildcard TLS private key (`traefik/certs/artemify-key.pem`) — provision an untracked replacement certificate/key before deploying Traefik, realtime, and TURN services
- Saleor RSA signing key (`private_key.pem` / `rsa_private_key.pem`) — generate a new keypair and distribute it as a runtime secret
- Google OAuth client secrets (`client_secret_*.apps.googleusercontent.com.json`)
- Kubernetes secrets (`k8s/01-secrets.yaml`, `k8s/.deploy-temp/`, `k8s/.deploy-local-temp/`) and cluster dumps (`k8s/cluster-backup-*.yaml`, `k8s/cluster-restore-cleaned.yaml`)
- Authelia user database & static secrets (`authelia/users_database.yml`)
- PostgreSQL / Redis / MinIO / Saleor / JWT passwords and signing keys
- Any credentials previously embedded as fallbacks in scripts (e.g. the old `POSTGRES_PASSWORD` fallback in `scripts/generate-saleor-token.mjs`)

## 2. Pre-Purge `.gitignore` Hardening
The root `.gitignore` now ignores `.env`/`.env.*` (except `*.env.example`), `*.pem` (except the public `traefik/certs/artemify-fullchain.pem`), `private_key.pem`, `k8s/01-secrets.yaml`, `k8s/.deploy-temp/`, `k8s/.deploy-local-temp/`, `database-infrastructure/.env`, `database-infrastructure/pgbouncer/userlist.txt`, and `authelia/users_database.yml`. Verify with:

```sh
git check-ignore -v .env k8s/01-secrets.yaml authelia/users_database.yml
```

## 3. Key Material Provisioning
The tracked TLS and RSA keys were removed. Before deploying:

```sh
# Wildcard TLS (Traefik, realtime, TURN)
cp /path/to/fullchain.pem traefik/certs/artemify-fullchain.pem
cp /path/to/privkey.pem   traefik/certs/artemify-key.pem
./scripts/check-tls-certs.sh

# Saleor RSA signing key (mounted at /app/private_key.pem)
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out private_key.pem
chmod 600 private_key.pem
```

Both keys are git-ignored and must be supplied by the deployment environment (or a Kubernetes Secret), not by the repository.

## 4. Purge Procedure (`git-filter-repo`)
Run on a fresh mirror clone after rotating credentials:

```sh
git filter-repo --invert-paths \
  --path traefik/certs/artemify-key.pem \
  --path k8s/01-secrets.yaml \
  --path k8s/.deploy-temp \
  --path k8s/.deploy-local-temp \
  --path database-infrastructure/.env \
  --path authelia/users_database.yml \
  --path private_key.pem \
  --path rsa_private_key.pem \
  --path pixelstart-dl.2026-07-07.private-key.pem \
  --path-glob 'client_secret_*.json' \
  --path k8s/cluster-backup-20260210-204204.yaml \
  --path k8s/cluster-restore-cleaned.yaml \
  --path backups/postgres_backup_20251226_122241.sql \
  --path k8s-backup-20260208-051636.yaml
```

After the rewrite, confirm no credential-bearing paths remain:

```sh
git log --all --name-only --pretty=format: | sort -u | \
  grep -E '(^|/)(\.env$|01-secrets\.yaml$|users_database\.yml$|artemify-key\.pem$|private_key\.pem$|rsa_private_key\.pem$|client_secret_.*\.json$|cluster-(backup|restore).*\.yaml$)'
```

The command must print nothing before publishing.

Force-push all branches and tags after verification:

```sh
git push --force --all
git push --force --tags
```
