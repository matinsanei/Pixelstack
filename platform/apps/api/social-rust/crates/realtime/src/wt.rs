//! WebTransport transport adapter (primary for capable clients).
//!
//! Why WT wins on flaky mobile networks where plain WebSocket suffers:
//! - **Connection migration**: WiFi→4G / IP change keeps the session alive.
//!   No reconnect, no replay, no presence flicker — QUIC handles it.
//! - **0-RTT resumption**: reconnects skip the handshake when the network
//!   actually drops (tunnels, elevators, dead zones).
//! - **Datagrams**: typing / heartbeat / presence / read-receipts skip
//!   retransmit delay entirely — a lost typing ping is simply skipped,
//!   never head-of-line-blocks messages behind it.
//! - **Independent streams**: each bi-stream is flow-controlled alone.
//!
//! Framing: bi-stream carries `u32 BE length + protobuf` frames in both
//! directions (reliable: connect, send, history, msg, ack). Datagrams carry
//! raw protobuf frames (unreliable: typing, heartbeat in; typing/presence/
//! read/pong out). The session core is identical — only this adapter
//! differs from the WebSocket one.

use async_trait::async_trait;
use bytes::Bytes;
use std::net::SocketAddr;
use tokio::sync::{mpsc, Mutex};
use wtransport::{Endpoint, Identity, ServerConfig};

use crate::session::{Inbound, Transport};

/// Datagrams stay small (single MTU): anything bigger rides the stream.
const MAX_DATAGRAM_BYTES: usize = 1100;

pub struct WtTransport {
    conn: wtransport::Connection,
    send: Mutex<wtransport::SendStream>,
    inbound: mpsc::Receiver<Inbound>,
}

impl WtTransport {
    /// Spawns the stream-reader and datagram-reader pumps; both feed one
    /// mpsc so `recv()` never holds conflicting borrows.
    pub fn new(
        conn: wtransport::Connection,
        send: wtransport::SendStream,
        mut recv: wtransport::RecvStream,
    ) -> Self {
        let (tx, inbound) = mpsc::channel::<Inbound>(64);
        // Reliable bi-stream pump (length-prefixed frames).
        {
            let tx = tx.clone();
            tokio::spawn(async move {
                let mut len_buf = [0u8; 4];
                loop {
                    if recv.read_exact(&mut len_buf).await.is_err() {
                        break;
                    }
                    let len = u32::from_be_bytes(len_buf) as usize;
                    if len == 0 || len > 256 * 1024 {
                        break;
                    }
                    let mut buf = vec![0u8; len];
                    if recv.read_exact(&mut buf).await.is_err() {
                        break;
                    }
                    if tx.send(Inbound::Binary(buf)).await.is_err() {
                        break;
                    }
                }
            });
        }
        // Unreliable datagram pump.
        {
            let conn = conn.clone();
            tokio::spawn(async move {
                loop {
                    match conn.receive_datagram().await {
                        Ok(d) => {
                            if tx.send(Inbound::Binary(d.payload().to_vec())).await.is_err() {
                                break;
                            }
                        }
                        Err(_) => break,
                    }
                }
            });
        }
        Self {
            conn,
            send: Mutex::new(send),
            inbound,
        }
    }
}

#[async_trait]
impl Transport for WtTransport {
    async fn recv(&mut self) -> Option<Inbound> {
        self.inbound.recv().await
    }

    async fn send(&mut self, bytes: Bytes, prefer_unreliable: bool) -> Result<(), String> {
        if prefer_unreliable && bytes.len() <= MAX_DATAGRAM_BYTES {
            // Best-effort: a dropped datagram is re-derived (replay /
            // re-heartbeat), never fatal. Fall through to the stream only
            // when the stack refuses it.
            if self.conn.send_datagram(bytes.clone()).is_ok() {
                return Ok(());
            }
        }
        let mut send = self.send.lock().await;
        let len = (bytes.len() as u32).to_be_bytes();
        send.write_all(&len).await.map_err(|e| e.to_string())?;
        send.write_all(&bytes).await.map_err(|e| e.to_string())?;
        Ok(())
    }
}

/// Serve WebTransport sessions forever. Missing/invalid TLS identity
/// disables the listener with a warning — WS keeps serving alone.
/// (QUIC mandates TLS; there is no safe plaintext fallback.)
pub async fn serve(addr: SocketAddr, cert: String, key: String) {
    let identity = match Identity::load_pemfiles(&cert, &key).await {
        Ok(id) => id,
        Err(e) => {
            tracing::warn!(%addr, error = %e, "WebTransport disabled: bad TLS identity");
            return;
        }
    };
    let config = ServerConfig::builder()
        .with_bind_address(addr)
        .with_identity(identity)
        .build();
    let endpoint = match Endpoint::server(config) {
        Ok(ep) => ep,
        Err(e) => {
            tracing::warn!(%addr, error = %e, "WebTransport disabled: bind failed");
            return;
        }
    };
    tracing::info!(%addr, "WebTransport listening (QUIC/HTTP-3)");
    loop {
        let incoming = endpoint.accept().await;
        tokio::spawn(async move {
            let request = match incoming.await {
                Ok(r) => r,
                Err(e) => {
                    tracing::debug!(error = %e, "WT incoming failed");
                    return;
                }
            };
            let conn = match request.accept().await {
                Ok(c) => c,
                Err(e) => {
                    tracing::debug!(error = %e, "WT accept failed");
                    return;
                }
            };
            // One bi-stream per session: client opens, server accepts.
            // (Datagrams flow alongside without any stream.)
            let (send, recv) = match conn.accept_bi().await {
                Ok(s) => s,
                Err(e) => {
                    tracing::debug!(error = %e, "WT accept_bi failed");
                    return;
                }
            };
            let ctx = match WT_CTX.get() {
                Some(c) => c.clone(),
                None => return,
            };
            let mut t = WtTransport::new(conn, send, recv);
            crate::session::run(&mut t, &ctx).await;
        });
    }
}

use std::sync::OnceLock;
use crate::session::Ctx;
use std::sync::Arc;

/// Process-wide session context for WT tasks (axum handlers get theirs
/// via router state; WT tasks are spawned from a bare loop).
static WT_CTX: OnceLock<Arc<Ctx>> = OnceLock::new();

pub fn set_ctx(ctx: Arc<Ctx>) {
    let _ = WT_CTX.set(ctx);
}
