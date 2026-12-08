//! realtime-server: chat over WebSocket + WebTransport (QUIC), in Rust.
//!
//! Topology:
//! ```text
//! browser ──WSS──▶ Traefik ──▶ :7001 (axum WS, protobuf/JSON frames)
//! browser ──WT───▶ UDP :7002 (QUIC/HTTP-3, streams + datagrams)
//!                                    │
//!                     ┌── Postgres (persist + replay fallback)
//!                     ├── Redis (outbox, presence, thread/inbox cache)
//!                     └── Redis pub/sub (rt:bus / rt:presence fan-out,
//!                                        rt:push offline-push relay to BFF)
//! ```
//!
//! Env:
//! - REALTIME_TICKET_SECRET (required) — HMAC secret shared with the BFF.
//! - SOCIAL_DATABASE_URL (required) — same Postgres the BFF writes.
//! - REDIS_URL (default redis://127.0.0.1:6379)
//! - SOCIAL_DB_POOL (default 8)
//! - RT_WS_ADDR (default 0.0.0.0:7001)
//! - RT_WT_ADDR (default 0.0.0.0:7002)
//! - RT_TLS_CERT / RT_TLS_KEY (optional — WT disabled without them)
//! - RT_HEALTH_ADDR (default 0.0.0.0:8081)
//! - RUST_LOG (default info)

mod hub;
mod limits;
mod session;
mod store;
mod ticket;
mod voice;
mod ws;
mod wt;

use axum::{extract::State, response::IntoResponse, routing::get, Router};
use futures::StreamExt;
use social_db::Db;
use std::net::SocketAddr;
use std::sync::Arc;
use tracing_subscriber::EnvFilter;

use crate::hub::Hub;
use crate::session::Ctx;
use crate::store::Store;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .init();

    let secret = std::env::var("REALTIME_TICKET_SECRET")
        .expect("REALTIME_TICKET_SECRET must be set (shared with custom-api)");
    let database_url = std::env::var("SOCIAL_DATABASE_URL")
        .expect("SOCIAL_DATABASE_URL must be set (postgres://...)");
    let redis_url =
        std::env::var("REDIS_URL").unwrap_or_else(|_| "redis://127.0.0.1:6379".into());
    let pool: u32 = std::env::var("SOCIAL_DB_POOL")
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(8);
    let ws_addr: SocketAddr = std::env::var("RT_WS_ADDR")
        .unwrap_or_else(|_| "0.0.0.0:7001".into())
        .parse()?;
    let wt_addr: SocketAddr = std::env::var("RT_WT_ADDR")
        .unwrap_or_else(|_| "0.0.0.0:7002".into())
        .parse()?;
    let health_addr = std::env::var("RT_HEALTH_ADDR").unwrap_or_else(|_| "0.0.0.0:8081".into());

    let db = Db::connect(&database_url, pool).await?;
    tracing::info!(pool, "database pool ready");
    let store = Store::connect(&redis_url).await?;
    store.ping().await?;
    tracing::info!("redis ready");

    let ctx = Arc::new(Ctx {
        hub: Hub::new(store),
        db,
        secret: secret.into_bytes(),
    });
    wt::set_ctx(ctx.clone());

    // Cross-instance fan-in: rt:bus (frames) + rt:presence (watchers).
    // rt:push is BFF-consumed; Rust never subscribes to it.
    {
        let client = redis::Client::open(redis_url.clone())?;
        let hub = ctx.hub.clone();
        tokio::spawn(async move {
            loop {
                if let Err(e) = bus_loop(&client, &hub).await {
                    tracing::warn!(error = %e, "bus subscriber dropped, reconnecting in 2s");
                    tokio::time::sleep(std::time::Duration::from_secs(2)).await;
                }
            }
        });
    }

    // WebTransport (QUIC) — optional, needs TLS identity.
    {
        let cert = std::env::var("RT_TLS_CERT").unwrap_or_default();
        let key = std::env::var("RT_TLS_KEY").unwrap_or_default();
        if cert.is_empty() || key.is_empty() {
            tracing::warn!("RT_TLS_CERT/KEY unset — WebTransport disabled, WebSocket only");
        } else {
            tokio::spawn(wt::serve(wt_addr, cert, key));
        }
    }

    let app = Router::new()
        .route("/ws", get(ws_handler))
        .route("/health", get(|| async { "ok" }))
        .route("/ready", get(ready_handler))
        .with_state(ctx);

    let listener = tokio::net::TcpListener::bind(&health_addr).await?;
    tracing::info!(%ws_addr, %wt_addr, %health_addr, "realtime-server up");

    // NOTE: single listener serves WS + health + ready. WS public path is
    // /ws; Traefik routes wss://rt.<domain>/ws here.
    let ws_listener = tokio::net::TcpListener::bind(ws_addr).await?;
    let ws_app = app.clone();
    tokio::select! {
        res = axum::serve(ws_listener, ws_app.into_make_service()) => {
            tracing::error!(?res, "ws server exited");
        }
        res = axum::serve(listener, app.into_make_service()) => {
            tracing::error!(?res, "health server exited");
        }
        _ = tokio::signal::ctrl_c() => {
            tracing::info!("shutting down");
        }
    }
    Ok(())
}

async fn ws_handler(
    ws: axum::extract::ws::WebSocketUpgrade,
    State(ctx): State<Arc<Ctx>>,
) -> impl IntoResponse {
    ws.on_upgrade(move |socket| async move {
        let mut t = ws::WsTransport::new(socket);
        session::run(&mut t, &ctx).await;
    })
}

async fn ready_handler(State(ctx): State<Arc<Ctx>>) -> impl IntoResponse {
    let redis_ok = ctx.store().ping().await.is_ok();
    let db_ok = ctx.db.ping().await.is_ok();
    if redis_ok && db_ok {
        (axum::http::StatusCode::OK, "ready")
    } else {
        (axum::http::StatusCode::SERVICE_UNAVAILABLE, "not ready")
    }
}

#[derive(serde::Deserialize)]
struct BusFrame {
    to: String,
    frame: social_proto::rt::ServerFrame,
}

#[derive(serde::Deserialize)]
struct BusPresence {
    user: String,
    username: String,
    online: bool,
}

async fn bus_loop(client: &redis::Client, hub: &Hub) -> Result<(), redis::RedisError> {
    let mut pubsub = client.get_async_pubsub().await?;
    pubsub.subscribe(crate::store::BUS_FRAMES).await?;
    pubsub.subscribe(crate::store::BUS_PRESENCE).await?;
    tracing::info!("bus subscriber ready (rt:bus, rt:presence)");
    let mut stream = pubsub.on_message();
    while let Some(msg) = stream.next().await {
        let channel: String = match msg.get_channel() {
            Ok(c) => c,
            Err(_) => continue,
        };
        let payload: String = match msg.get_payload() {
            Ok(p) => p,
            Err(_) => continue,
        };
        if channel == crate::store::BUS_FRAMES {
            if let Ok(bf) = serde_json::from_str::<BusFrame>(&payload) {
                if let Ok(to) = bf.to.parse::<uuid::Uuid>() {
                    hub.deliver_local(&to, &bf.frame);
                }
            }
        } else if channel == crate::store::BUS_PRESENCE {
            if let Ok(bp) = serde_json::from_str::<BusPresence>(&payload) {
                if let Ok(user) = bp.user.parse::<uuid::Uuid>() {
                    let frame = social_proto::rt::ServerFrame {
                        kind: Some(social_proto::rt::server_frame::Kind::PresenceEv(
                            social_proto::rt::PresenceEv {
                                user: bp.username,
                                online: bp.online,
                            },
                        )),
                    };
                    hub.deliver_presence_local(&user, &frame);
                }
            }
        }
    }
    Ok(())
}
