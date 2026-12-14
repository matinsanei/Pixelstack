//! Security utilities: one-time tokens, login throttling, and maintenance pruning.

use sea_orm::{ConnectionTrait, DatabaseConnection, TransactionTrait};
use std::sync::atomic::{AtomicBool, Ordering};

use super::common::fail;
use crate::{DbError, Result};

/// The token table DDL takes `ACCESS EXCLUSIVE`; run it at startup (and at
/// most once per process) instead of on every token request.
static TOKEN_SCHEMA_READY: AtomicBool = AtomicBool::new(false);

fn token_lookup_hash(raw: &str) -> String {
    use sha2::{Digest, Sha256};
    use std::fmt::Write;
    let digest = Sha256::digest(raw.as_bytes());
    let mut hex = String::with_capacity(64);
    for byte in digest {
        let _ = write!(&mut hex, "{byte:02x}");
    }
    hex
}

pub async fn ensure_token_table(db: &DatabaseConnection) -> Result<()> {
    if TOKEN_SCHEMA_READY.load(Ordering::Acquire) {
        return Ok(());
    }
    let stmts = [
        "CREATE TABLE IF NOT EXISTS rustygod_account_token (\
           token_hash TEXT PRIMARY KEY, token_lookup TEXT NOT NULL DEFAULT '', \
           user_id INTEGER NOT NULL REFERENCES account_user(id) DEFERRABLE INITIALLY DEFERRED,\
           kind TEXT NOT NULL, payload TEXT NOT NULL DEFAULT '', \
           expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())",
        "ALTER TABLE rustygod_account_token ADD COLUMN IF NOT EXISTS token_lookup TEXT NOT NULL DEFAULT ''",
        "CREATE INDEX IF NOT EXISTS idx_rustygod_account_token_lookup ON rustygod_account_token (kind, token_lookup)",
    ];
    for sql in stmts {
        match db
            .execute(sea_orm::Statement::from_string(
                sea_orm::DatabaseBackend::Postgres,
                sql.to_string(),
            ))
            .await
        {
            Ok(_) => {}
            Err(e) if e.to_string().contains("already exists") => {}
            Err(e) => return Err(DbError::SeaOrm(e)),
        }
    }
    TOKEN_SCHEMA_READY.store(true, Ordering::Release);
    Ok(())
}

/// Issue a single-use token; returns the raw token (once — never stored).
pub async fn issue_token(
    db: &DatabaseConnection,
    kind: &str,
    user_id: i32,
    ttl_hours: i64,
    payload: &str,
) -> Result<String> {
    ensure_token_table(db).await?;
    let raw: String = {
        use rand::Rng;
        const B: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
        let mut rng = rand::thread_rng();
        (0..32)
            .map(|_| B[rng.gen_range(0..B.len())] as char)
            .collect()
    };
    let hash = saleor_rustify_core::auth::hash_password(&raw);
    let lookup = token_lookup_hash(&raw);
    db.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "INSERT INTO rustygod_account_token (token_hash, token_lookup, user_id, kind, payload, expires_at) \
         VALUES ($1, $2, $3, $4, $5, now() + make_interval(hours => $6)) \
         ON CONFLICT (token_hash) DO NOTHING",
        [
            hash.into(),
            lookup.into(),
            user_id.into(),
            kind.into(),
            payload.into(),
            (ttl_hours as i32).into(),
        ],
    ))
    .await?;
    Ok(raw)
}

/// Consume a token (kind-checked, expiry-checked, single-use via
/// SELECT..FOR UPDATE + DELETE in one transaction). Returns (user_id, payload).
pub async fn consume_token(db: &DatabaseConnection, kind: &str, raw: &str) -> Result<(i32, String)> {
    ensure_token_table(db).await?;
    let lookup = token_lookup_hash(raw);
    let txn = db.begin().await?;
    let mut rows = txn
        .query_all(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT token_hash, user_id, payload, expires_at FROM rustygod_account_token \
             WHERE kind = $1 AND token_lookup = $2 AND expires_at > now() FOR UPDATE",
            [kind.into(), lookup.into()],
        ))
        .await?;
    if rows.is_empty() {
        // Pre-upgrade rows have an empty lookup (the PBKDF2 hash cannot be
        // reversed to backfill SHA256(raw)). Bound the legacy scan to
        // unexpired rows of this kind; new tokens always carry a lookup, so
        // this set only shrinks as the 7-day lifetime expires.
        rows = txn
            .query_all(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT token_hash, user_id, payload, expires_at FROM rustygod_account_token \
                 WHERE kind = $1 AND token_lookup = '' AND expires_at > now() \
                 ORDER BY created_at DESC LIMIT 20 FOR UPDATE",
                [kind.into()],
            ))
            .await?;
    }
    let mut hit: Option<(String, i32, String)> = None;
    for r in rows {
        let hash: String = r.try_get("", "token_hash")?;
        if matches!(saleor_rustify_core::auth::verify_password(raw, &hash), saleor_rustify_core::auth::PasswordCheck::Ok) {
            hit = Some((hash, r.try_get("", "user_id")?, r.try_get("", "payload")?));
            break;
        }
    }
    let Some((hash, user_id, payload)) = hit else {
        txn.rollback().await?;
        return Err(fail("invalid or expired token"));
    };
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "DELETE FROM rustygod_account_token WHERE token_hash = $1",
        [hash.into()],
    ))
    .await?;
    txn.commit().await?;
    Ok((user_id, payload))
}

/// `rustygod_login_attempt`: Django `saleor/account/throttling.py` parity —
/// per-IP and per-IP+user exponential backoff, 2h window, success clears.
/// We never sleep in the request path (a blocked worker slot is a DoS
/// gift); over-limit attempts are rejected outright.
pub async fn ensure_throttle_table(db: &DatabaseConnection) -> Result<()> {
    match db
        .execute(sea_orm::Statement::from_string(
            sea_orm::DatabaseBackend::Postgres,
            "CREATE TABLE IF NOT EXISTS rustygod_login_attempt (\
               ip TEXT NOT NULL, email_key TEXT NOT NULL DEFAULT '', \
               attempts INTEGER NOT NULL DEFAULT 1, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), \
               PRIMARY KEY (ip, email_key))"
                .to_string(),
        ))
        .await
    {
        Ok(_) => Ok(()),
        Err(e) if e.to_string().contains("already exists") => Ok(()),
        Err(e) => Err(DbError::SeaOrm(e)),
    }
}

fn email_key(email: &str) -> String {
    email.trim().to_lowercase()
}

async fn attempt_count(db: &impl ConnectionTrait, ip: &str, key: &str) -> Result<i64> {
    let rows = db
        .query_all(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT COALESCE(SUM(attempts), 0) AS n FROM rustygod_login_attempt \
             WHERE ip = $1 AND email_key = $2 AND updated_at > now() - make_interval(hours => 2)",
            [ip.into(), key.into()],
        ))
        .await?;
    Ok(rows.first().and_then(|r| r.try_get::<i64>("", "n").ok()).unwrap_or(0))
}

/// Reject when Django would still be backing off: ≥100 IP-wide or ≥10
/// IP+user failures inside 2h. Otherwise Ok (the 1s+ MIN_DELAY pacing is
/// the caller's sleep-free concern — we simply don't add artificial delay).
pub async fn throttle_check(db: &DatabaseConnection, ip: &str, email: &str) -> Result<()> {
    ensure_throttle_table(db).await?;
    let ip_n = attempt_count(db, ip, "").await?;
    if ip_n >= 100 {
        return Err(fail("too many login attempts from this address, try again later"));
    }
    let user_n = attempt_count(db, ip, &email_key(email)).await?;
    if user_n >= 10 {
        return Err(fail("too many login attempts, try again later"));
    }
    Ok(())
}

pub async fn throttle_fail(db: &DatabaseConnection, ip: &str, email: &str) -> Result<()> {
    ensure_throttle_table(db).await?;
    let user_key = email_key(email);
    let mut keys = vec![""];
    if !user_key.is_empty() {
        keys.push(user_key.as_str());
    }
    for key in keys {
        db.execute(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "INSERT INTO rustygod_login_attempt (ip, email_key, attempts) VALUES ($1, $2, 1) \
             ON CONFLICT (ip, email_key) DO UPDATE SET attempts = rustygod_login_attempt.attempts + 1, updated_at = now()",
            [ip.into(), key.into()],
        ))
        .await?;
    }
    Ok(())
}

pub async fn throttle_clear(db: &DatabaseConnection, ip: &str, email: &str) -> Result<()> {
    ensure_throttle_table(db).await?;
    db.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "DELETE FROM rustygod_login_attempt WHERE ip = $1 AND (email_key = '' OR email_key = $2)",
        [ip.into(), email_key(email).into()],
    ))
    .await?;
    Ok(())
}

/// Prune expired one-time tokens + stale throttle rows (cheap daily beat).
pub async fn prune_security_tables(db: &DatabaseConnection) -> Result<u64> {
    ensure_token_table(db).await?;
    ensure_throttle_table(db).await?;
    let a = db
        .execute(sea_orm::Statement::from_string(
            sea_orm::DatabaseBackend::Postgres,
            "DELETE FROM rustygod_account_token WHERE expires_at <= now()".to_string(),
        ))
        .await?;
    let b = db
        .execute(sea_orm::Statement::from_string(
            sea_orm::DatabaseBackend::Postgres,
            "DELETE FROM rustygod_login_attempt WHERE updated_at <= now() - make_interval(hours => 2)".to_string(),
        ))
        .await?;
    Ok(a.rows_affected() + b.rows_affected())
}
