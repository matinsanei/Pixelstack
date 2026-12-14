//! WebhookService: trigger fan-out, signed HTTP delivery, attempts,
//! retry dues — over Django's webhook/core tables.

use saleor_rustify_db::webhooks;
use saleor_rustify_proto::webhook::{
    webhook_service_server::WebhookService, AttemptInfo, DeliveryInfo, DueDeliveriesRequest,
    DueDeliveriesResponse, GetDeliveryRequest, GetDeliveryResponse, ListAttemptsRequest,
    ListAttemptsResponse, SendDeliveryRequest, SendDeliveryResponse, TriggerEventRequest,
    TriggerEventResponse,
};
use sea_orm::DatabaseConnection;
use tonic::{Request, Response, Status};

pub struct WebhookServiceImpl {
    db: Option<DatabaseConnection>,
    domain: String,
}

impl WebhookServiceImpl {
    pub fn new(db: Option<DatabaseConnection>) -> Self {
        Self {
            db,
            domain: std::env::var("RUSTIFY_DOMAIN").unwrap_or_else(|_| "localhost".into()),
        }
    }

    fn db(&self) -> Result<&DatabaseConnection, Status> {
        self.db
            .as_ref()
            .ok_or_else(|| Status::unavailable("postgres unavailable"))
    }

    fn err(code: &str, message: String) -> saleor_rustify_proto::common::Error {
        saleor_rustify_proto::common::Error {
            code: code.into(),
            message,
            field: String::new(),
        }
    }

    fn info(d: &webhooks::DeliveryView) -> DeliveryInfo {
        DeliveryInfo {
            id: d.id.to_string(),
            status: d.status.clone(),
            event_type: d.event_type.clone(),
            webhook_id: d.webhook_id.to_string(),
            target_url: d.target_url.clone(),
            payload: d.payload.clone(),
            attempts: d.attempts,
        }
    }
}

/// Deliver one outbox row over HTTP and record the attempt. Shared by the
/// SendDelivery RPC, the post-commit fast path, and the sweeper.
/// Best-effort by design: failures stay `pending` (or land `failed` at the
/// retry cap) for the next pass — R8.
pub async fn deliver(
    db: &DatabaseConnection,
    domain: &str,
    id: i32,
) -> Result<webhooks::DeliveryView, String> {
    let delivery = webhooks::view(db, id).await.map_err(|e| e.to_string())?;
    if delivery.status == "success" {
        return Ok(delivery); // idempotent: delivered stays delivered
    }
    let meta = webhooks::webhook_delivery_meta(db, delivery.webhook_id)
        .await
        .map_err(|e| e.to_string())?
        .unwrap_or(webhooks::WebhookDeliveryMeta {
            secret_key: None,
            custom_headers: None,
        });
    let secret = meta.secret_key.unwrap_or_default();
    if secret.is_empty() {
        return Err("webhook has no secret".into());
    }
    let mut headers = webhooks::signed_headers(domain, &delivery.event_type, &delivery.payload, &secret);
    if let Some(ch) = meta.custom_headers {
        if let Some(obj) = ch.as_object() {
            for (k, v) in obj {
                if let Some(s) = v.as_str() {
                    headers.push((k.clone(), s.to_string()));
                }
            }
        } else if let Some(s) = ch.as_str() {
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(s) {
                if let Some(obj) = val.as_object() {
                    for (k, v) in obj {
                        if let Some(s) = v.as_str() {
                            headers.push((k.clone(), s.to_string()));
                        }
                    }
                }
            }
        }
    }
fn is_blocked_ip(ip: std::net::IpAddr) -> bool {
    match ip {
        std::net::IpAddr::V4(v4) => {
            v4.is_loopback()
                || v4.is_private()
                || v4.is_link_local()
                || v4.is_broadcast()
                || v4.is_documentation()
                || v4.is_unspecified()
                || v4.is_multicast()
                || (v4.octets()[0] == 100 && (v4.octets()[1] & 0b1100_0000) == 64) // CGNAT 100.64.0.0/10
                || v4.octets()[0] == 0 // 0.0.0.0/8
        }
        std::net::IpAddr::V6(v6) => {
            if let Some(mapped) = v6.to_ipv4_mapped() {
                return is_blocked_ip(std::net::IpAddr::V4(mapped));
            }
            v6.is_loopback()
                || v6.is_unspecified()
                || v6.is_multicast()
                || (v6.segments()[0] & 0xfe00) == 0xfc00 // ULA fc00::/7
                || (v6.segments()[0] & 0xffc0) == 0xfe80 // link-local fe80::/10
        }
    }
}

async fn resolve_safe_webhook_target(raw_url: &str) -> Result<(String, std::net::SocketAddr), String> {
    let parsed = reqwest::Url::parse(raw_url).map_err(|e| format!("invalid target_url: {e}"))?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err("unsupported webhook URL scheme".into());
    }
    let host = parsed
        .host_str()
        .ok_or_else(|| "webhook URL missing host".to_string())?
        .to_string();
    let lower = host.to_ascii_lowercase();
    if lower == "localhost"
        || lower.ends_with(".localhost")
        || lower.ends_with(".local")
        || lower.ends_with(".internal")
    {
        return Err("blocked internal webhook host".into());
    }
    let port = parsed
        .port_or_known_default()
        .ok_or_else(|| "webhook URL missing port".to_string())?;
    if let Ok(ip) = host.trim_matches(|c| c == '[' || c == ']').parse::<std::net::IpAddr>() {
        if is_blocked_ip(ip) {
            return Err("blocked private/loopback webhook IP".into());
        }
        return Ok((host, std::net::SocketAddr::new(ip, port)));
    }
    let addrs: Vec<std::net::SocketAddr> = tokio::time::timeout(
        std::time::Duration::from_secs(5),
        tokio::net::lookup_host((host.as_str(), port)),
    )
    .await
    .map_err(|_| "webhook DNS resolution timed out".to_string())?
    .map_err(|e| format!("webhook DNS resolution failed: {e}"))?
    .collect();
    if addrs.is_empty() {
        return Err("webhook host resolved to no addresses".into());
    }
    for addr in &addrs {
        if is_blocked_ip(addr.ip()) {
            return Err("blocked private/loopback webhook IP".into());
        }
    }
    Ok((host, addrs[0]))
}

    let (host, resolved_addr) = match resolve_safe_webhook_target(&delivery.target_url).await {
        Ok(target) => target,
        Err(reason) => {
            let req_headers = format!("{headers:?}");
            let msg: String = reason.chars().take(4000).collect();
            return webhooks::record_attempt(db, id, None, None, &req_headers, &msg, "")
                .await
                .map_err(|e| e.to_string());
        }
    };
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .redirect(reqwest::redirect::Policy::none())
        .no_proxy()
        .resolve(&host, resolved_addr)
        .build()
        .map_err(|e| e.to_string())?;
    let mut req = client.post(&delivery.target_url).body(delivery.payload.clone());
    for (k, v) in &headers {
        req = req.header(k, v);
    }
    let start = std::time::Instant::now();
    let resp = req.send().await;
    let duration = start.elapsed().as_secs_f64();
    let (code, body, resp_headers): (Option<i16>, String, String) = match resp {
        Ok(r) => {
            let code = r.status().as_u16() as i16;
            let headers = format!("{:?}", r.headers());
            let body: String = r.text().await.unwrap_or_default().chars().take(4000).collect();
            (Some(code), body, headers)
        }
        Err(e) => (None, e.to_string().chars().take(4000).collect(), String::new()),
    };
    let req_headers = format!("{headers:?}");
    webhooks::record_attempt(db, id, code, Some(duration), &req_headers, &body, &resp_headers)
        .await
        .map_err(|e| e.to_string())
}

#[tonic::async_trait]
impl WebhookService for WebhookServiceImpl {
    async fn trigger_event(
        &self,
        request: Request<TriggerEventRequest>,
    ) -> Result<Response<TriggerEventResponse>, Status> {
        let db = self.db()?;
        crate::access::authorize(db, request.metadata(), crate::access::MANAGE_APPS).await?;
        let req = request.into_inner();
        if req.event_type.is_empty() {
            return Ok(Response::new(TriggerEventResponse {
                delivery_ids: vec![],
                errors: vec![Self::err("VALIDATION", "event_type is required".into())],
            }));
        }
        // Validate payload is JSON (Django stores text; receivers parse JSON).
        if serde_json::from_str::<serde_json::Value>(&req.payload_json).is_err() {
            return Ok(Response::new(TriggerEventResponse {
                delivery_ids: vec![],
                errors: vec![Self::err("VALIDATION", "payload_json must be JSON".into())],
            }));
        }
        let channel = if req.channel.is_empty() { None } else { Some(req.channel.as_str()) };
        match webhooks::trigger_event(db, &req.event_type, channel, &req.payload_json).await {
            Ok(ids) => Ok(Response::new(TriggerEventResponse {
                delivery_ids: ids.into_iter().map(|i| i.to_string()).collect(),
                errors: vec![],
            })),
            Err(e) => Err(Status::internal(e.to_string())),
        }
    }

    async fn get_delivery(
        &self,
        request: Request<GetDeliveryRequest>,
    ) -> Result<Response<GetDeliveryResponse>, Status> {
        let db = self.db()?;
        crate::access::authorize(db, request.metadata(), crate::access::MANAGE_APPS).await?;
        let id: i32 = request.into_inner().id.parse().unwrap_or(-1);
        match webhooks::view(db, id).await {
            Ok(d) => Ok(Response::new(GetDeliveryResponse {
                delivery: Some(Self::info(&d)),
                errors: vec![],
            })),
            Err(_) => Ok(Response::new(GetDeliveryResponse {
                delivery: None,
                errors: vec![Self::err("NOT_FOUND", "delivery not found".into())],
            })),
        }
    }

    async fn list_attempts(
        &self,
        request: Request<ListAttemptsRequest>,
    ) -> Result<Response<ListAttemptsResponse>, Status> {
        let db = self.db()?;
        crate::access::authorize(db, request.metadata(), crate::access::MANAGE_APPS).await?;
        let id: i32 = request.into_inner().delivery_id.parse().unwrap_or(-1);
        let attempts = webhooks::list_attempts(db, id)
            .await
            .map_err(|e| Status::internal(e.to_string()))?;
        Ok(Response::new(ListAttemptsResponse {
            attempts: attempts
                .into_iter()
                .map(|a| AttemptInfo {
                    id: a.id.to_string(),
                    status: a.status,
                    response_status_code: a.response_status_code.unwrap_or(-1) as i32,
                    duration_secs: a.duration_secs.unwrap_or(0.0),
                })
                .collect(),
        }))
    }

    async fn send_delivery(
        &self,
        request: Request<SendDeliveryRequest>,
    ) -> Result<Response<SendDeliveryResponse>, Status> {
        let db = self.db()?;
        crate::access::authorize(db, request.metadata(), crate::access::MANAGE_APPS).await?;
        let id: i32 = request.into_inner().delivery_id.parse().unwrap_or(-1);
        match deliver(db, &self.domain, id).await {
            Ok(updated) => Ok(Response::new(SendDeliveryResponse {
                delivery: Some(Self::info(&updated)),
                errors: vec![],
            })),
            Err(e) if e.contains("RecordNotFound") => Err(Status::not_found("delivery not found")),
            Err(e) => Err(Status::internal(e)),
        }
    }

    async fn due_deliveries(
        &self,
        request: Request<DueDeliveriesRequest>,
    ) -> Result<Response<DueDeliveriesResponse>, Status> {
        let db = self.db()?;
        crate::access::authorize(db, request.metadata(), crate::access::MANAGE_APPS).await?;
        let first = request.into_inner().first;
        let first = if first <= 0 { 100 } else { (first as u64).min(1000) };
        let ids = webhooks::due_deliveries(db, first)
            .await
            .map_err(|e| Status::internal(e.to_string()))?;
        Ok(Response::new(DueDeliveriesResponse {
            delivery_ids: ids.into_iter().map(|i| i.to_string()).collect(),
        }))
    }
}
