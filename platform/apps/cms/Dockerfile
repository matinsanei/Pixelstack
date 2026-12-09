ARG RUST_VERSION=1.93

FROM rust:${RUST_VERSION}-bookworm AS builder
WORKDIR /build

COPY Cargo.toml Cargo.lock ./
COPY src ./src

RUN cargo build --release \
    && cp target/release/cms-engine /cms-engine \
    && strip /cms-engine

FROM debian:bookworm-slim
RUN apt-get update -qq && apt-get install -y --no-install-recommends ca-certificates libssl3 && rm -rf /var/lib/apt/lists/*
COPY --from=builder /cms-engine /cms-engine

WORKDIR /app
EXPOSE 8088
ENTRYPOINT ["/cms-engine"]
