use axum::{routing::get, Router};
use axum::routing::post;
use axum::{Json, extract::Query};
use serde::{Deserialize, Serialize};
use std::net::SocketAddr;
use tracing::info;
use ops_core::{OpsService, ServiceHealth};
use ops_monitoring::ClusterMonitor;

#[derive(Deserialize)]
struct ValidateLicenseRequest {
    license_key: String,
    hardware_id: String,
}

#[derive(Serialize)]
struct ValidateLicenseResponse {
    valid: bool,
    message: String,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt::init();

    info!("Starting PixelStack Operations API...");

    let app = Router::new()
        .route("/health", get(health_handler))
        .route("/status", get(status_handler))
        .route("/metrics", get(metrics_handler))
        .route("/validate-license", post(validate_license_handler));

    let addr = SocketAddr::from(([0, 0, 0, 0], 10101));
    info!("PixelStack Operations Service started on {}", addr);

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

async fn validate_license_handler(
    Json(payload): Json<ValidateLicenseRequest>,
) -> Json<ValidateLicenseResponse> {
    // Load environment variables from .env file if available
    dotenv::dotenv().ok();
    
    // Get supabase URL from environment or use default
    let supabase_url = std::env::var("SUPABASE_LICENSE_URL")
        .unwrap_or_else(|_| "https://ecctqsbsofriwgimnwvb.supabase.co/functions/v1/super-handler".to_string());

    let is_valid = ops_core::hardware::validate_license_api(&payload.license_key, &payload.hardware_id, &supabase_url).await;

    Json(ValidateLicenseResponse {
        valid: is_valid,
        message: if is_valid {
            "License is valid".to_string()
        } else {
            "License is invalid".to_string()
        },
    })
}
