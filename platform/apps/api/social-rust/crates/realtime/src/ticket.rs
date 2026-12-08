//! Ticket auth for realtime transports.
//!
//! The browser can never hold a long-lived secret, and the realtime service
//! must never parse session JWTs on its hot path. Instead the BFF mints a
//! short-lived (60s), single-purpose ticket after authenticating the HTTP
//! session it already trusts:
//!
//! ```text
//! v1.{profile_id}.{username}.{exp_unix}.{sig_hex}
//! sig = hex(HMAC_SHA256(secret, "v1.{profile_id}.{username}.{exp_unix}"))
//! ```
//!
//! The BFF mints (`realtime-ticket.service.js`), Rust only verifies. The
//! contract is locked on both sides: any format drift fails closed here
//! AND in the BFF vitest that replicates this verifier.

use hmac::{Hmac, Mac};
use sha2::Sha256;
use std::time::{SystemTime, UNIX_EPOCH};
use uuid::Uuid;

/// Ticket lifetime. Short on purpose: a ticket is a single-connect token,
/// not a session. Long-lived connections re-auth with a fresh ticket on
/// every reconnect (which also carries `after_id` for replay).
pub const TICKET_TTL_SECS: u64 = 60;
/// Clock-skew tolerance: accept tickets minted slightly in the future.
const FUTURE_SKEW_SECS: u64 = 30;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TicketClaims {
    pub profile_id: Uuid,
    pub username: String,
}

#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum TicketError {
    #[error("malformed ticket")]
    Malformed,
    #[error("expired ticket")]
    Expired,
    #[error("bad signature")]
    BadSignature,
}

fn now_unix() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// `valid_client_id` — the same `[A-Za-z0-9-]{8,64}` rule the BFF REST send
/// path enforces. One definition per language, tested on both sides.
pub fn valid_client_id(s: &str) -> bool {
    let len = s.len();
    (8..=64).contains(&len)
        && s.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-')
}

pub fn valid_device_id(s: &str) -> bool {
    let len = s.len();
    (1..=64).contains(&len)
        && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

pub fn verify(secret: &[u8], ticket: &str) -> Result<TicketClaims, TicketError> {
    let mut parts = ticket.split('.');
    let (version, pid, username, exp_s, sig_hex) = match (
        parts.next(),
        parts.next(),
        parts.next(),
        parts.next(),
        parts.next(),
    ) {
        (Some(v), Some(p), Some(u), Some(e), Some(s)) if parts.next().is_none() => {
            (v, p, u, e, s)
        }
        _ => return Err(TicketError::Malformed),
    };
    if version != "v1" {
        return Err(TicketError::Malformed);
    }
    let profile_id = Uuid::parse_str(pid).map_err(|_| TicketError::Malformed)?;
    if username.is_empty() || username.len() > 64 {
        return Err(TicketError::Malformed);
    }
    let exp: u64 = exp_s.parse().map_err(|_| TicketError::Malformed)?;
    let now = now_unix();
    if exp < now.saturating_sub(FUTURE_SKEW_SECS) || exp > now + TICKET_TTL_SECS + FUTURE_SKEW_SECS
    {
        return Err(TicketError::Expired);
    }

    let mut mac = Hmac::<Sha256>::new_from_slice(secret).map_err(|_| TicketError::Malformed)?;
    mac.update(format!("v1.{pid}.{username}.{exp_s}").as_bytes());
    let sig = hex::decode(sig_hex).map_err(|_| TicketError::Malformed)?;
    mac.verify_slice(&sig)
        .map_err(|_| TicketError::BadSignature)?;

    Ok(TicketClaims {
        profile_id,
        username: username.to_string(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mint(secret: &[u8], pid: &str, user: &str, exp: u64) -> String {
        use hmac::Mac;
        let mut mac = Hmac::<Sha256>::new_from_slice(secret).unwrap();
        mac.update(format!("v1.{pid}.{user}.{exp}").as_bytes());
        format!("v1.{pid}.{user}.{exp}.{:x}", mac.finalize().into_bytes())
    }

    #[test]
    fn roundtrip_ok() {
        let secret = b"test-secret-123";
        let exp = now_unix() + 30;
        let t = mint(secret, "123e4567-e89b-12d3-a456-426614174000", "demo", exp);
        let c = verify(secret, &t).unwrap();
        assert_eq!(c.username, "demo");
    }

    #[test]
    fn rejects_tampered_username() {
        let secret = b"test-secret-123";
        let exp = now_unix() + 30;
        let mut t = mint(secret, "123e4567-e89b-12d3-a456-426614174000", "demo", exp);
        t = t.replacen("demo", "root", 1);
        assert_eq!(verify(secret, &t), Err(TicketError::BadSignature));
    }

    #[test]
    fn rejects_wrong_secret() {
        let exp = now_unix() + 30;
        let t = mint(b"other", "123e4567-e89b-12d3-a456-426614174000", "demo", exp);
        assert_eq!(verify(b"test-secret-123", &t), Err(TicketError::BadSignature));
    }

    #[test]
    fn rejects_expired_and_far_future() {
        let secret = b"s";
        let pid = "123e4567-e89b-12d3-a456-426614174000";
        assert_eq!(
            verify(secret, &mint(secret, pid, "demo", now_unix() - 3600)),
            Err(TicketError::Expired)
        );
        assert_eq!(
            verify(secret, &mint(secret, pid, "demo", now_unix() + 3600)),
            Err(TicketError::Expired)
        );
    }

    #[test]
    fn rejects_malformed() {
        let secret = b"s";
        for bad in ["", "v1.a.b", "v2.a.b.c.d", "v1.not-a-uuid.demo.1.aa"] {
            assert_eq!(verify(secret, bad), Err(TicketError::Malformed));
        }
    }

    #[test]
    fn client_id_rule_matches_bff() {
        assert!(valid_client_id("550e8400-e29b-41d4-a716-446655440000"));
        assert!(valid_client_id("abcDEF-12345678"));
        assert!(!valid_client_id("short"));
        assert!(!valid_client_id("has space-12345678"));
        assert!(!valid_client_id("semi;colon-12345678"));
        assert!(!valid_client_id(&"x".repeat(65)));
    }
}
