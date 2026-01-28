# Stage 1: Build
FROM rust:1.84-slim-bookworm AS builder

WORKDIR /usr/src/app
COPY . .

# Install build dependencies
RUN apt-get update && apt-get install -y pkg-config libssl-dev && rm -rf /var/lib/apt/lists/*

# Build workspace
RUN cargo build --release

# Stage 2: Runtime
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y libssl3 ca-certificates curl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy binaries
COPY --from=builder /usr/src/app/target/release/ops-api /usr/local/bin/ops-api
COPY --from=builder /usr/src/app/target/release/ops-cli /usr/local/bin/ops-cli

# Default port for API
EXPOSE 10101

CMD ["ops-api"]
