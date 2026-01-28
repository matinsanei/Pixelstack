# IgniteStack Operations Center Architecture

This system is designed as a high-performance management layer for the IgniteStack Enterprise ecosystem. It provides both a background service (API) for automated monitoring/auto-healing and a command-line interface (CLI) for engineers.

## Components

1. **`ops-core`**: The foundational crate. Defines traits like `OpsService` and shared data models for health, metrics, and events.
2. **`ops-api`**: The central brain. Built with Axum (Rust), it exposes REST and Prometheus metrics. It runs in the background within the `ops-center` container.
3. **`ops-monitoring`**: Contains the logic for health checks, resource monitoring, and event detection.
4. **`ops-cli`**: The developer interface. Allows querying the system status, running diagnostics, and manual healing commands.

## Features

- **Service Status**: Real-time health tracking of all IgniteStack components.
- **Diagnostics**: Specialized scripts and tools to pinpoint issues in Postgres, Redis, or Node.js services.
- **Auto-Healing**: (Planned) Logic to restart degraded services or clear caches when thresholds are met.
- **Performance Monitoring**: Integration with ClickHouse and Prometheus for deep insights.

## Usage

### CLI
Run commands via the helper script:
```bash
./ops.sh health
./ops.sh diagnose postgres
```

### API
The service runs on port `10101` inside the network.
- `GET /status`: Detailed system status.
- `GET /metrics`: Prometheus compatible metrics.
