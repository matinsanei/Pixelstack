# Git History Purge & Secret Rotation Checklist

Before making this repository public, all historical commits containing private keys, credentials, or database backups must be rewritten and all exposed secrets rotated.

## 1. Secrets to Rotate Immediately
- Wildcard TLS private key (`traefik/certs/artemify-key.pem`) — provision an untracked replacement certificate/key before deploying Traefik, realtime, and TURN services
- Kubernetes secrets (`k8s/01-secrets.yaml`, `k8s/.deploy-temp/`, `k8s/.deploy-local-temp/`)
- Authelia user database & static secrets (`authelia/users_database.yml`)
- PostgreSQL / Redis / MinIO / Saleor / JWT passwords and signing keys

## 2. Pre-Purge `.gitignore` Hardening
Ensure the root `.gitignore` ignores `.env`, `*.pem`, `private_key.pem`, `k8s/01-secrets.yaml`, `k8s/.deploy-temp/`, `k8s/.deploy-local-temp/`, and `database-infrastructure/pgbouncer/userlist.txt` before pushing new commits.

## 3. Purge Procedure (`git-filter-repo`)
Run on a fresh mirror clone after rotating credentials:

```sh
git filter-repo --invert-paths \
  --path traefik/certs/artemify-key.pem \
  --path k8s/01-secrets.yaml \
  --path k8s/.deploy-temp \
  --path k8s/.deploy-local-temp \
  --path authelia/users_database.yml \
  --path backups/postgres_backup_20251226_122241.sql \
  --path k8s-backup-20260208-051636.yaml
```

Force-push all branches and tags after verification:

```sh
git push --force --all
git push --force --tags
```
