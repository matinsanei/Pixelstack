//! PSP-driven gateway actions: authorize, charge, refund, cancel, callback, and adjustments.

use rust_decimal::Decimal;
use saleor_rustify_core::psp::{ManualPsp, Psp, PspAction, PspOutcome};
use sea_orm::{ColumnTrait, DatabaseConnection, EntityTrait, QueryFilter, QuerySelect, Set};
use uuid::Uuid;

use super::{
    common::{gateway_err, post_actions, refresh_order_statuses, set_actions},
    events::{recalc_in, report_event, report_event_in, NewEvent},
    transaction::{view, TxnView},
};
use crate::{
    entities::{order_ordergrantedrefund, payment_transactionevent, payment_transactionitem},
    DbError, Result,
};

/// What a PSP-driven action returned, beyond the transaction state.
#[derive(Debug)]
pub struct PspOutcomeView {
    pub txn: TxnView,
    pub action_required: bool,
    pub redirect_url: Option<String>,
}

/// Mark a previously inserted request event as excluded from calculations
/// and recompute transaction buckets (used when a paired follow-up event
/// fails with an audit-preserving `Custom` error).
async fn deactivate_request_in(
    txn: &impl sea_orm::ConnectionTrait,
    transaction_id: i32,
    request_type: &str,
    req_key: &str,
) -> Result<()> {
    if let Some(req_ev) = payment_transactionevent::Entity::find()
        .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
        .filter(payment_transactionevent::Column::Type.eq(request_type))
        .filter(payment_transactionevent::Column::IdempotencyKey.eq(req_key))
        .one(txn)
        .await?
    {
        use sea_orm::ActiveModelTrait;
        let mut am: payment_transactionevent::ActiveModel = req_ev.into();
        am.include_in_calculations = Set(false);
        am.update(txn).await?;
        recalc_in(txn, transaction_id).await?;
    }
    Ok(())
}

/// The engine: validate → reserve → consult PSP (no DB lock held) → settle outcome.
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
    let req_key = format!("{idempotency_key}-req");
    let ok_key = format!("{idempotency_key}-ok");
    let chal_key = format!("{idempotency_key}-3ds");
    let fail_key = format!("{idempotency_key}-fail");

    // Phase 1: short FOR UPDATE transaction to check idempotency, validate guards, and reserve.
    use sea_orm::{sea_query::LockType, TransactionTrait};
    let txn = db.begin().await?;
    payment_transactionitem::Entity::find_by_id(transaction_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(transaction_id.to_string()))
        })?;
    let cur = view(&txn, transaction_id).await?;

    if let Some(ok_ev) = payment_transactionevent::Entity::find()
        .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
        .filter(payment_transactionevent::Column::Type.eq(action.success_event()))
        .filter(payment_transactionevent::Column::IdempotencyKey.eq(ok_key.clone()))
        .one(&txn)
        .await?
    {
        if ok_ev.amount_value != amount {
            return Err(gateway_err(format!(
                "idempotency key {idempotency_key} already used with amount {}",
                ok_ev.amount_value
            )));
        }
        txn.commit().await?;
        let v = view(db, transaction_id).await?;
        refresh_order_statuses(db, v.order_id).await?;
        return Ok(PspOutcomeView {
            txn: v,
            action_required: false,
            redirect_url: None,
        });
    }

    if let Some(fail_ev) = payment_transactionevent::Entity::find()
        .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
        .filter(payment_transactionevent::Column::Type.eq(action.failure_event()))
        .filter(payment_transactionevent::Column::IdempotencyKey.eq(fail_key.clone()))
        .one(&txn)
        .await?
    {
        if fail_ev.amount_value != amount {
            return Err(gateway_err(format!(
                "idempotency key {idempotency_key} already used with amount {}",
                fail_ev.amount_value
            )));
        }
        let reason = fail_ev.message.unwrap_or_else(|| "payment failed".to_string());
        return Err(gateway_err(format!("{verb} failed at {}: {reason}", psp.name())));
    }

    if let Some(challenge) = action.action_required_event() {
        if let Some(chal) = payment_transactionevent::Entity::find()
            .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
            .filter(payment_transactionevent::Column::Type.eq(challenge.to_string()))
            .filter(payment_transactionevent::Column::IdempotencyKey.eq(chal_key.clone()))
            .one(&txn)
            .await?
        {
            if chal.amount_value != amount {
                return Err(gateway_err(format!(
                    "idempotency key {idempotency_key} already used with amount {}",
                    chal.amount_value
                )));
            }
            let settled = match chal.psp_reference.as_ref() {
                Some(psp_ref) => {
                    payment_transactionevent::Entity::find()
                        .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
                        .filter(payment_transactionevent::Column::PspReference.eq(psp_ref.clone()))
                        .filter(payment_transactionevent::Column::Type.is_in([
                            action.success_event().to_string(),
                            action.failure_event().to_string(),
                        ]))
                        .filter(payment_transactionevent::Column::IncludeInCalculations.eq(true))
                        .one(&txn)
                        .await?
                }
                None => None,
            };
            if let Some(settled_ev) = settled {
                if settled_ev.r#type == action.failure_event() {
                    let reason = settled_ev
                        .message
                        .unwrap_or_else(|| "challenge declined".to_string());
                    return Err(gateway_err(format!("{verb} failed: {reason}")));
                }
                return Ok(PspOutcomeView {
                    txn: cur,
                    action_required: false,
                    redirect_url: None,
                });
            }
            return Ok(PspOutcomeView {
                txn: cur,
                action_required: true,
                redirect_url: chal.external_url,
            });
        }
    }

    if let Some(req_ev) = payment_transactionevent::Entity::find()
        .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
        .filter(payment_transactionevent::Column::Type.eq(action.request_event()))
        .filter(payment_transactionevent::Column::IdempotencyKey.eq(req_key.clone()))
        .filter(payment_transactionevent::Column::IncludeInCalculations.eq(true))
        .one(&txn)
        .await?
    {
        if req_ev.amount_value != amount {
            return Err(gateway_err(format!(
                "idempotency key {idempotency_key} already used with amount {}",
                req_ev.amount_value
            )));
        }
        if let Some(psp_ref) = req_ev.psp_reference.as_ref() {
            if let Some(fail_ev) = payment_transactionevent::Entity::find()
                .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
                .filter(payment_transactionevent::Column::PspReference.eq(psp_ref.clone()))
                .filter(payment_transactionevent::Column::Type.eq(action.failure_event()))
                .one(&txn)
                .await?
            {
                let reason = fail_ev.message.unwrap_or_else(|| "payment failed".to_string());
                return Err(gateway_err(format!("{verb} failed: {reason}")));
            }
            return Ok(PspOutcomeView {
                txn: cur,
                action_required: false,
                redirect_url: None,
            });
        }
        return Err(gateway_err(
            "operation is still in flight or failed to settle (ALREADY_IN_PROGRESS)",
        ));
    }

    if cur.authorize_pending > Decimal::ZERO
        || cur.charge_pending > Decimal::ZERO
        || cur.refund_pending > Decimal::ZERO
        || cur.cancel_pending > Decimal::ZERO
    {
        return Err(gateway_err(
            "transaction has an operation in flight; wait for its callback (ALREADY_IN_PROGRESS)",
        ));
    }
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

    // Reserve the operation in a short transaction so concurrent callers see *_pending > 0
    // without holding the DB connection/row lock across the external PSP HTTP call.
    if let Err(e) = report_event_in(
        &txn,
        transaction_id,
        &mk(action.request_event(), req_key.clone(), None),
    )
    .await
    {
        let _ = txn.commit().await;
        return Err(e);
    }
    txn.commit().await?;

    // Phase 2: external PSP call with no DB lock held.
    let req = saleor_rustify_core::psp::PspRequest {
        action,
        amount,
        currency: cur.currency.clone(),
        idempotency_key: idempotency_key.to_string(),
        return_url: return_url.map(|s| s.to_string()),
        data: psp_data.map(|s| s.to_string()),
    };
    let outcome = psp.execute(&req);

    // Phase 3: settle under a fresh FOR UPDATE transaction.
    let txn2 = db.begin().await?;
    payment_transactionitem::Entity::find_by_id(transaction_id)
        .lock(LockType::Update)
        .one(&txn2)
        .await?
        .ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(transaction_id.to_string()))
        })?;

    let attach_psp_ref = |psp_ref: Option<String>| async {
        if let Some(req_ev) = payment_transactionevent::Entity::find()
            .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
            .filter(payment_transactionevent::Column::Type.eq(action.request_event()))
            .filter(payment_transactionevent::Column::IdempotencyKey.eq(req_key.clone()))
            .one(&txn2)
            .await?
        {
            use sea_orm::ActiveModelTrait;
            let mut am: payment_transactionevent::ActiveModel = req_ev.into();
            am.psp_reference = Set(psp_ref);
            am.update(&txn2).await?;
        }
        Ok::<(), DbError>(())
    };

    match outcome {
        PspOutcome::Completed { psp_reference } => {
            attach_psp_ref(Some(psp_reference.clone())).await?;
            let sp = txn2.begin().await?;
            if let Err(e) = report_event_in(
                &sp,
                transaction_id,
                &mk(
                    action.success_event(),
                    ok_key.clone(),
                    Some(psp_reference.clone()),
                ),
            )
            .await
            {
                if matches!(e, DbError::SeaOrm(sea_orm::DbErr::Custom(_))) {
                    sp.commit().await?;
                    deactivate_request_in(&txn2, transaction_id, action.request_event(), &req_key)
                        .await?;
                    txn2.commit().await?;
                } else {
                    let _ = sp.rollback().await;
                    let _ = txn2.rollback().await;
                }
                return Err(e);
            }
            sp.commit().await?;
            if let Some(actions) = post_actions(action) {
                set_actions(&txn2, transaction_id, actions, Some(psp_reference)).await?;
            }
            txn2.commit().await?;
            let v = view(db, transaction_id).await?;
            refresh_order_statuses(db, v.order_id).await?;
            Ok(PspOutcomeView {
                txn: v,
                action_required: false,
                redirect_url: None,
            })
        }
        PspOutcome::Pending { psp_reference } => {
            attach_psp_ref(Some(psp_reference)).await?;
            recalc_in(&txn2, transaction_id).await?;
            txn2.commit().await?;
            let v = view(db, transaction_id).await?;
            refresh_order_statuses(db, v.order_id).await?;
            Ok(PspOutcomeView {
                txn: v,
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
                deactivate_request_in(&txn2, transaction_id, action.request_event(), &req_key)
                    .await?;
                txn2.commit().await?;
                return Err(gateway_err(format!(
                    "{verb} does not support customer challenges"
                )));
            };
            attach_psp_ref(Some(psp_reference.clone())).await?;
            let mut chal = mk(challenge, chal_key.clone(), Some(psp_reference));
            chal.message = message;
            chal.external_url = Some(redirect_url.clone());
            let sp = txn2.begin().await?;
            if let Err(e) = report_event_in(&sp, transaction_id, &chal).await {
                if matches!(e, DbError::SeaOrm(sea_orm::DbErr::Custom(_))) {
                    sp.commit().await?;
                    deactivate_request_in(&txn2, transaction_id, action.request_event(), &req_key)
                        .await?;
                    txn2.commit().await?;
                } else {
                    let _ = sp.rollback().await;
                    let _ = txn2.rollback().await;
                }
                return Err(e);
            }
            sp.commit().await?;
            txn2.commit().await?;
            let v = view(db, transaction_id).await?;
            refresh_order_statuses(db, v.order_id).await?;
            Ok(PspOutcomeView {
                txn: v,
                action_required: true,
                redirect_url: Some(redirect_url),
            })
        }
        PspOutcome::Failed { error } => {
            deactivate_request_in(&txn2, transaction_id, action.request_event(), &req_key).await?;
            let mut fail = mk(action.failure_event(), fail_key, None);
            fail.message = error.clone();
            let _ = report_event_in(&txn2, transaction_id, &fail).await;
            let _ = txn2.commit().await;
            Err(gateway_err(format!(
                "{verb} failed at {}: {error}",
                psp.name()
            )))
        }
    }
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
    use sea_orm::TransactionTrait;
    let txn = db.begin().await?;
    if let Err(e) = report_event_in(&txn, transaction_id, &ev).await {
        if matches!(e, DbError::SeaOrm(sea_orm::DbErr::Custom(_))) {
            if let Some(req_ev) = payment_transactionevent::Entity::find()
                .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
                .filter(payment_transactionevent::Column::Type.eq(action.request_event()))
                .filter(
                    payment_transactionevent::Column::PspReference.eq(psp_reference.to_string()),
                )
                .filter(payment_transactionevent::Column::IncludeInCalculations.eq(true))
                .one(&txn)
                .await?
            {
                use sea_orm::ActiveModelTrait;
                let mut am: payment_transactionevent::ActiveModel = req_ev.into();
                am.include_in_calculations = Set(false);
                am.update(&txn).await?;
                recalc_in(&txn, transaction_id).await?;
            }
            let _ = txn.commit().await;
        } else {
            let _ = txn.rollback().await;
        }
        return Err(e);
    }
    if success {
        if let Some(actions) = post_actions(action) {
            set_actions(&txn, transaction_id, actions, Some(psp_reference.to_string())).await?;
        }
    }
    txn.commit().await?;
    let v = view(db, transaction_id).await?;
    refresh_order_statuses(db, v.order_id).await?;
    Ok(CallbackOutcome {
        view: v,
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

/// Atomically capture up to `max_amount` of authorized funds under the
/// transaction row's `FOR UPDATE` lock, returning the amount actually captured.
/// Transactional core of [`capture_up_to`]: locks the transaction row `FOR UPDATE`
/// and captures up to `max_amount` from its remaining authorized balance inside an
/// existing transaction.
pub async fn capture_up_to_in(
    txn: &impl sea_orm::ConnectionTrait,
    transaction_id: i32,
    max_amount: Decimal,
    idempotency_key: &str,
) -> Result<Decimal> {
    if max_amount <= Decimal::ZERO {
        return Ok(Decimal::ZERO);
    }
    use sea_orm::sea_query::LockType;
    crate::entities::payment_transactionitem::Entity::find_by_id(transaction_id)
        .lock(LockType::Update)
        .one(txn)
        .await?
        .ok_or_else(|| {
            crate::DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(transaction_id.to_string()))
        })?;
    let cur = view(txn, transaction_id).await?;
    let take = cur.authorized.min(max_amount);
    if take <= Decimal::ZERO {
        return Ok(Decimal::ZERO);
    }
    let psp = Uuid::new_v4().to_string();
    let mk = |t: String, k: String| NewEvent {
        event_type: t,
        amount: take,
        currency: cur.currency.clone(),
        psp_reference: Some(psp.clone()),
        message: "manual gateway capture".to_string(),
        idempotency_key: Some(k),
        include_in_calculations: true,
        related_granted_refund_id: None,
        external_url: None,
    };
    report_event_in(
        txn,
        transaction_id,
        &mk("charge_request".into(), format!("{idempotency_key}-req")),
    )
    .await?;
    report_event_in(
        txn,
        transaction_id,
        &mk("charge_success".into(), format!("{idempotency_key}-ok")),
    )
    .await?;
    if let Some(actions) = post_actions(PspAction::Charge) {
        set_actions(txn, transaction_id, actions, Some(psp)).await?;
    }
    Ok(take)
}

pub async fn capture_up_to(
    db: &DatabaseConnection,
    transaction_id: i32,
    max_amount: Decimal,
    idempotency_key: &str,
) -> Result<Decimal> {
    if max_amount <= Decimal::ZERO {
        return Ok(Decimal::ZERO);
    }
    use sea_orm::TransactionTrait;
    let txn = db.begin().await?;
    let take = capture_up_to_in(&txn, transaction_id, max_amount, idempotency_key).await?;
    txn.commit().await?;
    if take > Decimal::ZERO {
        let cur = view(db, transaction_id).await?;
        refresh_order_statuses(db, cur.order_id).await?;
    }
    Ok(take)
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
    use sea_orm::sea_query::LockType;
    payment_transactionitem::Entity::find_by_id(transaction_id)
        .lock(LockType::Update)
        .one(txn)
        .await?
        .ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(transaction_id.to_string()))
        })?;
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

/// The `refund_success` event linked to a grant, if any. This is the only
/// evidence that the grant's refund actually ran.
async fn linked_success_event(
    db: &impl sea_orm::ConnectionTrait,
    grant_id: i32,
) -> Result<Option<payment_transactionevent::Model>> {
    Ok(payment_transactionevent::Entity::find()
        .filter(payment_transactionevent::Column::RelatedGrantedRefundId.eq(grant_id))
        .filter(payment_transactionevent::Column::Type.eq("refund_success"))
        .one(db)
        .await?)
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
    let grant = order_ordergrantedrefund::Entity::find_by_id(grant_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| gateway_err(format!("granted refund {grant_id} not found")))?;
    // Completion evidence must be an event linked to THIS grant, not any
    // refund on the same transaction: a shared idempotency key can dedupe the
    // writes while an unrelated refund is already charged.
    let recorded = linked_success_event(&txn, grant_id).await?;
    let already_done = grant.status == "success" || recorded.is_some();
    if already_done {
        let Some(ev) = recorded else {
            txn.commit().await?;
            return Err(gateway_err(format!(
                "granted refund {grant_id} is marked as refunded but has no linked refund event; reconcile it before retrying"
            )));
        };
        if ev.transaction_id != transaction_id {
            txn.commit().await?;
            return Err(gateway_err(format!(
                "granted refund {grant_id} already recorded on transaction {} rather than {transaction_id}",
                ev.transaction_id
            )));
        }
        if ev.amount_value != amount {
            txn.commit().await?;
            return Err(gateway_err(format!(
                "granted refund {grant_id} already refunded {} {}; a different amount cannot be refunded",
                ev.amount_value, ev.currency
            )));
        }
        // Also covers pre-existing linked events written under an older key.
        crate::granted_refunds::refresh_grant_status(&txn, grant_id).await?;
        txn.commit().await?;
        let v = view(db, transaction_id).await?;
        // Repair stored order coverage even on the replay path: an earlier
        // attempt may have committed the refund but failed to refresh it.
        refresh_order_statuses(db, v.order_id).await?;
        return Ok(v);
    }
    // Scope the idempotency key to the grant so a generic refund using the
    // same key cannot deduplicate this grant's events.
    let scoped_key = format!("grant-{grant_id}:{idempotency_key}");
    refund_in(&txn, transaction_id, amount, &scoped_key, Some(grant_id)).await?;
    // The write can dedupe into an existing event without recording anything
    // here; refuse to report success unless this grant now has its event.
    if linked_success_event(&txn, grant_id).await?.is_none() {
        return Err(gateway_err(format!(
            "no refund event was recorded for granted refund {grant_id}"
        )));
    }
    crate::granted_refunds::refresh_grant_status(&txn, grant_id).await?;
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
    let req_key = format!("{idempotency_key}-req");
    let was_replay = payment_transactionevent::Entity::find()
        .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
        .filter(payment_transactionevent::Column::IdempotencyKey.eq(req_key.clone()))
        .one(db)
        .await?
        .is_some();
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
    if !was_replay {
        if let Some(msg) = message.filter(|m| !m.trim().is_empty()) {
            // Annotate the newly created request event (Django surfaces refundReason this way)
            // without overwriting an earlier request's stored reason on replay.
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
            if let Some(ev) = payment_transactionevent::Entity::find()
                .filter(payment_transactionevent::Column::TransactionId.eq(transaction_id))
                .filter(payment_transactionevent::Column::IdempotencyKey.eq(req_key))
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
    }
    Ok(view(db, transaction_id).await?)
}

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
    use sea_orm::sea_query::LockType;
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
    use sea_orm::sea_query::LockType;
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
