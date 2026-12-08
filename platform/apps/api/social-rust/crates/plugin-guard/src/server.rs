//! plugin-guard HTTP server — lightweight axum service (port 3200).
//!
//! Artemis API calls `POST /scan` (JSON body `{ "code": "..." }`) and gets back
//! the full `ScanReport`. The service is stateless and intentionally tiny;
//! it lives in the same Docker network as `artemis-api` and is never exposed
//! to the public internet (Traefik rules block `:3200`).
//!
//! Build:
//! ```bash
//! cargo build -p pixelstack-plugin-guard --bin plugin-guard-server --release --features server
//! ```

#![cfg(feature = "server")]

use axum::{
    Json,
    Router,
    extract::State,
    http::StatusCode,
    routing::{get, post},
};
use serde::{Deserialize, Serialize};
use tower_http::cors::CorsLayer;
use tracing::{info, warn};
use std::sync::Arc;

// ── request / response ────────────────────────────────────────────────────────

#[derive(Debug, Deserialize)]
struct ScanRequest {
    /// Raw JS source of the Artemis feed plugin.
    code: String,
    /// Optional plugin slug for logging context.
    slug: Option<String>,
}

#[derive(Debug, Serialize)]
struct ScanResponse {
    success: bool,
    approved: bool,
    report: plugin_guard::ScanReport,
}

// ── app state ─────────────────────────────────────────────────────────────────

#[derive(Clone)]
struct AppState {
    _version: Arc<str>,
}

// ── handlers ──────────────────────────────────────────────────────────────────

async fn health() -> (StatusCode, &'static str) {
    (StatusCode::OK, "plugin-guard ok")
}

async fn scan_handler(
    State(_state): State<AppState>,
    Json(req): Json<ScanRequest>,
) -> (StatusCode, Json<ScanResponse>) {
    let slug = req.slug.as_deref().unwrap_or("unknown");

    if req.code.is_empty() {
        warn!(slug, "scan request with empty code");
        let report = plugin_guard::scan("");
        return (
            StatusCode::BAD_REQUEST,
            Json(ScanResponse { success: false, approved: false, report }),
        );
    }

    info!(slug, bytes = req.code.len(), "scanning plugin");
    let report = plugin_guard::scan(&req.code);

    let status = if report.is_approved() {
        StatusCode::OK
    } else {
        // 422 Unprocessable Entity — the syntax is fine, but policy rejects it
        StatusCode::UNPROCESSABLE_ENTITY
    };

    let approved = report.is_approved();
    if !approved {
        warn!(
            slug,
            score = report.score,
            violations = report.violations.len(),
            "plugin BLOCKED by guard"
        );
    }

    (status, Json(ScanResponse { success: true, approved, report }))
}

// ── main ──────────────────────────────────────────────────────────────────────

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            std::env::var("RUST_LOG")
                .unwrap_or_else(|_| "info,plugin_guard=debug".into()),
        )
        .init();

    let port: u16 = std::env::var("PLUGIN_GUARD_PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(3200);

    let state = AppState {
        _version: env!("CARGO_PKG_VERSION").into(),
    };

    let cors = CorsLayer::new()
        .allow_origin(tower_http::cors::Any)
        .allow_headers(tower_http::cors::Any)
        .allow_methods([axum::http::Method::GET, axum::http::Method::POST]);

    let app = Router::new()
        .route("/health", get(health))
        .route("/scan", post(scan_handler))
        .layer(cors)
        .with_state(state);

    let addr = format!("0.0.0.0:{port}");
    info!("plugin-guard listening on {addr}");

    let listener = tokio::net::TcpListener::bind(&addr)
        .await
        .expect("bind failed");
    axum::serve(listener, app).await.expect("server error");
}
