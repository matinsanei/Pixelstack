//! Minimal HTTP liveness endpoint for the Docker healthcheck.
//!
//! Deliberately dependency-free (just tokio TCP) — we only need a 200 for
//! `wget -q -O - http://localhost:8080/health` inside busybox. The real
//! readiness signal is the gRPC/tonic servers binding in `main`; this only
//! proves the process is alive and the event loop is pumping.

use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

/// Bind `addr` and answer every request with a fixed `200 OK` body.
/// Runs until the process exits; errors are logged, not fatal.
/// Takes an owned `String` so the future is `'static` (required by `tokio::spawn`).
pub async fn serve(addr: String) {
    let listener = match TcpListener::bind(&addr).await {
        Ok(l) => l,
        Err(e) => {
            tracing::error!(%addr, error = %e, "health endpoint failed to bind");
            return;
        }
    };
    tracing::info!(%addr, "health endpoint listening");

    loop {
        let (mut socket, _) = match listener.accept().await {
            Ok(s) => s,
            Err(e) => {
                tracing::warn!(error = %e, "health accept failed");
                continue;
            }
        };
        tokio::spawn(async move {
            // Read the request (we don't parse it — any request is a probe).
            let mut buf = [0u8; 1024];
            let _ = socket.read(&mut buf).await;
            let resp = b"HTTP/1.1 200 OK\r\ncontent-type: text/plain\r\ncontent-length: 2\r\nconnection: close\r\n\r\nok";
            let _ = socket.write_all(resp).await;
            let _ = socket.shutdown().await;
        });
    }
}
