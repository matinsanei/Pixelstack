ARG RUST_VERSION=1.93

FROM rust:${RUST_VERSION}-bookworm AS builder
WORKDIR /build

COPY Cargo.toml Cargo.lock ./
COPY src ./src

RUN cargo build --release \
    && cp target/release/cms-engine /cms-engine \
    && strip /cms-engine

FROM busybox:glibc
COPY --from=builder /lib/x86_64-linux-gnu/libgcc_s.so.1 /lib/x86_64-linux-gnu/
COPY --from=builder /cms-engine /cms-engine

WORKDIR /app
EXPOSE 8088
ENTRYPOINT ["/cms-engine"]
