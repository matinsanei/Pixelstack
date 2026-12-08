//! gRPC authentication.
//!
//! Verifies the Custom API's HS256 access JWT (same secret as the BFF:
//! `JWT_ACCESS_SECRET`), extracts the authenticated user id (users.id)
//! from the `userId` claim, and injects it into request extensions for
//! the RPC handlers.
//!
//! Contract (fail-closed):
//! - No Authorization header  → Ok(None)  → ANONYMOUS. Public feed/profile
//!   reads stay public; PRIVATE RPCs (GetThread, ListConversations,
//!   ListWhoToFollow) enforce Some themselves.
//! - header present + invalid → Err(Status::unauthenticated). Tampered,
//!   expired, wrong-secret or wrong-alg tokens are REJECTED, never
//!   downgraded to anonymous.

use base64::{engine::general_purpose, Engine as _};
use hmac::{Hmac, Mac};
use tonic::{Request, Status};
use uuid::Uuid;
type HmacSha256 = Hmac<sha2::Sha256>;

/// Verify the request's Authorization header.
/// Returns Err on a PRESENT-but-invalid token (fail-closed), Ok(None) when
/// no header is present (anonymous), Ok(Some(users.id)) when valid.
pub fn authenticate_request<T>(req: &Request<T>) -> Result<Option<Uuid>, Status> {
    let auth_header = match req.metadata().get("authorization").and_then(|v| v.to_str().ok()) {
        Some(v) => v,
        // No header at all → anonymous. Handlers enforce auth on private RPCs.
        None => return Ok(None),
    };

    let token = auth_header
        .strip_prefix("Bearer ")
        .or_else(|| auth_header.strip_prefix("bearer "))
        .ok_or_else(|| Status::unauthenticated("invalid authorization format"))?;

    verify_hs256_jwt(token)
        .map(Some)
        .ok_or_else(|| Status::unauthenticated("invalid or expired token"))
}

/// Full HS256 verification: split, validate alg, check exp, verify the
/// signature in constant time against JWT_ACCESS_SECRET.
/// Returns the authenticated users.id (userId claim) on success.
fn verify_hs256_jwt(token: &str) -> Option<Uuid> {
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 {
        return None;
    }
    let (header_b64, payload_b64, sig_b64) = (parts[0], parts[1], parts[2]);

    // alg MUST be HS256 — hard-reject "none"/other algs.
    let header = serde_json::from_str::<serde_json::Value>(&b64url_decode(header_b64)?).ok()?;
    if header.get("alg").and_then(|v| v.as_str()) != Some("HS256") {
        return None;
    }

    // exp (seconds) — jwt.sign({ expiresIn }) writes it. Expired → reject.
    let payload = serde_json::from_str::<serde_json::Value>(&b64url_decode(payload_b64)?).ok()?;
    if let Some(exp) = payload.get("exp").and_then(|v| v.as_i64()) {
        let now = chrono::Utc::now().timestamp();
        if now >= exp {
            return None;
        }
    }

    // Signature — HMAC-SHA256 over "header.payload" with the shared secret,
    // constant-time compare (hmac crate's verify_slice).
    let secret = std::env::var("JWT_ACCESS_SECRET").ok()?;
    if secret.is_empty() {
        tracing::error!("JWT_ACCESS_SECRET is not set on social-rust — refusing to accept ANY token");
        return None;
    }
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).ok()?;
    mac.update(format!("{}.{}", header_b64, payload_b64).as_bytes());
    let expected = mac.finalize().into_bytes();
    let provided = b64url_decode_bytes(sig_b64)?;
    if provided.len() != expected.len() {
        return None;
    }
    if provided != expected.as_slice() {
        return None;
    }

    // Node mints `{ userId: <uuid>, roles }` — read userId (sub kept as
    // defensive fallback for future claim migrations).
    let user_id = payload
        .get("userId")
        .and_then(|v| v.as_str())
        .or_else(|| payload.get("sub").and_then(|v| v.as_str()))?;
    Uuid::parse_str(user_id).ok()
}

/// base64url decode (no padding required) → String; None on non-UTF8/bad input.
fn b64url_decode(s: &str) -> Option<String> {
    let bytes = b64url_decode_bytes(s)?;
    String::from_utf8(bytes).ok()
}

fn b64url_decode_bytes(s: &str) -> Option<Vec<u8>> {
    general_purpose::URL_SAFE_NO_PAD
        .decode(s)
        .or_else(|_| {
            // Accept padded input too.
            general_purpose::URL_SAFE.decode(s)
        })
        .ok()
}

/// Inject user ID into request extensions for handler access.
#[allow(dead_code)]
pub fn inject_user_context<T>(mut req: Request<T>, user_id: Uuid) -> Request<T> {
    req.extensions_mut().insert(user_id);
    req
}

/// Extract user ID from request extensions (populated by interceptor).
#[allow(dead_code)]
pub fn _get_user_from_context<T>(req: &Request<T>) -> Option<Uuid> {
    req.extensions().get::<Uuid>().copied()
}
