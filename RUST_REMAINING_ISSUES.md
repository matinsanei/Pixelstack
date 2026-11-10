# Rust Social Service - Remaining Security Issues

## Overview
Post-fix audit identifies architectural and operational security concerns outside the authentication scope.

---

## Issues by Severity

### 🔴 HIGH SEVERITY

#### 1. JWT Signature Not Validated — ✅ FIXED (see RUST_SECURITY_FIXES.md correction round)
**Location**: `crates/server/src/auth.rs:parse_jwt_user_id()`

**Current State**:
```rust
fn parse_jwt_user_id(token: &str) -> Option<Uuid> {
    // SECURITY: Parses JWT payload WITHOUT signature verification
    let parts: Vec<&str> = token.split('.').collect();
    // Returns sub claim if valid UUID, ignores signature entirely
}
```

**Risk**: **CRITICAL for security model**
- Attacker can forge JWT by changing `sub` claim
- No signature validation = any attacker can claim to be any user
- Service accepts ANY base64-decoded payload

**Recommendation**:
```rust
// Option 1: Validate with Node.js JWT service (recommended)
async fn validate_jwt(token: &str) -> Result<Uuid, Status> {
    // Call Node.js /api/auth/verify endpoint
    // Verify signature, expiry, issuer, etc.
}

// Option 2: Cache Redis + TTL (fast path)
// - Node.js signs token once
// - Rust caches in Redis with user_id + 30min TTL
// - On cache miss, validate signature via HTTP
```

**Priority**: MUST FIX BEFORE PRODUCTION

---

#### 2. No Rate Limiting on gRPC
**Location**: `crates/server/src/main.rs` (no interceptor layer for rate limiting)

**Affected Endpoints** (expensive):
- `search_profiles()` - `ILIKE '%' || $1 || '%'` (full text scan, no prefix index)
- `list_who_to_follow()` - aggregates on 100k profiles
- `get_feed()` - complex JOIN with private-space checks

**Risk**:
- CPU DoS: attacker spams regex search queries
- DB connection pool exhaustion: 200 concurrent requests saturate DB
- No per-user throttling

**Exploit Example**:
```
FOR i in 1..10000:
  search_profiles(query=".*", viewer=attacker)
  // Each query: O(n) ILIKE scan on username + display_name
```

**Recommendation**:
```rust
// Add rate limit interceptor
struct RateLimitInterceptor {
    limiter: Arc<RateLimiter>, // e.g., governor crate
}

impl Interceptor for RateLimitInterceptor {
    fn call(&mut self, req: Request<()>) -> Result<Request<()>, Status> {
        let user_id = req.extensions().get::<Uuid>()?;
        
        // Check quota: e.g., 100 req/min per user
        if !self.limiter.check_quota(user_id) {
            return Err(Status::resource_exhausted(
                "rate limit exceeded: 100 requests per minute"
            ));
        }
        Ok(req)
    }
}
```

**Priority**: HIGH (operational stability)

---

### 🟠 MEDIUM SEVERITY

#### 3. Error Leakage in Logs
**Location**: `crates/server/src/service.rs:map_err()`

**Current**:
```rust
fn map_err(e: DbError) -> Status {
    match e {
        DbError::Sqlx(err) => {
            tracing::error!(error = %err, "database error"); // LOGS FULL ERROR
            Status::unavailable("temporarily unavailable")
        }
    }
}
```

**Leakage Examples**:
```
[ERROR] database error: column "user_idd" not found in row
        → Attacker learns schema (typo: is it user_id or user_idd?)

[ERROR] database error: prepared statement cache hit limit
        → Attacker learns connection lifecycle (opportunity for timing attacks)
```

**Risk**: Low (read-only service, no data in logs), but violates security best practice

**Recommendation**:
```rust
fn map_err(e: DbError) -> Status {
    match e {
        DbError::Sqlx(err) => {
            // Log to structured logging only (not user-facing)
            tracing::error!(error = ?err, "database error");
            
            // User sees generic message
            Status::unavailable("service temporarily unavailable")
        }
        DbError::Decode(msg) => {
            // Log the column name for debugging, but not in response
            tracing::warn!(decode_error = %msg, "row contract drift");
            Status::internal("service temporarily unavailable")
        }
    }
}
```

**Priority**: MEDIUM (operational hardening)

---

#### 4. Private Space Orphan References
**Location**: `crates/db/src/lib.rs:space_visible()`

**Current Behavior**:
```rust
async fn space_visible(...) -> DbResult<bool> {
    let Some(slug) = slug else { return Ok(true) };
    
    let r = if is_group {
        sqlx::query("SELECT ... FROM social_groups g WHERE g.slug = $1", ...)
    }
    // ...
    
    let Some(r) = r else { return Ok(true) }; // ← ORPHAN: assume public!
}
```

**Problem**:
- If `group_slug` references deleted group → returns `Ok(true)` (public)
- Post under deleted private group becomes visible to everyone
- No way to detect if reference is stale vs. legitimately public

**Risk**: Data visibility escalation (private → public)

**Attack Scenario**:
1. Admin creates private group "confidential"
2. User posts secret data in confidential group
3. Admin deletes group (cascade delete?)
4. Post becomes visible to public (group_slug orphan)

**Recommendation**:
```rust
async fn space_visible(...) -> DbResult<bool> {
    let Some(slug) = slug else { return Ok(true) };
    
    if slug.is_empty() {
        return Ok(true); // Explicit public
    }
    
    let r = if is_group {
        sqlx::query("SELECT ... FROM social_groups g WHERE g.slug = $1", ...)
    };
    
    match r {
        Some(row) if private && !member => Ok(false), // Reject private non-member
        Some(_) => Ok(true), // Public or member
        None => {
            // IMPORTANT: orphan slug = error, not public
            Err(DbError::NotFound("group or channel deleted"))
        }
    }
}
```

**Priority**: MEDIUM (architectural fix needed)

---

#### 5. No Timeout on gRPC Requests
**Location**: `crates/server/src/main.rs` (no request timeout middleware)

**Risk**: 
- Long-running queries can hang indefinitely
- Client doesn't close connection → resource leak
- `GetThread` with huge history can stall service

**Current**:
```rust
let (messages, has_more) = self
    .db
    .thread_page_with_reactions(viewer, partner, Some(viewer), Some(req.before.as_str()), limit)
    .await // No timeout!
    .map_err(map_err)?;
```

**Recommendation**:
```rust
use tokio::time::timeout;

let (messages, has_more) = timeout(
    Duration::from_secs(10),
    self.db.thread_page_with_reactions(...)
)
.await
.map_err(|_| Status::deadline_exceeded("request timeout"))?
.map_err(map_err)?;
```

**Priority**: MEDIUM (operational stability)

---

### 🟡 LOW SEVERITY

#### 6. Emoji Validation vs. Reaction Encoding
**Location**: `crates/db/src/lib.rs:valid_reaction_emoji()`

**Current**: UTF-16 code unit validation (matches JS behavior)

**Risk**: Minimal (validation is correct)

**Note**: Not a vulnerability, just interesting implementation detail

---

#### 7. No Audit Logging in Rust Service
**Location**: `crates/server/src/service.rs` - no access logs

**Missing Logs**:
- Who accessed what thread
- Who searched for profiles
- Timestamp + status of each RPC

**Recommendation**:
```rust
async fn get_thread(...) -> Result<Response<GetThreadResponse>, Status> {
    let viewer = authenticated_user.ok_or_else(...)?;
    
    // AUDIT LOG
    tracing::info!(
        viewer = %viewer,
        partner = %req.with_username,
        event = "GetThread",
        "user accessed private conversation"
    );
    
    // ... rest of handler
}
```

**Priority**: LOW (nice-to-have for compliance, not security)

---

#### 8. ILIKE Pattern Injection (Low Risk)
**Location**: `crates/db/src/lib.rs:search_profiles()`

```rust
pub async fn search_profiles(
    &self,
    query: &str,
    viewer: Option<Uuid>,
    limit: i64,
) -> DbResult<Vec<ProfileRow>> {
    let rows = sqlx::query(
        "SELECT ... WHERE p.username ILIKE '%' || $1 || '%' \
            OR p.display_name ILIKE '%' || $1 || '%' \
         LIMIT $3",
    )
    .bind(query) // Safe: parameterized
    .bind(viewer)
    .bind(limit)
    .fetch_all(&self.pool)
    .await?;
```

**Safety Analysis**:
- ✅ SQLx binding prevents SQL injection
- ✅ Postgres ILIKE operators not evaluated client-side
- ⚠️ Pattern matching can be expensive (ReDoS-like on DB side)

**Risk**: Minimal (SQLx is safe, but inefficient)

**Note**: Not a vulnerability. Consider `similarity()` + GIN index for better performance.

---

## Summary Table

| Issue | Severity | Type | Fixed? | Priority |
|-------|----------|------|--------|----------|
| JWT Signature Not Validated | CRITICAL | AuthN | ✅ done | HS256 + shared JWT_ACCESS_SECRET in auth.rs; interceptor attached to both servers; userId claim; users→profile mapping |
| No Rate Limiting | HIGH | DoS | ❌ | HIGH |
| Error Leakage | MEDIUM | InfoLeak | ❌ | MEDIUM |
| Orphan References | MEDIUM | Logic | ❌ | MEDIUM |
| No Request Timeout | MEDIUM | Stability | ❌ | MEDIUM |
| No Audit Logging | LOW | Compliance | ❌ | LOW |
| ILIKE Pattern Inefficiency | LOW | Perf | ❌ | LOW |

---

## Next Steps

1. **IMMEDIATE** (Before Production):
   - [ ] Implement real JWT signature validation
   - [ ] Validate token with Node.js JWT service or Redis cache

2. **SOON** (Week 1):
   - [ ] Add rate limiting interceptor
   - [ ] Add request timeouts
   - [ ] Fix orphan group/channel logic

3. **LATER** (Week 2):
   - [ ] Improve error logging (redact schema info)
   - [ ] Add audit logging
   - [ ] Performance optimization (ILIKE → similarity)

---

## Testing Strategy

```rust
#[cfg(test)]
mod tests {
    use tonic::Status;
    
    #[tokio::test]
    async fn test_jwt_signature_validation() {
        // Should reject forged tokens
        let forged_token = "eyJ..."; // Forged JWT with wrong signature
        assert!(extract_user_from_request(&forged_token).is_err());
    }
    
    #[tokio::test]
    async fn test_rate_limiting() {
        // Should reject 101st request in minute
        for _ in 0..100 {
            make_request().await.ok();
        }
        assert_eq!(make_request().await.err(), Status::resource_exhausted(...));
    }
    
    #[tokio::test]
    async fn test_private_space_orphan() {
        // Delete group, verify post returns 404 (not public)
        let post_id = create_post_in_private_group().await;
        delete_group().await;
        assert_eq!(get_post(post_id).await.err(), DbError::NotFound("group"));
    }
}
```
