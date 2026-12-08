# Unified Monorepo CI/CD

All services and apps live in this monorepo and are validated by `.github/workflows/ci.yml` and `.github/workflows/release.yml`.

## Workflows
- **`ci.yml`**: Path-filtered checks for Rust (`saleor-rust`, `ar-cms`), Node/TypeScript (`platform/apps/*`), Android (`platform/apps/android`), Docker Compose validation, and a multi-node `kind` Kubernetes cluster simulation.
- **`release.yml`**: Tag-based (`v*`) container builds to `ghcr.io` and Android APK/AAB release artifacts.
