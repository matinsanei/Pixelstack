//! Minimal SMTP client (Django `send_mail` parity for transactional mail).
//!
//! No third-party mailer is vendored: plain SMTP (EHLO → MAIL → RCPT →
//! DATA → QUIT) over Tokio, enough for Mailpit/local relays and plain
//! submission servers. TLS/auth are explicit non-goals (documented —
//! production deployments front a relay on localhost, exactly what
//! `EMAIL_HOST=127.0.0.1` means in Django settings).
//!
//! Env: `RUSTIFY_SMTP_HOST` (default `127.0.0.1`), `RUSTIFY_SMTP_PORT`
//! (default `1025`), `RUSTIFY_MAIL_FROM` (default
//! `noreply@saleor-rustify.local`). Failures are returned, never panicked;
//! callers log-and-continue so a down mailer can't break registration.

use async_graphql::Error;

const SMTP_IO_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(10);

type Result<T> = std::result::Result<T, Error>;

fn mail_err(msg: impl Into<String>) -> Error {
    Error::new(format!("mail error: {}", msg.into()))
}

/// RFC 3986 percent-encoding for URL query parameter values.
fn percent_encode(input: &str) -> String {
    const HEX: &[u8; 16] = b"0123456789ABCDEF";
    let mut out = String::with_capacity(input.len());
    for &b in input.as_bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => {
                out.push(b as char);
            }
            _ => {
                out.push('%');
                out.push(HEX[(b >> 4) as usize] as char);
                out.push(HEX[(b & 0x0F) as usize] as char);
            }
        }
    }
    out
}

pub struct SmtpConfig {
    pub host: String,
    pub port: u16,
    pub from: String,
}

impl SmtpConfig {
    pub fn from_env() -> Self {
        Self {
            host: std::env::var("RUSTIFY_SMTP_HOST").unwrap_or_else(|_| "127.0.0.1".to_string()),
            port: std::env::var("RUSTIFY_SMTP_PORT")
                .ok()
                .and_then(|p| p.parse().ok())
                .unwrap_or(1025),
            from: std::env::var("RUSTIFY_MAIL_FROM")
                .unwrap_or_else(|_| "noreply@saleor-rustify.local".to_string()),
        }
    }
}

/// Send one plain-text email. Subject/body are header-sanitized (no CRLF
/// injection — Django's `sanitize_address` equivalent for our fields).
pub async fn send_mail(to: &str, subject: &str, body: &str) -> Result<()> {
    send_mail_with(SmtpConfig::from_env(), to, subject, body).await
}

pub async fn send_mail_with(cfg: SmtpConfig, to: &str, subject: &str, body: &str) -> Result<()> {
    if to.contains(['\r', '\n', '\0']) {
        return Err(mail_err("invalid recipient email"));
    }
    let to = to.trim();
    if to.is_empty() || !to.contains('@') {
        return Err(mail_err("invalid recipient email"));
    }
    if cfg.from.contains(['\r', '\n', '\0']) {
        return Err(mail_err("invalid sender email"));
    }
    let from = cfg.from.trim();
    if from.is_empty() {
        return Err(mail_err("invalid sender email"));
    }
    let clean = |s: &str| s.replace(['\r', '\n'], " ");
    let subject = clean(subject);
    let date = chrono::Utc::now().to_rfc2822();
    let msg = format!(
        "From: {from}\r\nTo: {to}\r\nSubject: {subject}\r\nDate: {date}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n{body}\r\n"
    );
    use tokio::io::{AsyncBufReadExt, BufReader};
    let stream = tokio::time::timeout(
        SMTP_IO_TIMEOUT,
        tokio::net::TcpStream::connect((cfg.host.as_str(), cfg.port)),
    )
    .await
    .map_err(|_| mail_err("smtp connect timed out"))?
    .map_err(|e| mail_err(format!("smtp connect failed: {e}")))?;
    let (rh, mut wh) = stream.into_split();
    let mut rd = BufReader::new(rh);
    let mut line = String::new();
    let mut greeting = String::new();
    tokio::time::timeout(SMTP_IO_TIMEOUT, rd.read_line(&mut greeting))
        .await
        .map_err(|_| mail_err("smtp greeting timed out"))?
        .map_err(|e| mail_err(format!("smtp read failed: {e}")))?;
    if !greeting.starts_with("220") {
        return Err(mail_err(format!("smtp bad greeting: {}", greeting.trim())));
    }
    smtp_cmd(&mut wh, &mut rd, &mut line, "EHLO saleor-rustify\r\n", "250").await?;
    smtp_cmd(&mut wh, &mut rd, &mut line, &format!("MAIL FROM:<{from}>\r\n"), "250").await?;
    smtp_cmd(&mut wh, &mut rd, &mut line, &format!("RCPT TO:<{to}>\r\n"), "250").await?;
    smtp_cmd(&mut wh, &mut rd, &mut line, "DATA\r\n", "354").await?;
    // Dot-stuff the body, then terminate.
    let stuffed = msg.replace("\r\n.", "\r\n..");
    smtp_cmd(&mut wh, &mut rd, &mut line, &format!("{stuffed}\r\n.\r\n"), "250").await?;
    if let Err(e) = smtp_cmd(&mut wh, &mut rd, &mut line, "QUIT\r\n", "221").await {
        tracing::debug!(error = ?e, "smtp QUIT failed after DATA acceptance");
    }
    Ok(())
}

/// One SMTP command round-trip (free fn so borrows end each await).
async fn smtp_cmd(
    wh: &mut tokio::net::tcp::OwnedWriteHalf,
    rd: &mut tokio::io::BufReader<tokio::net::tcp::OwnedReadHalf>,
    line: &mut String,
    s: &str,
    want: &str,
) -> std::result::Result<(), Error> {
    use tokio::io::{AsyncBufReadExt, AsyncWriteExt};
    tokio::time::timeout(SMTP_IO_TIMEOUT, wh.write_all(s.as_bytes()))
        .await
        .map_err(|_| mail_err("smtp write timed out"))?
        .map_err(|e| mail_err(format!("smtp write failed: {e}")))?;
    line.clear();
    tokio::time::timeout(SMTP_IO_TIMEOUT, rd.read_line(line))
        .await
        .map_err(|_| mail_err("smtp read timed out"))?
        .map_err(|e| mail_err(format!("smtp read failed: {e}")))?;
    if !line.starts_with(want) {
        return Err(mail_err(format!("smtp unexpected reply: {}", line.trim())));
    }
    Ok(())
}

/// Confirmation email (Django `send_account_confirmation_email`): link
/// carries the confirm token; redirect base comes from the storefront.
pub async fn send_confirmation(to: &str, redirect_url: &str, token: &str) -> Result<()> {
    let token_enc = percent_encode(token);
    let link = format!("{}/confirm?token={token_enc}", redirect_url.trim_end_matches('/'));
    send_mail(
        to,
        "Confirm your account",
        &format!("Welcome! Confirm your account by visiting:\n\n{link}\n\nThis link expires in 7 days."),
    )
    .await
}

/// Password-reset email (Django `send_password_reset_email`).
pub async fn send_password_reset(to: &str, redirect_url: &str, token: &str, email: &str) -> Result<()> {
    let token_enc = percent_encode(token);
    let email_enc = percent_encode(email);
    let link = format!(
        "{}/reset-password?token={token_enc}&email={email_enc}",
        redirect_url.trim_end_matches('/')
    );
    send_mail(
        to,
        "Reset your password",
        &format!("Reset your password by visiting:\n\n{link}\n\nThis link expires in 24 hours."),
    )
    .await
}

// ---------------------------------------------------------------------------
// Order lifecycle notifications (Django `saleor/order/notifications.py`).
// Upstream renders HTML templates through the plugin manager; this engine
// sends the same trigger points as plain-text transactional mail (same
// recipients, subjects, and key facts). Delivery is best-effort:
// `notify_order` logs SMTP failures and never fails the mutation (celery
// parity — Django's tasks retry in background, ours logs for ops pickup).
// ---------------------------------------------------------------------------

/// Trigger points mirroring Django's `send_*` notification functions.
#[derive(Debug, Clone)]
pub enum OrderNotice {
    Confirmation,
    Confirmed,
    FulfillmentCreated { tracking: String },
    FulfillmentUpdated { tracking: String },
    PaymentConfirmed,
    Canceled,
    Refunded,
}

/// Load order facts + send the notice. Never errors the caller: SMTP failure
/// is logged and swallowed (returns Ok either way — check logs for delivery).
pub async fn notify_order(
    db: &sea_orm::DatabaseConnection,
    order_id: uuid::Uuid,
    notice: OrderNotice,
) {
    if std::env::var("RUSTIFY_DISABLE_MAIL").as_deref() == Ok("1") {
        return;
    }
    use sea_orm::{EntityTrait, QuerySelect};
    let row: Option<(
        Option<i32>,
        String,
        Option<rust_decimal::Decimal>,
        String,
    )> = saleor_rustify_db::entities::order_order::Entity::find_by_id(order_id)
        .select_only()
        .column(saleor_rustify_db::entities::order_order::Column::Number)
        .column(saleor_rustify_db::entities::order_order::Column::UserEmail)
        .column(saleor_rustify_db::entities::order_order::Column::TotalGrossAmount)
        .column(saleor_rustify_db::entities::order_order::Column::Currency)
        .into_tuple()
        .one(db)
        .await
        .unwrap_or(None);
    let Some((number, email, total, currency)) = row else {
        tracing::warn!(order = %order_id, "order notice: order vanished");
        return;
    };
    if email.trim().is_empty() {
        return; // guest order without email — nothing to send to.
    }
    let total = total.unwrap_or_default();
    let number = number.map(|n| n.to_string()).unwrap_or_default();
    let (subject, body) = match notice {
        OrderNotice::Confirmation => (
            format!("Order #{number} confirmed"),
            format!(
                "Thank you for your order!\n\nOrder number: #{number}\nTotal: {total} {currency}\n\nWe will email you again once it ships."
            ),
        ),
        OrderNotice::Confirmed => (
            format!("Order #{number} confirmed by the store"),
            format!("Your order #{number} ({total} {currency}) has been confirmed and will be processed shortly."),
        ),
        OrderNotice::FulfillmentCreated { tracking } => {
            let track = if tracking.trim().is_empty() {
                String::new()
            } else {
                format!("\nTracking number: {tracking}")
            };
            (
                format!("Order #{number} is on its way"),
                format!("Good news — your order #{number} has shipped!{track}"),
            )
        }
        OrderNotice::FulfillmentUpdated { tracking } => (
            format!("Order #{number} shipment updated"),
            format!("The tracking information for your order #{number} was updated.\nTracking number: {tracking}"),
        ),
        OrderNotice::PaymentConfirmed => (
            format!("Payment received for order #{number}"),
            format!("We have received your payment of {total} {currency} for order #{number}. Thank you!"),
        ),
        OrderNotice::Canceled => (
            format!("Order #{number} canceled"),
            format!("Your order #{number} has been canceled. If you were charged, a refund will follow separately."),
        ),
        OrderNotice::Refunded => (
            format!("Order #{number} refunded"),
            format!("Your order #{number} ({total} {currency}) has been refunded."),
        ),
    };
    if let Err(e) = send_mail(&email, &subject, &body).await {
        tracing::warn!(order = %order_id, to = %email, error = ?e, "order notice: SMTP send failed");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn percent_encode_rfc3986() {
        assert_eq!(percent_encode("abc-123_XYZ.~"), "abc-123_XYZ.~");
        assert_eq!(
            percent_encode("user+tag&admin=1@example.com"),
            "user%2Btag%26admin%3D1%40example.com"
        );
        assert_eq!(percent_encode("a b/c?d#e%f"), "a%20b%2Fc%3Fd%23e%25f");
    }

    #[tokio::test]
    async fn send_mail_with_rejects_crlf_and_nul_in_addresses() {
        let cfg = SmtpConfig {
            host: "127.0.0.1".to_string(),
            port: 1025,
            from: "noreply@example.com".to_string(),
        };
        let err = send_mail_with(
            cfg,
            "user@example.com\r\nBcc: attacker@example.com",
            "subj",
            "body",
        )
        .await
        .unwrap_err();
        assert_eq!(err.message, "mail error: invalid recipient email");

        let cfg_nul = SmtpConfig {
            host: "127.0.0.1".to_string(),
            port: 1025,
            from: "noreply@example.com".to_string(),
        };
        let err = send_mail_with(cfg_nul, "user@example.com\0", "subj", "body")
            .await
            .unwrap_err();
        assert_eq!(err.message, "mail error: invalid recipient email");

        let bad_from = SmtpConfig {
            host: "127.0.0.1".to_string(),
            port: 1025,
            from: "noreply@example.com\r\nX-Injected: 1".to_string(),
        };
        let err = send_mail_with(bad_from, "user@example.com", "subj", "body")
            .await
            .unwrap_err();
        assert_eq!(err.message, "mail error: invalid sender email");

        let cfg_trailing = SmtpConfig {
            host: "127.0.0.1".to_string(),
            port: 1025,
            from: "noreply@example.com".to_string(),
        };
        let err = send_mail_with(cfg_trailing, "user@example.com\r\n", "subj", "body")
            .await
            .unwrap_err();
        assert_eq!(err.message, "mail error: invalid recipient email");

        let bad_from_trailing = SmtpConfig {
            host: "127.0.0.1".to_string(),
            port: 1025,
            from: "noreply@example.com\n".to_string(),
        };
        let err = send_mail_with(bad_from_trailing, "user@example.com", "subj", "body")
            .await
            .unwrap_err();
        assert_eq!(err.message, "mail error: invalid sender email");
    }

    #[tokio::test]
    async fn send_mail_with_ignores_quit_failure_after_data_accepted() {
        use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = listener.local_addr().unwrap().port();
        let server = tokio::spawn(async move {
            let (stream, _) = listener.accept().await.unwrap();
            let (rh, mut wh) = stream.into_split();
            let mut rd = BufReader::new(rh);
            let mut line = String::new();
            wh.write_all(b"220 mock ready\r\n").await.unwrap();
            // EHLO, MAIL FROM, RCPT TO, DATA
            for expected_reply in [
                b"250 ok\r\n".as_slice(),
                b"250 ok\r\n".as_slice(),
                b"250 ok\r\n".as_slice(),
                b"354 end with .\r\n".as_slice(),
            ] {
                line.clear();
                rd.read_line(&mut line).await.unwrap();
                wh.write_all(expected_reply).await.unwrap();
            }
            // Read DATA body until "."
            loop {
                line.clear();
                let n = rd.read_line(&mut line).await.unwrap();
                if n == 0 || line == ".\r\n" {
                    break;
                }
            }
            wh.write_all(b"250 accepted\r\n").await.unwrap();
            // Read QUIT and drop connection without sending 221
            line.clear();
            let _ = rd.read_line(&mut line).await;
        });

        let cfg = SmtpConfig {
            host: "127.0.0.1".to_string(),
            port,
            from: "noreply@example.com".to_string(),
        };
        let res = send_mail_with(cfg, "user@example.com", "subj", "body").await;
        server.await.unwrap();
        assert!(res.is_ok(), "expected Ok after DATA 250, got: {res:?}");
    }
}
