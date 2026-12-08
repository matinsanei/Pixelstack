//! SocialRead gRPC service + gRPC-Web edge.
//!
//! One binary serves both: real gRPC for service-to-service (Custom API)
//! on `GRPC_ADDR`, and gRPC-Web for the browser on `WEB_ADDR`. gRPC-Web runs
//! over HTTP/1.1 — no Envoy, no HTTP/2 dependency on the client path, which
//! is the whole point for flaky Iranian middleboxes.

mod auth;
mod health;
mod mapping;
mod service;

use std::net::SocketAddr;
use tracing_subscriber::EnvFilter;
use tonic::service::Interceptor;
use tonic::{Request, Status};

use social_proto::v1::social_read_server::SocialReadServer;

use crate::auth::authenticate_request;
use crate::service::SocialReadService;

/// Auth interceptor: verifies the Authorization header (HS256 JWT, same
/// secret as the BFF) and injects users.id into request extensions.
/// Attachment semantics (fail-closed):
/// - no header      → anonymous (None) — PRIVATE RPCs self-enforce auth;
/// - invalid token  → 401 (never silently downgraded to anonymous).
#[derive(Clone)]
struct AuthInterceptor;

impl Interceptor for AuthInterceptor {
    fn call(&mut self, req: Request<()>) -> Result<Request<()>, Status> {
        let user_id = authenticate_request(&req)?;
        if let Some(user_id) = user_id {
            let mut req = req;
            req.extensions_mut().insert(user_id);
            return Ok(req);
        }
        Ok(req)
    }
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .init();

    let database_url = std::env::var("SOCIAL_DATABASE_URL")
        .expect("SOCIAL_DATABASE_URL must be set (postgres://...)");
    let max_conn: u32 = std::env::var("SOCIAL_DB_POOL")
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(16);

    let db = social_db::Db::connect(&database_url, max_conn).await?;
    tracing::info!(max_conn, "database pool ready");

    let service = SocialReadService::new(db);

    // gRPC (service-to-service) — HTTP/2, real tonic.
    let grpc_addr: SocketAddr = std::env::var("GRPC_ADDR")
        .unwrap_or_else(|_| "0.0.0.0:50051".into())
        .parse()?;

    // gRPC-Web (browser) — HTTP/1.1, tonic-web. Connect-es hits this.
    let web_addr: SocketAddr = std::env::var("WEB_ADDR")
        .unwrap_or_else(|_| "0.0.0.0:50052".into())
        .parse()?;

    // Plain HTTP liveness endpoint for the Docker healthcheck (busybox wget).
    let health_addr = std::env::var("HEALTH_ADDR")
        .unwrap_or_else(|_| "0.0.0.0:8080".into());

    // tonic 0.12 generated servers take interceptors via with_interceptor
    // (returns InterceptedService, which add_service accepts normally).
    let grpc_svc = SocialReadServer::with_interceptor(service.clone(), AuthInterceptor);
    let web_svc = SocialReadServer::with_interceptor(service.clone(), AuthInterceptor);

    tracing::info!(%grpc_addr, "gRPC listening");
    tracing::info!(%web_addr, "gRPC-Web listening");

    let health_handle = tokio::spawn(health::serve(health_addr));

    tokio::select! {
        res = tonic::transport::Server::builder()
            .add_service(grpc_svc)
            .serve(grpc_addr) => res?,
        res = tonic::transport::Server::builder()
            .add_service(tonic_web::enable(web_svc))
            .serve(web_addr) => res?,
        _ = health_handle => {},
        _ = tokio::signal::ctrl_c() => {
            tracing::info!("shutting down");
        }
    }

    Ok(())
}
