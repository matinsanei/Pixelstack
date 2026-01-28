use ops_core::{OpsService, ServiceHealth, ServiceStatus};
use chrono::Utc;
use uuid::Uuid;

pub struct ClusterMonitor {
    pub name: String,
}

impl ClusterMonitor {
    pub fn new() -> Self {
        Self {
            name: "Default Cluster Monitor".to_string(),
        }
    }
}

#[async_trait::async_trait]
impl OpsService for ClusterMonitor {
    async fn name(&self) -> String {
        self.name.clone()
    }

    async fn check_health(&self) -> anyhow::Result<ServiceHealth> {
        Ok(ServiceHealth {
            id: Uuid::new_v4(),
            name: self.name.clone(),
            status: ServiceStatus::Healthy,
            version: "0.1.0".to_string(),
            last_check: Utc::now(),
            metrics: serde_json::json!({
                "cpu_usage": 0.5,
                "memory_usage": 0.3
            }),
        })
    }
}
