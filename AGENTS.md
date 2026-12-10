# AGENTS.md

Operational rules for all AI coding agents working in **PixelStack Enterprise** (`matinsanei/Pixelstack`).

## Git Workflow & Code Review Rules (MANDATORY)

1. **NEVER push directly to `main`**: Direct pushes to `main` are strictly prohibited.
2. **Pull Request Required**: Create a dedicated branch (`feat/...`, `fix/...`, `security/...`, `chore/...`), push it, and open a Pull Request targeting `main`.
3. **Always Trigger CodeRabbit (`@coderabbitai review`)**: After opening a Pull Request, post a PR comment containing `@coderabbitai review` on its own line so CodeRabbit (`https://app.coderabbit.ai/`) reviews the changes.
4. **Resolve Findings Before Merge**: Wait for CodeRabbit review + all GitHub Actions CI & Security Scan checks to pass, address all valid findings, and only then merge into `main`.

## Security & Hygiene Rules

- Never commit real credentials, private keys (`*.pem`, `*.key`), `.env` files, or cluster Secret dumps (`k8s/cluster-*`).
- In the root `docker-compose.yml` stack, object storage uses **RustFS** (`rustfs-1..4`, `rustfs-lb`, `pixelstack_rustfs_setup`), not MinIO.
- See [CLAUDE.md](./CLAUDE.md) for full service architecture, PgBouncer transaction rules, and operational runbooks.
