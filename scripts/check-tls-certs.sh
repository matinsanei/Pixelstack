#!/usr/bin/env bash
# Fail fast if untracked key material required by the Compose stack is missing:
# - TLS chain/key for Traefik, realtime and TURN
# - Saleor RSA signing key mounted at /app/private_key.pem
# Intended to run before `docker compose up -d` in deployments.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
certs_dir="${repo_root}/traefik/certs"
cert_file="${RT_TLS_CERT_FILE:-artemify-fullchain.pem}"
key_file="${RT_TLS_KEY_FILE:-artemify-key.pem}"
rsa_key="${SALEOR_RSA_KEY_PATH:-${repo_root}/private_key.pem}"

status=0

check_file() {
  local path="$1" label="$2"
  if [ ! -s "$path" ]; then
    echo "ERROR: ${label} missing or empty: ${path}" >&2
    status=1
  fi
}

check_file "${certs_dir}/${cert_file}" "TLS certificate chain"
check_file "${certs_dir}/${key_file}" "TLS private key"
check_file "${rsa_key}" "Saleor RSA signing key"

for key_path in "${certs_dir}/${key_file}" "${rsa_key}"; do
  if [ -s "$key_path" ] && ! openssl pkey -in "$key_path" -noout >/dev/null 2>&1; then
    echo "ERROR: ${key_path} is not a valid private key" >&2
    status=1
  fi
done

if [ "$status" -eq 0 ]; then
  echo "Key material OK: ${certs_dir}/${cert_file}, ${certs_dir}/${key_file}, ${rsa_key}"
fi
exit "$status"
