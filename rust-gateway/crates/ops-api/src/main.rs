use axum::{routing::get, Router, Json};
use std::net::SocketAddr;
use tracing::info;
use ops_core::{OpsService, ServiceHealth};
use ops_monitoring::ClusterMonitor;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt::init();

    info!("Starting IgniteStack Operations API...");

    let app = Router::new()
        .route("/health", get(health_handler))
        .route("/status", get(status_handler))
        .route("/metrics", get(metrics_handler));

    let addr = SocketAddr::from(([0, 0, 0, 0], 10101));
    info!("IgniteStack Operations Service started on {}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;

    Ok(())
}

async fn health_handler() -> &'static str {
    "Operations Service is Healthy"
}

async fn status_handler() -> axum::Json<ServiceHealth> {
    let monitor = ClusterMonitor::new();
    let health = monitor.check_health().await.unwrap_or_else(|_| {
        // Fallback or error handling
        panic!("Failed to check health");
    });
    axum::Json(health)
}

async fn metrics_handler() -> String {
    "system_cpu_usage 0.45\nsystem_memory_usage 0.32".to_string()
}
