//! Common helpers for catalog writes.

use chrono::Utc;
use sea_orm::{ConnectionTrait, Statement};

use crate::{DbError, Result};

pub fn now() -> sea_orm::prelude::DateTimeWithTimeZone {
    Utc::now().into()
}

pub async fn exec(db: &impl ConnectionTrait, sql: &str, params: Vec<sea_orm::Value>) -> Result<u64> {
    let st = Statement::from_sql_and_values(sea_orm::DatabaseBackend::Postgres, sql, params);
    Ok(db.execute(st).await.map_err(DbError::SeaOrm)?.rows_affected())
}

/// Best-effort plaintext for EditorJS JSON descriptions (Saleor's
/// `description_plaintext` feeds search; exact JS sanitizer not ported).
pub fn plaintext_of(desc_json: &str) -> String {
    fn collect(v: &serde_json::Value, out: &mut Vec<String>) {
        match v {
            serde_json::Value::Object(map) => {
                if let Some(serde_json::Value::String(t)) = map.get("text") {
                    let trimmed = t.trim();
                    if !trimmed.is_empty() {
                        out.push(trimmed.to_string());
                    }
                }
                for (k, val) in map {
                    if k != "text" {
                        collect(val, out);
                    }
                }
            }
            serde_json::Value::Array(arr) => {
                for item in arr {
                    collect(item, out);
                }
            }
            _ => {}
        }
    }
    let Ok(val) = serde_json::from_str::<serde_json::Value>(desc_json) else {
        return String::new();
    };
    let mut parts = Vec::new();
    collect(&val, &mut parts);
    parts.join(" ")
}

pub async fn slug_taken(db: &impl ConnectionTrait, table: &str, slug: &str, not_id: Option<i32>) -> Result<bool> {
    let sql = match not_id {
        Some(_) => format!("SELECT 1 FROM {table} WHERE slug = $1 AND id <> $2 LIMIT 1"),
        None => format!("SELECT 1 FROM {table} WHERE slug = $1 LIMIT 1"),
    };
    let mut params: Vec<sea_orm::Value> = vec![slug.to_string().into()];
    if let Some(n) = not_id {
        params.push(n.into());
    }
    let st = Statement::from_sql_and_values(sea_orm::DatabaseBackend::Postgres, sql, params);
    Ok(db.query_one(st).await.map_err(DbError::SeaOrm)?.is_some())
}
