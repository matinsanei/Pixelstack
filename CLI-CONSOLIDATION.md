# PixelStack CLI Consolidation

## Canonical Entry Point

Use `./pixelstack` as the single platform CLI.

```bash
./pixelstack help
./pixelstack up
./pixelstack logs custom-api
./pixelstack compose config
./pixelstack security validate
./pixelstack k8s status
./pixelstack doctor
```

Install it globally with:

```bash
./install-cli.sh
```

## Integrated Command Areas

| Area | Canonical command | Backing implementation |
| --- | --- | --- |
| Docker Compose lifecycle | `pixelstack up/down/restart/status/logs/compose` | `lib/commands/core.sh` |
| Security | `pixelstack security ...` | `lib/commands/security.sh`, `security/*` |
| Kubernetes | `pixelstack k8s ...` | `k8s/pixelstack.sh` |
| Database operations | `pixelstack database ...` | `lib/commands/database.sh` |
| Backups | `pixelstack backup ...` | `lib/commands/backup.sh` |
| SSL | `pixelstack ssl ...` | `lib/commands/ssl.sh` |
| Strapi | `pixelstack strapi ...` | `lib/commands/strapi.sh` |
| Utilities/resources | `pixelstack utils ...`, `pixelstack resources ...` | `lib/commands/utils.sh` |
| Enterprise readiness | `pixelstack doctor`, `pixelstack version` | `pixelstack`, `lib/commands/utils.sh` |

## Keep

- `pixelstack`: canonical root CLI.
- `lib/commands/*.sh`: modular command implementations for the root CLI.
- `k8s/pixelstack.sh`: Kubernetes-specific implementation, now called through `pixelstack k8s`.
- `security/*.sh`: operational scripts called directly only for host-level privileged setup, and exposed through `pixelstack security` where safe.
- `install-cli.sh` and `setup-aliases.sh`: global launcher and shell shortcuts for the canonical CLI.

## Legacy / Compatibility

- `ignite.sh`: compatibility wrapper that forwards to `pixelstack`.
- `ignite-cli.sh`: compatibility wrapper that forwards to `pixelstack`.
- `archive/*`: historical scripts. Do not use for day-to-day operations.
- `k8s/archive/*`: historical Kubernetes scripts. Prefer `pixelstack k8s ...`.

## Utility Scripts

These are not platform CLIs; keep them as task-specific tools unless their workflows become frequent enough to promote into `lib/commands`:

- `scripts/*.sh`: maintenance, cleanup, rename, CI/CD, GHCR helpers.
- `database-infrastructure/*.sh`: database-stack helper scripts.
- `performance/benchmark.sh`: benchmark runner.
- `rust-gateway/*.sh`: Rust gateway/license helpers.
- `test-*.sh`, `test-plugins/*.sh`: local verification helpers.

## Rule Going Forward

New operator-facing commands should be added under `lib/commands/<area>.sh` and exposed from `./pixelstack`. Standalone scripts should either be low-level implementation details or temporary migration tools.
