# Traefik Certificates (provisioned out of band)

No private key is tracked in this repository. Traefik, the realtime service and
TURN all read the wildcard certificate from this directory at runtime:

| File | Purpose |
|------|---------|
| `artemify-fullchain.pem` | Public certificate chain (tracked example; replace with your own) |
| `artemify-key.pem` | Private key — **never commit** |

## Provision

```sh
cp /path/to/fullchain.pem  traefik/certs/artemify-fullchain.pem
cp /path/to/privkey.pem    traefik/certs/artemify-key.pem
chmod 600 traefik/certs/artemify-key.pem
```

Override the file names with `RT_TLS_CERT_FILE` / `RT_TLS_KEY_FILE` for the
realtime and TURN services.

## Verify before deploying

```sh
./scripts/check-tls-certs.sh
```

The script fails when the key (or chain) is missing or empty. Run it from the
deployment pipeline before `docker compose up` so a deploy never silently
replaces healthy services with a Traefik that cannot load TLS.
