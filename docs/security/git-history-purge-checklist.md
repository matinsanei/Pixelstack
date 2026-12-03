# Pre-Open-Source Secret Rotation & Git History Purge Checklist

Before changing repository visibility to Public, all previously tracked secret and backup files must be rotated and purged from git history.

## 1. Rotate Exposed Credentials
- TLS key/cert: `traefik/certs/artemify-key.pem`, `traefik/certs/artemify-fullchain.pem`
- Root RSA/private keys: `private_key.pem`, `rsa_private_key.pem`, `pixelstart-dl.2026-07-07.private-key.pem`
- Google OAuth clients: `client_secret_*.apps.googleusercontent.com.json`
- Env & K8s secrets: `database-infrastructure/.env`, `k8s/01-secrets.yaml`, `platform/.preship-key`
- Authelia users/secrets: `authelia/users_database.yml`

## 2. Purge From Git History (`git filter-repo`)

```sh
git filter-repo --invert-paths \
  --path private_key.pem \
  --path rsa_private_key.pem \
  --path pixelstart-dl.2026-07-07.private-key.pem \
  --path traefik/certs/artemify-key.pem \
  --path traefik/certs/artemify-fullchain.pem \
  --path client_secret_1043528477214-b2v9l18s2h95d0aup6f4rtsg7pfsts1s.apps.googleusercontent.com.json \
  --path client_secret_1043528477214-tq48advpaoh55gii5h9t7ld8f0uukgsr.apps.googleusercontent.com.json \
  --path database-infrastructure/.env \
  --path k8s/01-secrets.yaml \
  --path k8s/cluster-backup-20260210-204204.yaml \
  --path k8s/cluster-restore-cleaned.yaml \
  --path platform/.preship-key
```
