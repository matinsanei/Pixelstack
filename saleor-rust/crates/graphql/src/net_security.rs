//! Outbound HTTP URL validation and DNS-pinning client builder (SSRF guard).

use std::net::{IpAddr, SocketAddr};
use std::time::Duration;

pub struct ValidatedUrl {
    pub url: reqwest::Url,
    pub host: String,
    pub addrs: Vec<SocketAddr>,
}

/// Returns true for loopback, private (RFC 1918 / ULA), link-local,
/// CGNAT (100.64.0.0/10), multicast, unspecified, documentation, or
/// IPv4-mapped IPv6 wrapping any of the above.
pub fn is_blocked_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => {
            let octets = v4.octets();
            let is_cgnat = octets[0] == 100 && (octets[1] & 0b1100_0000) == 64;
            // 198.18.0.0/15 (benchmarking range): must be blocked as internal.
            let is_benchmarking = octets[0] == 198 && (octets[1] & 0b1111_1110) == 18;
            v4.is_loopback()
                || v4.is_private()
                || v4.is_link_local()
                || v4.is_broadcast()
                || v4.is_documentation()
                || v4.is_unspecified()
                || v4.is_multicast()
                || is_cgnat
                || is_benchmarking
        }
        IpAddr::V6(v6) => {
            if let Some(v4) = v6.to_ipv4_mapped() {
                return is_blocked_ip(IpAddr::V4(v4));
            }
            v6.is_loopback()
                || v6.is_unspecified()
                || v6.is_multicast()
                || v6.is_unique_local()
                || v6.is_unicast_link_local()
        }
    }
}

/// Plain HTTP is only allowed under an explicit development policy.
fn allow_insecure_http() -> bool {
    if matches!(
        std::env::var("ALLOW_INSECURE_HTTP").as_deref(),
        Ok("1") | Ok("true") | Ok("TRUE")
    ) {
        return true;
    }
    let env = std::env::var("APP_ENV")
        .or_else(|_| std::env::var("ENVIRONMENT"))
        .unwrap_or_default()
        .to_ascii_lowercase();
    matches!(env.as_str(), "development" | "dev" | "test" | "local")
}

/// Validate an external HTTP(S) URL, resolve its DNS records, and reject
/// any private, loopback, link-local, or otherwise internal IP address.
pub async fn validate_external_url(raw: &str) -> Result<ValidatedUrl, String> {
    let url = reqwest::Url::parse(raw.trim()).map_err(|e| format!("invalid URL: {e}"))?;
    match url.scheme() {
        "https" => {}
        "http" => {
            if !allow_insecure_http() {
                return Err(
                    "HTTPS is required for external URLs (set ALLOW_INSECURE_HTTP=1 only in development)"
                        .into(),
                );
            }
        }
        s => return Err(format!("unsupported URL scheme: {s}")),
    }
    if !url.username().is_empty() || url.password().is_some() {
        return Err("URL must not contain credentials".into());
    }
    let host = url
        .host_str()
        .ok_or_else(|| "URL has no host".to_string())?
        .to_string();
    let lower_host = host.to_ascii_lowercase();
    if lower_host == "localhost"
        || lower_host.ends_with(".localhost")
        || lower_host.ends_with(".local")
        || lower_host.ends_with(".internal")
    {
        return Err(format!("blocked internal host: {host}"));
    }
    let port = url
        .port_or_known_default()
        .ok_or_else(|| "URL has no port".to_string())?;

    let addrs: Vec<SocketAddr> =
        if let Ok(ip) = host.trim_matches(['[', ']']).parse::<IpAddr>() {
            vec![SocketAddr::new(ip, port)]
        } else {
            tokio::time::timeout(
                Duration::from_secs(5),
                tokio::net::lookup_host((host.as_str(), port)),
            )
            .await
            .map_err(|_| format!("DNS resolution timed out for {host}"))?
            .map_err(|e| format!("DNS resolution failed for {host}: {e}"))?
            .collect()
        };

    if addrs.is_empty() {
        return Err(format!("no addresses resolved for {host}"));
    }
    if let Some(bad) = addrs.iter().find(|a| is_blocked_ip(a.ip())) {
        return Err(format!("blocked private/internal IP address: {}", bad.ip()));
    }

    Ok(ValidatedUrl { url, host, addrs })
}

/// Build a `reqwest::Client` pinned to the validated `SocketAddr`s with
/// redirects disabled to prevent DNS-rebinding and open-redirect SSRF.
pub fn build_pinned_client(
    validated: &ValidatedUrl,
    timeout: Duration,
) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(timeout)
        .redirect(reqwest::redirect::Policy::none())
        .no_proxy()
        .resolve_to_addrs(&validated.host, &validated.addrs)
        .build()
        .map_err(|e| format!("failed to build HTTP client: {e}"))
}

#[cfg(test)]
mod tests {
    use super::is_blocked_ip;
    use std::net::IpAddr;

    #[test]
    fn blocks_benchmarking_and_internal_ranges_allows_adjacent_public() {
        for blocked in [
            "127.0.0.1",
            "10.0.0.1",
            "100.64.0.1",
            "169.254.169.254",
            "198.18.0.0",
            "198.19.255.255",
            "::1",
            "::ffff:198.18.0.1",
        ] {
            let ip: IpAddr = blocked.parse().unwrap();
            assert!(is_blocked_ip(ip), "expected {blocked} to be blocked");
        }

        for allowed in ["198.17.255.255", "198.20.0.0", "8.8.8.8", "1.1.1.1"] {
            let ip: IpAddr = allowed.parse().unwrap();
            assert!(!is_blocked_ip(ip), "expected {allowed} to be allowed");
        }
    }
}
