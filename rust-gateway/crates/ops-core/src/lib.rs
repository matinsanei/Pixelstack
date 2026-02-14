use serde::{Deserialize, Serialize};
use chrono::{DateTime, Utc};
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize, Clone, PartialEq)]
pub enum ServiceStatus {
    Healthy,
    Degraded,
    Critical,
    Down,
    Unknown,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ServiceHealth {
    pub id: Uuid,
    pub name: String,
    pub status: ServiceStatus,
    pub version: String,
    pub last_check: DateTime<Utc>,
    pub metrics: serde_json::Value,
}

#[async_trait::async_trait]
pub trait OpsService: Send + Sync {
    async fn name(&self) -> String;
    async fn check_health(&self) -> anyhow::Result<ServiceHealth>;
}

pub mod telemetry {
    pub use tracing::{info, error, warn, debug, instrument};
}

pub mod hardware;
