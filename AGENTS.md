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
## Saleor Version Pin & Parity Rules (MANDATORY)

- **Pinned Upstream Version**: `saleor-rust` MUST remain 100% compatible with **Saleor `3.23.56`** and **Saleor Dashboard `fa-3.23.33`** (`ghcr.io/matinsanei/saleor-dashboard:fa-3.23.33`). Never upgrade the Dashboard or upstream test clone without pinning and verifying both together.
- **Zero-Compromise Dual-Track Parity Policy (MANDATORY)**:
  - `saleor-rust` MUST remain **simultaneously compatible with BOTH**:
    1. **PixelStack / Node.js main backend** (custom payment orchestrator, auth lifecycle, and storefront integrations).
    2. **Upstream Saleor `3.23.56` full test suite** — including **payment**, **checkout**, **order**, **auth/account**, **core dashboard & operations**, and **`tests/e2e/`** (pure HTTP black-box flows).
  - Do NOT treat payment or auth tests as out-of-scope or skip them; implement clean dual-track compatibility (preserving PixelStack's Node.js backend integration AND passing upstream Saleor's contracts at the same time).
  - **Orders** (`graphql/order`) & **Checkout** (`graphql/checkout`) — including strict atomic/concurrent transaction handling at every step.
  - **Core Dashboard & Operations**: `graphql/product`, `graphql/warehouse`, `graphql/discount`, `graphql/shipping`, `graphql/channel`, `graphql/tax`, `graphql/page`, `graphql/giftcard`, `graphql/app`, `graphql/invoice`, `graphql/csv`, `graphql/thumbnail`, `graphql/shop` (site settings), permissions (inside `graphql/account`), **`graphql/payment`**, **`graphql/account`**, and **`tests/e2e/`**.
- See [CLAUDE.md](./CLAUDE.md) for full service architecture, PgBouncer transaction rules, and operational runbooks.
