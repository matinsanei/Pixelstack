# Saleor ↔ saleor-rust GraphQL parity harness (Phase 1)

Local-only. Runs a real subset of **upstream Saleor 3.23.56 pytest tests**
against the local `saleor-rust` HTTP server. Upstream test files are never
modified; every piece of glue lives in this folder.

## What it proves

Upstream tests already assert exact GraphQL responses (`get_graphql_content`
fails when `errors` is present) and compare them with Django model rows. This
harness makes those same assertions run against `saleor-rust`:

- pytest fixtures create rows with the Django ORM in the **shared** database.
- `plugin.py` marks every test `django_db(transaction=True)`, so the rows are
  committed and the separate Rust process can see them.
- `ApiClient.post_graphql` / `post_multipart` are replaced with real HTTP
  calls to `http://127.0.0.1:8010/graphql/`, with the same `Authorization`
  header (`JWT <token>` for users, `Bearer <token>` for apps).
- JWT signing uses the RSA key embedded in `saleor/tests/settings.py`; the
  Rust server gets the same key through `RSA_PRIVATE_KEY`.

Tests that cannot run over HTTP are skipped with an explicit reason
(`uses monkeypatch`, `uses unittest.mock.patch`, `uses freezegun`,
`calls resolvers in-process`, `asserts Django commit callbacks`,
`asserts in-process error logging`, `e2e test`).

## One-time setup

1. **Shared database** (a copy of the Saleor schema, isolated from the running
   stack's data):

   ```bash
   # Source: a Postgres that already holds the Saleor schema (Django migrations).
   docker exec pixelstack_saleor_db pg_dump -U saleor --schema-only --no-owner \
     --no-privileges -d saleor_shop2 > /tmp/parity_schema.sql
   docker exec pixelstack_saleor_db pg_dump -U saleor --data-only --no-owner \
     --no-privileges -t django_migrations -d saleor_shop2 > /tmp/parity_migrations.sql

   docker exec pixelstack_postgres_primary psql -U pixelstack -d postgres \
     -c "CREATE DATABASE saleor_parity OWNER pixelstack"
   docker exec -i pixelstack_postgres_primary psql -U pixelstack -d saleor_parity \
     -v ON_ERROR_STOP=1 < /tmp/parity_schema.sql
   docker exec -i pixelstack_postgres_primary psql -U pixelstack -d saleor_parity \
     -v ON_ERROR_STOP=1 < /tmp/parity_migrations.sql
   ```

   Alternative from an empty database (slower, no stack needed):

   ```bash
   DATABASE_URL=postgres://user:pass@127.0.0.1:5432/saleor_parity \
     uv run --no-sync manage.py migrate
   ```

   `django_migrations` rows matter: without them pytest-django replays every
   migration and fails on existing tables.

2. **Python environment** in the upstream checkout:

   ```bash
   cd /tmp/scratchpad/saleor-upstream
   uv sync --frozen        # needs uv >= 0.13 (uv self update)
   ```

3. **RSA key**: the harness uses the test key already hardcoded in
   `saleor/tests/settings.py`.

   ```bash
   python3 - <<'EOF'
   import re
   s = open('saleor/tests/settings.py').read()
   m = re.search(r'RSA_PRIVATE_KEY = """(-----BEGIN RSA PRIVATE KEY-----.*?-----END RSA PRIVATE KEY-----)"""', s, re.S)
   open('/tmp/test_jwt_key.pem', 'w').write(m.group(1) + "\n")
   EOF
   # saleor-rust reads the private key as PKCS#8; Django's test key is PKCS#1.
   openssl pkcs8 -topk8 -nocrypt -in /tmp/test_jwt_key.pem -out /tmp/test_jwt_key_pkcs8.pem
   openssl rsa -in /tmp/test_jwt_key.pem -pubout -out /tmp/test_jwt_pub.pem
   ```

4. **Rust server** on the shared database, port 8010:

   ```bash
   cd saleor-rust
   RUSTIFY_DATABASE_URL='postgres://pixelstack:changeme_postgres_password@127.0.0.1:5432/saleor_parity' \
   RUSTIFY_GRAPHQL_ADDR=127.0.0.1:8010 \
   RUSTIFY_ADDR=127.0.0.1:50151 \
   RUSTIFY_METRICS_ADDR=127.0.0.1:9010 \
   RSA_PRIVATE_KEY="$(cat /tmp/test_jwt_key_pkcs8.pem)" \
   RSA_PUBLIC_KEY="$(cat /tmp/test_jwt_pub.pem)" \
   ./target/debug/saleor-rustify
   ```

   Check: `curl -s -X POST http://127.0.0.1:8010/graphql/ -H 'Content-Type: application/json' -d '{"query":"{ shop { name } }"}'`

## Run

```bash
# Smallest end-to-end proof
./tests/parity_harness/run_phase1.sh saleor/graphql/product/tests/mutations/test_product_create.py

# Whole mutations folder
./tests/parity_harness/run_phase1.sh saleor/graphql/product/tests/mutations/

# Machine-readable summary
RUST_PARITY_URL=http://127.0.0.1:8010/graphql/ ./tests/parity_harness/run_phase1.sh <target> --junitxml=/tmp/parity.xml
```

Environment knobs: `RUST_PARITY_URL`, `RUST_PARITY_DB`, `PARITY_DB_URL`,
`SALEOR_UPSTREAM_DIR`, `RUST_PARITY_AUTH_PREFIX` (default `JWT`, the scheme
upstream tests send; set `Bearer` only to step past the known
`Authorization: JWT` gap in saleor-rust).

Results of the first real run are in `PHASE1_REPORT.md`.

## Known limits (honest list)

- Serial only (`-n0`): `transaction=True` flushes tables between tests, so the
  Rust process sees one consistent state.
- Skips are counted and listed with reasons; they are not passes.
- Webhook/Celery side effects, `monkeypatch`, `freezegun` and in-process
  resolver tests are out of scope for Phase 1.
