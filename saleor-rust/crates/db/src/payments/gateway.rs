//! PSP-driven gateway actions: authorize, charge, refund, cancel, callback, and adjustments.

use rust_decimal::Decimal;
use saleor_rustify_core::psp::{ManualPsp, Psp, PspAction, PspOutcome};
use sea_orm::{
    sea_query::{Expr, LockType},
    ColumnTrait, DatabaseConnection, EntityTrait, QueryFilter, QueryOrder, QuerySelect, Set,
    TransactionTrait,
};
use uuid::Uuid;

use super::{
    common::{gateway_err, post_actions, refresh_order_statuses, set_actions},
    events::{recalc_in, report_event, report_event_in, NewEvent},
    transaction::{view, TxnView},
};
use crate::{
    entities::{
        order_ordergrantedrefund, payment_transactionevent, payment_transactionitem,
    },
    DbError, Result,
};

/// What a PSP-driven action returned, beyond the transaction state.
#[derive(Debug)]
pub struct PspOutcomeView {
    pub txn: TxnView,
    pub action_required: bool,
    pub redirect_url: Option<String>,
}

/// Inspect the latest reservation request for `idempotency_key` and whether
/// its `psp_reference` group still holds an active reservation (no failure
/// event in that group).
/// Returns `None` if no request exists, `Some((req_key, Some(psp_ref)))` if
/// an active reservation is held, or `Some((req_key, None))` if the prior
/// reservation was released by a failure event.
async fn reservation_state(
    conn: &impl sea_orm::ConnectionTrait,
    transaction_id: i32,
    idempotency_key: &str,
    failure_event_type: &str,
) -> Result<Option<(String, Option<String>)>> {
    let base_req = format!("{idempotency_key}-req");
    let retry_prefix = format!("{base_req}-");
    let Some(req_ev) = payment_transactionevent::Entity::find()
        .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
        .filter(
            payment_transactionevent::Column::IdempotencyKey
                .eq(base_req.clone())
                .or(payment_transactionevent::Column::IdempotencyKey.starts_with(retry_prefix)),
        )
        .order_by_desc(payment_transactionevent::Column::Id)
        .one(conn)
        .await?
    else {
        return Ok(None);
    };
    let req_key = req_ev.idempotency_key.unwrap_or(base_req);
    let Some(ref_str) = req_ev.psp_reference else {
        return Ok(Some((req_key, None)));
    };
    let has_failure = payment_transactionevent::Entity::find()
        .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
        .filter(payment_transactionevent::Column::PspReference.eq(ref_str.clone()))
        .filter(payment_transactionevent::Column::Type.eq(failure_event_type))
        .one(conn)
        .await?
        .is_some();
    if has_failure {
        Ok(Some((req_key, None)))
    } else {
        Ok(Some((req_key, Some(ref_str))))
    }
}

/// The engine: validate → consult PSP → persist outcome as events.
pub async fn execute_via(
    db: &DatabaseConnection,
    transaction_id: i32,
    action: PspAction,
    amount: Decimal,
    idempotency_key: &str,
    psp: &dyn Psp,
    return_url: Option<&str>,
    psp_data: Option<&str>,
) -> Result<PspOutcomeView> {
    let verb = match action {
        PspAction::Authorize => "authorize",
        PspAction::Charge => "charge",
        PspAction::Refund => "refund",
        PspAction::Cancel => "cancel",
    };
    if amount <= Decimal::ZERO {
        return Err(gateway_err(format!("{verb} amount must be positive")));
    }
    // Sequential same-key replay: return the already-recorded outcome
    // without dispatching again or running balance checks (a replay would
    // otherwise fail because the first attempt already moved the balance).
    if success_event_exists(db, transaction_id, idempotency_key).await? {
        let v = view(db, transaction_id).await?;
        // Recovery path: if the first attempt committed the payment but its
        // post-commit order-status refresh failed, replaying the same key
        // repairs the order statuses without moving money again.
        refresh_order_statuses(db, v.order_id).await?;
        return Ok(PspOutcomeView {
            txn: v,
            action_required: false,
            redirect_url: None,
        });
    }
    // Pre-guards on SETTLED buckets (Django's clean_* equivalents). If a
    // prior `-req` reservation for this key still holds funds (e.g. process
    // stopped before PSP dispatch), skip the unlocked balance check so the
    // retry can reuse its reservation; if a prior attempt failed and released
    // its hold, keep the balance check.
    let cur = view(db, transaction_id).await?;
    let has_active_hold = matches!(
        reservation_state(db, transaction_id, idempotency_key, action.failure_event()).await?,
        Some((_, Some(_)))
    );
    if !has_active_hold {
        match action {
            PspAction::Authorize => {}
            PspAction::Charge => {
                if amount > cur.authorized {
                    return Err(gateway_err(format!(
                        "cannot charge {amount}: only {} authorized",
                        cur.authorized
                    )));
                }
            }
            PspAction::Refund => {
                // Net-bucket semantics: every refund_success already subtracted
                // `charged`, so `charged_value` alone IS the unrefunded
                // remainder (NOT charged-minus-refunded — that double-counts
                // past refunds and wrongly blocks sequential partial refunds).
                if amount > cur.charged {
                    return Err(gateway_err(format!(
                        "cannot refund {amount}: only {} charged and unrefunded",
                        cur.charged
                    )));
                }
            }
            PspAction::Cancel => {
                if amount > cur.authorized {
                    return Err(gateway_err(format!(
                        "cannot cancel {amount}: only {} authorized",
                        cur.authorized
                    )));
                }
            }
        }
    }
    let req = saleor_rustify_core::psp::PspRequest {
        action,
        amount,
        currency: cur.currency.clone(),
        idempotency_key: idempotency_key.to_string(),
        return_url: return_url.map(|s| s.to_string()),
        data: psp_data.map(|s| s.to_string()),
    };
    let mk = |t: &str, k: String, psp_ref: Option<String>| NewEvent {
        event_type: t.to_string(),
        amount,
        currency: cur.currency.clone(),
        psp_reference: psp_ref,
        message: format!("{} via {}", verb, psp.name()),
        idempotency_key: Some(k),
        include_in_calculations: true,
        related_granted_refund_id: None,
        external_url: None,
    };
    // Short transaction 1: reserve capacity under the row lock and record the
    // request, then commit. No database lock is held while the PSP is called:
    // holding this row lock across an external wait blocks every other payment
    // operation on the same transaction.
    let (order_id, req_key, active_psp_ref, is_retry_after_fail) = {
        let txn = db.begin().await?;
        let locked = payment_transactionitem::Entity::find_by_id(transaction_id)
            .lock(LockType::Update)
            .one(&txn)
            .await?
            .ok_or_else(|| {
                DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(transaction_id.to_string()))
            })?;
        // Concurrent same-key replay: the first attempt may have committed
        // while this call waited for the lock.
        if success_event_exists(&txn, transaction_id, idempotency_key).await? {
            txn.rollback().await?;
            refresh_order_statuses(db, locked.order_id).await?;
            return Ok(PspOutcomeView {
                txn: view(db, transaction_id).await?,
                action_required: false,
                redirect_url: None,
            });
        }
        let res_state =
            reservation_state(&txn, transaction_id, idempotency_key, action.failure_event())
                .await?;
        let (req_key, active_psp_ref, is_retry_after_fail) = match res_state {
            Some((existing_key, Some(existing_ref))) => (existing_key, existing_ref, false),
            other => {
                let is_retry = other.is_some();
                // Recompute the buckets under the lock, including reservations
                // committed by other in-flight operations (their pending request
                // events already reduced authorized/charged).
                let cur_buckets = view(&txn, transaction_id).await?;
                match action {
                    PspAction::Authorize => {}
                    PspAction::Charge => {
                        if amount > cur_buckets.authorized {
                            return Err(gateway_err(format!(
                                "cannot charge {amount}: only {} authorized",
                                cur_buckets.authorized
                            )));
                        }
                    }
                    PspAction::Refund => {
                        if amount > cur_buckets.charged {
                            return Err(gateway_err(format!(
                                "cannot refund {amount}: only {} charged and unrefunded",
                                cur_buckets.charged
                            )));
                        }
                    }
                    PspAction::Cancel => {
                        if amount > cur_buckets.authorized {
                            return Err(gateway_err(format!(
                                "cannot cancel {amount}: only {} authorized",
                                cur_buckets.authorized
                            )));
                        }
                    }
                }
                let (new_key, new_ref) = if is_retry {
                    let suffix = Uuid::new_v4();
                    (
                        format!("{idempotency_key}-req-{suffix}"),
                        format!("pending-{idempotency_key}-{suffix}"),
                    )
                } else {
                    (
                        format!("{idempotency_key}-req"),
                        format!("pending-{idempotency_key}"),
                    )
                };
                // Reserve the amount atomically: the lone request event parks the
                // amount in the pending bucket and removes it from the available
                // bucket, so a concurrent operation cannot spend it twice. The
                // provisional reference is replaced with the PSP's reference once
                // the PSP answers.
                report_event_in(
                    &txn,
                    transaction_id,
                    &mk(action.request_event(), new_key.clone(), Some(new_ref.clone())),
                )
                .await?;
                (new_key, new_ref, is_retry)
            }
        };
        let order_id = locked.order_id;
        txn.commit().await?;
        (order_id, req_key, active_psp_ref, is_retry_after_fail)
    };
    // The PSP call runs outside any database transaction.
    let outcome = psp.execute(&req);
    match outcome {
        PspOutcome::Completed { psp_reference } => {
            let txn = db.begin().await?;
            payment_transactionitem::Entity::find_by_id(transaction_id)
                .lock(LockType::Update)
                .one(&txn)
                .await?;
            // Move the reservation into the PSP's reference group before the
            // success event so both settle together in one recalculation.
            payment_transactionevent::Entity::update_many()
                .col_expr(
                    payment_transactionevent::Column::PspReference,
                    Expr::value(Some(psp_reference.clone())),
                )
                .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
                .filter(payment_transactionevent::Column::IdempotencyKey.eq(req_key.clone()))
                .exec(&txn)
                .await?;
            if let Err(e) = report_event_in(
                &txn,
                transaction_id,
                &mk(
                    action.success_event(),
                    format!("{idempotency_key}-ok"),
                    Some(psp_reference.clone()),
                ),
            )
            .await
            {
                if !matches!(e, DbError::SeaOrm(_)) {
                    // Preserve domain-rejection audit trail (e.g. duplicate authorization_failure)
                    // without applying post_actions, while rolling back database errors.
                    txn.commit().await?;
                }
                return Err(e);
            }
            // Persist completion metadata in the SAME transaction as the
            // success event so a replay never exposes stale actions and never
            // reapplies an obsolete action list.
            if let Some(actions) = post_actions(action) {
                set_actions(&txn, transaction_id, actions, Some(psp_reference)).await?;
            }
            txn.commit().await?;
            refresh_order_statuses(db, order_id).await?;
            Ok(PspOutcomeView {
                txn: view(db, transaction_id).await?,
                action_required: false,
                redirect_url: None,
            })
        }
        PspOutcome::Pending { psp_reference } => {
            let txn = db.begin().await?;
            payment_transactionitem::Entity::find_by_id(transaction_id)
                .lock(LockType::Update)
                .one(&txn)
                .await?;
            payment_transactionevent::Entity::update_many()
                .col_expr(
                    payment_transactionevent::Column::PspReference,
                    Expr::value(Some(psp_reference)),
                )
                .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
                .filter(payment_transactionevent::Column::IdempotencyKey.eq(req_key.clone()))
                .exec(&txn)
                .await?;
            txn.commit().await?;
            refresh_order_statuses(db, order_id).await?;
            Ok(PspOutcomeView {
                txn: view(db, transaction_id).await?,
                action_required: false,
                redirect_url: None,
            })
        }
        PspOutcome::ActionRequired {
            psp_reference,
            redirect_url,
            message,
        } => {
            let Some(challenge) = action.action_required_event() else {
                // Unsupported challenge: release the reservation and leave no
                // event behind, matching the previous behaviour.
                let txn = db.begin().await?;
                payment_transactionitem::Entity::find_by_id(transaction_id)
                    .lock(LockType::Update)
                    .one(&txn)
                    .await?;
                payment_transactionevent::Entity::delete_many()
                    .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
                    .filter(payment_transactionevent::Column::IdempotencyKey.eq(req_key.clone()))
                    .exec(&txn)
                    .await?;
                recalc_in(&txn, transaction_id).await?;
                txn.commit().await?;
                refresh_order_statuses(db, order_id).await?;
                return Err(gateway_err(format!(
                    "{verb} does not support customer challenges"
                )));
            };
            let txn = db.begin().await?;
            payment_transactionitem::Entity::find_by_id(transaction_id)
                .lock(LockType::Update)
                .one(&txn)
                .await?;
            payment_transactionevent::Entity::update_many()
                .col_expr(
                    payment_transactionevent::Column::PspReference,
                    Expr::value(Some(psp_reference.clone())),
                )
                .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
                .filter(payment_transactionevent::Column::IdempotencyKey.eq(req_key.clone()))
                .exec(&txn)
                .await?;
            let mut chal = mk(
                challenge,
                format!("{idempotency_key}-3ds"),
                Some(psp_reference),
            );
            chal.message = message;
            chal.external_url = Some(redirect_url.clone());
            report_event_in(&txn, transaction_id, &chal).await?;
            txn.commit().await?;
            refresh_order_statuses(db, order_id).await?;
            Ok(PspOutcomeView {
                txn: view(db, transaction_id).await?,
                action_required: true,
                redirect_url: Some(redirect_url),
            })
        }
        PspOutcome::Failed { error } => {
            // Record the failure in the same reference group as the active
            // request reservation (including after a Pending outcome) so the
            // pending hold is released and the buckets stay neutral.
            let fail_key = if is_retry_after_fail {
                format!("{idempotency_key}-fail-{}", Uuid::new_v4())
            } else {
                format!("{idempotency_key}-fail")
            };
            let mut fail = mk(
                action.failure_event(),
                fail_key,
                Some(active_psp_ref.clone()),
            );
            fail.message = error.clone();
            let txn = db.begin().await?;
            payment_transactionitem::Entity::find_by_id(transaction_id)
                .lock(LockType::Update)
                .one(&txn)
                .await?;
            report_event_in(&txn, transaction_id, &fail).await?;
            txn.commit().await?;
            refresh_order_statuses(db, order_id).await?;
            Err(gateway_err(format!(
                "{verb} failed at {}: {error}",
                psp.name()
            )))
        }
    }
}

/// Has a success event already been recorded for this idempotency key? Used
/// to replay a completed action instead of re-dispatching to the PSP.
async fn success_event_exists(
    db: &impl sea_orm::ConnectionTrait,
    transaction_id: i32,
    idempotency_key: &str,
) -> Result<bool> {
    Ok(payment_transactionevent::Entity::find()
        .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
        .filter(
            payment_transactionevent::Column::IdempotencyKey
                .eq(format!("{idempotency_key}-ok")),
        )
        .one(db)
        .await?
        .is_some())
}

#[derive(Debug)]
pub struct CallbackOutcome {
    pub view: TxnView,
    pub replayed: bool,
}

/// Settle a pending request or customer challenge: the PSP's async answer.
/// Validates the answer against the action's legal terminal set (Django's
/// `get_correct_event_types_based_on_request_type` port) and refuses to
/// settle twice — the second terminal event for one psp_reference replays,
/// a conflicting one errors.
pub async fn psp_callback(
    db: &DatabaseConnection,
    transaction_id: i32,
    action: PspAction,
    psp_reference: &str,
    success: bool,
    message: &str,
    idempotency_key: &str,
) -> Result<CallbackOutcome> {
    let terminal = if success {
        action.success_event()
    } else {
        action.failure_event()
    };
    let other = if success {
        action.failure_event()
    } else {
        action.success_event()
    };
    let existing: Vec<String> = payment_transactionevent::Entity::find()
        .select_only()
        .column(payment_transactionevent::Column::Type)
        .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
        .filter(payment_transactionevent::Column::PspReference.eq(psp_reference.to_string()))
        .into_tuple::<String>()
        .all(db)
        .await?;
    if !existing
        .iter()
        .any(|t| t == action.request_event() || t.ends_with("_action_required"))
    {
        return Err(gateway_err(format!(
            "no pending {} request with psp_reference {psp_reference} (UNKNOWN_REQUEST)",
            action.request_event()
        )));
    }
    if existing.iter().any(|t| t == terminal) {
        return Ok(CallbackOutcome {
            view: view(db, transaction_id).await?,
            replayed: true,
        });
    }
    if existing.iter().any(|t| t == other) {
        return Err(gateway_err(format!(
            "transaction already settled {other} for {psp_reference} (TERMINAL)"
        )));
    }
    let cur = view(db, transaction_id).await?;
    let ev = NewEvent {
        event_type: terminal.to_string(),
        amount: Decimal::ZERO, // replaced below with the request's amount
        currency: cur.currency.clone(),
        psp_reference: Some(psp_reference.to_string()),
        message: message.to_string(),
        idempotency_key: Some(format!("{idempotency_key}-fin")),
        include_in_calculations: true,
        related_granted_refund_id: None,
        external_url: None,
    };
    // The terminal event carries the REQUEST's amount (callbacks name the
    // outcome, not the money — Django groups by psp_reference and the
    // success amount settles the bucket).
    let req_amount: Option<Decimal> = payment_transactionevent::Entity::find()
        .select_only()
        .column(payment_transactionevent::Column::AmountValue)
        .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
        .filter(payment_transactionevent::Column::PspReference.eq(psp_reference.to_string()))
        .filter(payment_transactionevent::Column::Type.eq(action.request_event().to_string()))
        .into_tuple::<Decimal>()
        .one(db)
        .await?;
    let mut ev = ev;
    ev.amount = req_amount.unwrap_or(Decimal::ZERO);
    report_event(db, transaction_id, &ev).await?;
    if success {
        if let Some(actions) = post_actions(action) {
            set_actions(db, transaction_id, actions, Some(psp_reference.to_string())).await?;
        }
    }
    Ok(CallbackOutcome {
        view: view(db, transaction_id).await?,
        replayed: false,
    })
}

/// Django's escape hatch for the single-success rule: overwrite the
/// authorized bucket without a new success event.
pub async fn adjust_authorization(
    db: &DatabaseConnection,
    transaction_id: i32,
    amount: Decimal,
    idempotency_key: &str,
) -> Result<TxnView> {
    if amount < Decimal::ZERO {
        return Err(gateway_err("adjustment amount must be >= 0"));
    }
    let cur = view(db, transaction_id).await?;
    report_event(
        db,
        transaction_id,
        &NewEvent {
            event_type: "authorization_adjustment".into(),
            amount,
            currency: cur.currency,
            psp_reference: Some(Uuid::new_v4().to_string()),
            message: "authorization adjustment".into(),
            idempotency_key: Some(idempotency_key.to_string()),
            include_in_calculations: true,
            related_granted_refund_id: None,
            external_url: None,
        },
    )
    .await
}

/// Authorize funds on a transaction (manual gateway: sync request+success).
pub async fn authorize(
    db: &DatabaseConnection,
    transaction_id: i32,
    amount: Decimal,
    idempotency_key: &str,
) -> Result<TxnView> {
    Ok(execute_via(
        db,
        transaction_id,
        PspAction::Authorize,
        amount,
        idempotency_key,
        &ManualPsp,
        None,
        None,
    )
    .await?
    .txn)
}

/// Charge previously authorized funds. Guarded: never above the
/// authorized-but-uncharged remainder.
pub async fn charge(
    db: &DatabaseConnection,
    transaction_id: i32,
    amount: Decimal,
    idempotency_key: &str,
) -> Result<TxnView> {
    Ok(execute_via(
        db,
        transaction_id,
        PspAction::Charge,
        amount,
        idempotency_key,
        &ManualPsp,
        None,
        None,
    )
    .await?
    .txn)
}

/// Refund charged funds. Guarded: never above charged-minus-refunded.
pub async fn refund(
    db: &DatabaseConnection,
    transaction_id: i32,
    amount: Decimal,
    idempotency_key: &str,
) -> Result<TxnView> {
    Ok(execute_via(
        db,
        transaction_id,
        PspAction::Refund,
        amount,
        idempotency_key,
        &ManualPsp,
        None,
        None,
    )
    .await?
    .txn)
}

/// Transactional core of a sync manual refund: same guards as [`refund`],
/// request+success under one psp_reference, no transaction management.
/// Compose inside bigger atomic flows (paid cancel, return+refund).
/// Optionally links both events back to a granted-refund decision.
pub async fn refund_in(
    txn: &impl sea_orm::ConnectionTrait,
    transaction_id: i32,
    amount: Decimal,
    idempotency_key: &str,
    grant_id: Option<i32>,
) -> Result<()> {
    if amount <= Decimal::ZERO {
        return Err(gateway_err("refund amount must be positive"));
    }
    payment_transactionitem::Entity::find_by_id(transaction_id)
        .lock(LockType::Update)
        .one(txn)
        .await?
        .ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(transaction_id.to_string()))
        })?;
    if success_event_exists(txn, transaction_id, idempotency_key).await? {
        return Err(gateway_err(format!(
            "idempotency key {idempotency_key} already completed"
        )));
    }
    let cur = view(txn, transaction_id).await?;
    // Net bucket: `charged_value` is already net of refunds (see execute_via).
    if amount > cur.charged {
        return Err(gateway_err(format!(
            "cannot refund {amount}: only {} charged and unrefunded",
            cur.charged
        )));
    }
    // One psp_reference for the pair: request+success must land in the SAME
    // recalculation group, otherwise charged is subtracted twice (once as
    // pending, once as settled).
    let psp = Uuid::new_v4().to_string();
    let message = match grant_id {
        Some(g) => format!("granted refund {g}"),
        None => "manual gateway refund".to_string(),
    };
    let mk = |t: String, k: String| NewEvent {
        event_type: t,
        amount,
        currency: cur.currency.clone(),
        psp_reference: Some(psp.clone()),
        message: message.clone(),
        idempotency_key: Some(k),
        include_in_calculations: true,
        related_granted_refund_id: grant_id,
        external_url: None,
    };
    report_event_in(
        txn,
        transaction_id,
        &mk("refund_request".into(), format!("{idempotency_key}-req")),
    )
    .await?;
    report_event_in(
        txn,
        transaction_id,
        &mk("refund_success".into(), format!("{idempotency_key}-ok")),
    )
    .await?;
    Ok(())
}

/// Transactional manual charge: request+success+actions in the caller's
/// transaction, under the transaction row lock. Used by the atomic order
/// capture flow so payment, order events and totals commit together.
pub async fn charge_in(
    txn: &impl sea_orm::ConnectionTrait,
    transaction_id: i32,
    amount: Decimal,
    idempotency_key: &str,
) -> Result<()> {
    if amount <= Decimal::ZERO {
        return Err(gateway_err("charge amount must be positive"));
    }
    payment_transactionitem::Entity::find_by_id(transaction_id)
        .lock(LockType::Update)
        .one(txn)
        .await?
        .ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(transaction_id.to_string()))
        })?;
    if success_event_exists(txn, transaction_id, idempotency_key).await? {
        return Err(gateway_err(format!(
            "idempotency key {idempotency_key} already completed"
        )));
    }
    let cur = view(txn, transaction_id).await?;
    if amount > cur.authorized {
        return Err(gateway_err(format!(
            "cannot charge {amount}: only {} authorized",
            cur.authorized
        )));
    }
    let psp = Uuid::new_v4().to_string();
    let mk = |t: &str, k: String| NewEvent {
        event_type: t.to_string(),
        amount,
        currency: cur.currency.clone(),
        psp_reference: Some(psp.clone()),
        message: "charge via manual".to_string(),
        idempotency_key: Some(k),
        include_in_calculations: true,
        related_granted_refund_id: None,
        external_url: None,
    };
    report_event_in(txn, transaction_id, &mk("charge_request", format!("{idempotency_key}-req"))).await?;
    report_event_in(txn, transaction_id, &mk("charge_success", format!("{idempotency_key}-ok"))).await?;
    if let Some(actions) = post_actions(PspAction::Charge) {
        set_actions(txn, transaction_id, actions, Some(psp)).await?;
    }
    Ok(())
}

/// Transactional manual cancel: releases authorized funds in the caller's
/// transaction with the transaction row lock held.
pub async fn cancel_in(
    txn: &impl sea_orm::ConnectionTrait,
    transaction_id: i32,
    amount: Decimal,
    idempotency_key: &str,
) -> Result<()> {
    if amount <= Decimal::ZERO {
        return Err(gateway_err("cancel amount must be positive"));
    }
    payment_transactionitem::Entity::find_by_id(transaction_id)
        .lock(LockType::Update)
        .one(txn)
        .await?
        .ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(transaction_id.to_string()))
        })?;
    if success_event_exists(txn, transaction_id, idempotency_key).await? {
        return Err(gateway_err(format!(
            "idempotency key {idempotency_key} already completed"
        )));
    }
    let cur = view(txn, transaction_id).await?;
    if amount > cur.authorized {
        return Err(gateway_err(format!(
            "cannot cancel {amount}: only {} authorized",
            cur.authorized
        )));
    }
    let psp = Uuid::new_v4().to_string();
    let mk = |t: &str, k: String| NewEvent {
        event_type: t.to_string(),
        amount,
        currency: cur.currency.clone(),
        psp_reference: Some(psp.clone()),
        message: "cancel via manual".to_string(),
        idempotency_key: Some(k),
        include_in_calculations: true,
        related_granted_refund_id: None,
        external_url: None,
    };
    report_event_in(txn, transaction_id, &mk("cancel_request", format!("{idempotency_key}-req"))).await?;
    report_event_in(txn, transaction_id, &mk("cancel_success", format!("{idempotency_key}-ok"))).await?;
    if let Some(actions) = post_actions(PspAction::Cancel) {
        set_actions(txn, transaction_id, actions, Some(psp)).await?;
    }
    Ok(())
}

/// Refund on behalf of a granted-refund decision: same guards as
/// [`refund`], but the request+success pair is linked back to the grant so
/// status derivation (`granted_refunds::refresh_grant_status`) can find it.
pub async fn refund_for_grant(
    db: &DatabaseConnection,
    transaction_id: i32,
    amount: Decimal,
    idempotency_key: &str,
    grant_id: i32,
) -> Result<TxnView> {
    use sea_orm::{sea_query::LockType, TransactionTrait};
    let txn = db.begin().await?;
    // Acquire the grant lock before the transaction lock (same order as
    // `granted_refunds::execute_granted_refund_in`) so concurrent refunds
    // cannot deadlock on `related_granted_refund_id` FK checks.
    let _ = order_ordergrantedrefund::Entity::find_by_id(grant_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?;
    refund_in(
        &txn,
        transaction_id,
        amount,
        idempotency_key,
        Some(grant_id),
    )
    .await?;
    txn.commit().await?;
    let v = view(db, transaction_id).await?;
    refresh_order_statuses(db, v.order_id).await?;
    Ok(v)
}

/// Cancel authorized-but-uncharged funds.
pub async fn cancel(
    db: &DatabaseConnection,
    transaction_id: i32,
    amount: Decimal,
    idempotency_key: &str,
) -> Result<TxnView> {
    Ok(execute_via(
        db,
        transaction_id,
        PspAction::Cancel,
        amount,
        idempotency_key,
        &ManualPsp,
        None,
        None,
    )
    .await?
    .txn)
}

/// Staff/app requested action on a transaction (Django
/// `transactionRequestAction`): CHARGE/REFUND/CANCEL through the given PSP.
/// Cancel ignores the amount; charge/refund move real money via execute_via
/// guards (never above remainder).
pub async fn request_action(
    db: &DatabaseConnection,
    transaction_id: i32,
    action: PspAction,
    amount: Decimal,
    idempotency_key: &str,
    psp: &dyn Psp,
    message: Option<String>,
) -> Result<TxnView> {
    // Cancel voids the whole authorization: a zero amount means "all of it".
    let amount = if matches!(action, PspAction::Cancel) && amount <= Decimal::ZERO {
        view(db, transaction_id).await?.authorized
    } else {
        amount
    };
    execute_via(
        db,
        transaction_id,
        action,
        amount,
        idempotency_key,
        psp,
        None,
        None,
    )
    .await?;
    if let Some(msg) = message.filter(|m| !m.trim().is_empty()) {
        // Annotate the request event (Django surfaces refundReason this way).
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
        if let Some(ev) = payment_transactionevent::Entity::find()
            .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
            .filter(
                payment_transactionevent::Column::IdempotencyKey.eq(idempotency_key.to_string()),
            )
            .order_by_desc(payment_transactionevent::Column::Id)
            .one(db)
            .await?
        {
            let mut am: payment_transactionevent::ActiveModel = ev.into();
            am.message = Set(Some(msg));
            use sea_orm::ActiveModelTrait;
            am.update(db).await?;
        }
    }
    Ok(view(db, transaction_id).await?)
}
