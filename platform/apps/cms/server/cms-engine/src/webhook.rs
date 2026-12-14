use anyhow::{bail, Result};
use reqwest::{redirect::Policy, Client, Url};
use serde_json::{json, Value};
use std::net::{IpAddr, Ipv4Addr};
use std::time::{Duration, Instant};
use tracing::{error, info, warn};

use crate::models::Webhook;

fn is_forbidden_ipv4(ip: Ipv4Addr) -> bool {
    let octets = ip.octets();
    ip.is_private()
        || ip.is_loopback()
        || ip.is_link_local()
        || ip.is_unspecified()
        || ip.is_broadcast()
        || octets[0] == 0
        // Carrier-grade NAT 100.64.0.0/10
        || (octets[0] == 100 && (64..=127).contains(&octets[1]))
        // 192.0.0.0/24 special-purpose range
        || (octets[0] == 192 && octets[1] == 0 && octets[2] == 0)
}

fn is_forbidden_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => is_forbidden_ipv4(v4),
        IpAddr::V6(v6) => {
            if let Some(v4) = v6.to_ipv4_mapped() {
                return is_forbidden_ipv4(v4);
            }
            v6.is_loopback()
                || v6.is_unspecified()
                || v6.is_unique_local()
                || v6.is_unicast_link_local()
        }
    }
}

/// Host, port and path only. Credentials in the userinfo section and the query
/// string never reach a log line.
pub fn redact_url(raw: &str) -> String {
    match Url::parse(raw) {
        Ok(url) => {
            let mut out = String::from(url.scheme());
            out.push_str("://");
            if let Some(host) = url.host_str() {
                out.push_str(host);
            }
            if let Some(port) = url.port() {
                out.push(':');
                out.push_str(&port.to_string());
            }
            out.push_str(url.path());
            out
        }
        Err(_) => "<invalid url>".to_string(),
    }
}

/// Reject non-HTTP schemes and any URL that resolves to localhost, a private
/// range, or a link-local/cloud-metadata address. Returns `Some((host, addrs))`
/// when DNS was resolved so callers can pin the validated IPs via `ClientBuilder::resolve_to_addrs`.
pub async fn resolve_and_validate_url(raw: &str) -> Result<Option<(String, Vec<std::net::SocketAddr>)>> {
    if raw.trim().is_empty() {
        bail!("Webhook URL is required");
    }
    let url = Url::parse(raw).map_err(|_| anyhow::anyhow!("Invalid webhook URL"))?;
    match url.scheme() {
        "http" | "https" => {}
        _ => bail!("Webhook URL must use http or https"),
    }

    let host = url
        .host_str()
        .ok_or_else(|| anyhow::anyhow!("Webhook URL must include a host"))?;
    if host.eq_ignore_ascii_case("localhost") || host.to_ascii_lowercase().ends_with(".localhost") {
        bail!("Webhook URL cannot target localhost");
    }

    let ip_candidate = host.trim_matches(|c| c == '[' || c == ']');
    if let Ok(ip) = ip_candidate.parse::<IpAddr>() {
        if is_forbidden_ip(ip) {
            bail!("Webhook URL cannot target a private or link-local address");
        }
        return Ok(None);
    }

    let port = url.port_or_known_default().unwrap_or(80);
    let addrs = tokio::net::lookup_host((host, port))
        .await
        .map_err(|_| anyhow::anyhow!("Could not resolve webhook host"))?;
    let mut safe_addrs = Vec::new();
    for addr in addrs {
        if is_forbidden_ip(addr.ip()) {
            bail!("Webhook URL resolves to a private or link-local address");
        }
        safe_addrs.push(addr);
    }
    if safe_addrs.is_empty() {
        bail!("Could not resolve webhook host");
    }
    Ok(Some((host.to_string(), safe_addrs)))
}

/// Backwards-compatible URL validation helper.
pub async fn validate_url(raw: &str) -> Result<()> {
    resolve_and_validate_url(raw).await.map(|_| ())
}

fn build_pinned_client(pinned: Option<(String, Vec<std::net::SocketAddr>)>) -> Result<Client> {
    let mut builder = Client::builder()
        .timeout(Duration::from_secs(5))
        .redirect(Policy::none())
        .no_proxy();
    if let Some((host, addrs)) = pinned {
        builder = builder.resolve_to_addrs(&host, &addrs);
    }
    Ok(builder.build()?)
}

#[derive(Clone)]
pub struct WebhookDispatcher {
    client: Client,
}

impl WebhookDispatcher {
    pub fn new() -> Self {
        let client = Client::builder()
            .timeout(Duration::from_secs(5))
            // Never follow redirects: a public URL must not be able to bounce
            // the request into the internal network.
            .redirect(Policy::none())
            .build()
            .unwrap_or_default();
        Self { client }
    }

    /// Dispatch an event asynchronously to all matching enabled webhooks
    pub async fn dispatch(
        &self,
        webhooks: &[Webhook],
        event: &str,
        model: &str,
        entry: Value,
    ) {
        for wh in webhooks {
            if !wh.is_enabled {
                continue;
            }
            // Check if webhook is subscribed to this event
            let subscribed = wh.events.is_empty()
                || wh.events.iter().any(|e| e == event || e == "*" || e.starts_with(&format!("{}.", event)));
            if !subscribed {
                continue;
            }

            let client = self.client.clone();
            let url = wh.url.clone();
            let headers = wh.headers.clone();
            let event_name = event.to_string();
            let model_name = model.to_string();
            let payload = json!({
                "event": event_name,
                "createdAt": chrono::Utc::now().to_rfc3339(),
                "model": model_name,
                "entry": entry
            });

            tokio::spawn(async move {
                let pinned = match resolve_and_validate_url(&url).await {
                    Ok(p) => p,
                    Err(e) => {
                        warn!("Skipping webhook dispatch to {}: {}", redact_url(&url), e);
                        return;
                    }
                };
                let _ = client;
                let pinned_client = match build_pinned_client(pinned) {
                    Ok(c) => c,
                    Err(e) => {
                        error!("Failed to build webhook client for {}: {:?}", redact_url(&url), e);
                        return;
                    }
                };

                let mut req = pinned_client.post(&url).json(&payload);
                req = req.header("X-Strapi-Event", &event_name);
                for (k, v) in headers {
                    if k.eq_ignore_ascii_case("host") || k.eq_ignore_ascii_case("content-length") {
                        continue;
                    }
                    req = req.header(&k, &v);
                }

                match req.send().await {
                    Ok(resp) => {
                        info!("Webhook dispatched to {} - Status: {}", redact_url(&url), resp.status());
                    }
                    Err(e) => {
                        error!("Failed to dispatch webhook to {}: {:?}", redact_url(&url), e);
                    }
                }
            });
        }
    }

    /// Trigger a single webhook for testing purposes, returning status code,
    /// elapsed time and the response body (the caller must not echo the body).
    pub async fn trigger_test(&self, webhook: &Webhook) -> Result<(u16, String, u64)> {
        let pinned = resolve_and_validate_url(&webhook.url).await?;
        let pinned_client = build_pinned_client(pinned)?;

        let start = Instant::now();
        let payload = json!({
            "event": "trigger-test",
            "createdAt": chrono::Utc::now().to_rfc3339(),
            "data": {
                "message": "Webhook trigger test"
            }
        });

        let mut req = pinned_client.post(&webhook.url).json(&payload);
        req = req.header("X-Strapi-Event", "trigger-test");
        for (k, v) in &webhook.headers {
            if k.eq_ignore_ascii_case("host") || k.eq_ignore_ascii_case("content-length") {
                continue;
            }
            req = req.header(k, v);
        }

        let resp = req.send().await?;
        let elapsed_ms = start.elapsed().as_millis() as u64;
        let status = resp.status().as_u16();
        let body_preview = resp.text().await.unwrap_or_default();

        Ok((status, body_preview, elapsed_ms))
    }
}
