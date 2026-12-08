# social-rust (SocialRead gRPC) — multi-stage.
# Runtime is busybox:glibc (~4MB) + the stripped release binary: total well
# under 100MB. (gcr distroless would be equivalent; unreachable from this
# network, same constraint as saleor-rust.)
#
# protoc is vendored via protoc-bin-vendored (build-dep of social-proto),
# so the builder needs NO protobuf-compiler / system protoc.
ARG RUST_VERSION=1.93

# ── Stage 1: build ─────────────────────────────────────────────────────
FROM rust:${RUST_VERSION}-bookworm AS builder
WORKDIR /build

# Layer cache: manifests first, then sources. Only build the server bins —
# loadgen is a local/dev tool and must never ship in the runtime image.
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
RUN cargo build --release -p social-server --bin social-server \
    && cargo build --release -p social-realtime --bin realtime-server \
    && cargo build --release -p pixelstack-plugin-guard --bin plugin-guard-server --features server \
    && strip target/release/social-server target/release/realtime-server \
             target/release/plugin-guard-server

# ── Stage 2: runtime ───────────────────────────────────────────────────
FROM busybox:glibc
# Rust gnu binaries need libgcc_s; busybox:glibc ships libc but not that.
COPY --from=builder /lib/x86_64-linux-gnu/libgcc_s.so.1 /lib/x86_64-linux-gnu/
COPY --from=builder /build/target/release/social-server /social-server
COPY --from=builder /build/target/release/realtime-server /realtime-server
COPY --from=builder /build/target/release/plugin-guard-server /plugin-guard

ENV GRPC_ADDR=0.0.0.0:50051 \
    WEB_ADDR=0.0.0.0:50052 \
    HEALTH_ADDR=0.0.0.0:8080 \
    PLUGIN_GUARD_PORT=3200 \
    RUST_LOG=info
# 50051 = gRPC (service-to-service), 50052 = gRPC-Web (browser via connect-es),
# 8080 = plain HTTP liveness for the Docker healthcheck.
# realtime-server (same image, entrypoint override in compose `realtime` svc):
# 7001 = WebSocket (wss://rt.<domain>/ws), 7002/udp = WebTransport (QUIC),
# 8081 = health/ready.
# plugin-guard-server (same image, entrypoint override in compose
# `plugin-guard` svc): 3200 = POST /scan (Artemis publish gate, internal only).
EXPOSE 50051 50052 8080 3200
ENTRYPOINT ["/social-server"]
