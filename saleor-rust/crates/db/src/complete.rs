//! Atomic, idempotent checkout completion (audit items R1–R7, E1, E13).
//!
//! Django's `complete_checkout` in one place: validate → mint → voucher →
//! gift cards → allocate → events → delete checkout, all or nothing.
//!
//! Lock ordering (deadlock prevention, R6) — always this sequence:
//!  1. checkout row (`FOR UPDATE`)
//!  2. gift-card rows (`FOR UPDATE` in code order via `checkout_cards_for_update`)
//!  2b. payment_transactionitem and payment_payment rows (`FOR UPDATE`, ascending id)
//!  3. voucher code row (`promotions::increase_usage` locks it)
//!  4. stock rows, ascending id (`warehouses::allocate_order_lines`)
//!
//! SHARED LOCK CONTRACT: `cancel_order` (cancel.rs) takes the SAME order —
//! order row first, then stock rows ascending by id. Any future writer that
//! touches (orders × stocks) must lock in this order or concurrent
//! complete/cancel on one variant deadlocks. No exceptions.
//!
//! Idempotency (R3/R7): an order stamped with the checkout token is the
//! completion record — replaying complete with the same token returns the
//! existing order instead of minting a second one. Webhooks fire AFTER
//! commit (R8): a fan-out failure never rolls back money, deliveries stay
//! `pending` with backoff retry instead.

use chrono::Utc;
use rust_decimal::Decimal;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, DatabaseConnection, EntityTrait,
    QueryFilter, QueryOrder, QuerySelect, Set, TransactionTrait,
    sea_query::LockType,
};
use serde_json::json;
use uuid::Uuid;

use crate::{
    catalog, checkout_store,
    entities::{
        account_address, account_user, account_user_addresses, channel_channel, checkout_checkout,
        checkout_checkoutdelivery, checkout_checkoutmetadata, order_order, order_orderevent,
        order_orderline, payment_payment, payment_transactionitem, product_product,
        product_producttranslation, product_productvariant, product_productvarianttranslation,
        warehouse_channelwarehouse, warehouse_reservation, warehouse_warehouse,
    },
    giftcards, order_store, promotions, warehouses, webhooks,
    DbError, Result,
};

fn fail(msg: impl Into<String>) -> DbError {
    DbError::Complete(msg.into())
}

fn encode_gid(kind: &str, pk: impl std::fmt::Display) -> String {
    use base64::Engine;
    base64::engine::general_purpose::STANDARD.encode(format!("{kind}:{pk}"))
}

fn address_matches(a: &account_address::Model, b: &account_address::Model) -> bool {
    a.first_name == b.first_name
        && a.last_name == b.last_name
        && a.company_name == b.company_name
        && a.street_address_1 == b.street_address_1
        && a.street_address_2 == b.street_address_2
        && a.city == b.city
        && a.city_area == b.city_area
        && a.postal_code == b.postal_code
        && a.country == b.country
        && a.country_area == b.country_area
        && a.phone == b.phone
}

/// Clone an address into a user's address book (`account_user_addresses`),
/// never sharing the order's address PK (Saleor parity). Deduplicates against
/// existing saved addresses for that user.
async fn save_user_address_copy(
    txn: &impl ConnectionTrait,
    user_id: i32,
    address_id: i32,
) -> Result<()> {
    let Some(src) = account_address::Entity::find_by_id(address_id)
        .one(txn)
        .await?
    else {
        return Ok(());
    };
    let linked_ids: Vec<i32> = account_user_addresses::Entity::find()
        .select_only()
        .column(account_user_addresses::Column::AddressId)
        .filter(account_user_addresses::Column::UserId.eq(user_id))
        .into_tuple::<i32>()
        .all(txn)
        .await?;
    if !linked_ids.is_empty() {
        let existing = account_address::Entity::find()
            .filter(account_address::Column::Id.is_in(linked_ids))
            .all(txn)
            .await?;
        if existing.iter().any(|e| address_matches(e, &src)) {
            return Ok(());
        }
    }
    let copy_id = account_address::ActiveModel {
        first_name: Set(src.first_name),
        last_name: Set(src.last_name),
        company_name: Set(src.company_name),
        street_address_1: Set(src.street_address_1),
        street_address_2: Set(src.street_address_2),
        city: Set(src.city),
        postal_code: Set(src.postal_code),
        country: Set(src.country),
        country_area: Set(src.country_area),
        phone: Set(src.phone),
        city_area: Set(src.city_area),
        metadata: Set(src.metadata),
        private_metadata: Set(src.private_metadata),
        validation_skipped: Set(src.validation_skipped),
        ..Default::default()
    }
    .insert(txn)
    .await?
    .id;
    account_user_addresses::ActiveModel {
        user_id: Set(user_id),
        address_id: Set(copy_id),
        ..Default::default()
    }
    .insert(txn)
    .await?;
    Ok(())
}

async fn variant_sku(txn: &impl ConnectionTrait, variant_id: i32) -> Result<String> {
    Ok(product_productvariant::Entity::find_by_id(variant_id)
        .select_only()
        .column(product_productvariant::Column::Sku)
        .into_tuple::<Option<String>>()
        .one(txn)
        .await?
        .flatten()
        .unwrap_or_default())
}

#[derive(Debug)]
pub struct CompleteOutcome {
    pub order_id: Uuid,
    pub number: i32,
    pub status: String,
    pub replayed: bool,
    /// Outbox delivery ids created atomically with the order. The service
    /// sends them best-effort right after commit; anything left `pending`
    /// (crash, 5xx) is picked up by the sweeper — R8.
    pub delivery_ids: Vec<i32>,
}

/// Existing completion for a checkout token (idempotency record).
async fn existing_order(
    db: &impl ConnectionTrait,
    token: Uuid,
) -> Result<Option<CompleteOutcome>> {
    let row: Option<(Uuid, i32, String)> = order_order::Entity::find()
        .select_only()
        .column(order_order::Column::Id)
        .column(order_order::Column::Number)
        .column(order_order::Column::Status)
        .filter(order_order::Column::CheckoutToken.eq(token.to_string()))
        .into_tuple()
        .one(db)
        .await?;
    Ok(row.map(|(order_id, number, status)| CompleteOutcome {
        order_id,
        number,
        status,
        replayed: true,
        delivery_ids: vec![],
    }))
}

/// Public replay lookup: an order minted from a checkout token, with the
/// header fields API layers need to answer retries. Django's
/// `checkoutComplete` returns the already-created order on replay instead
/// of 404ing (the checkout row itself is gone by then).
pub async fn find_completed_order(
    db: &DatabaseConnection,
    token: Uuid,
) -> Result<Option<(Uuid, i32, String, rust_decimal::Decimal, String)>> {
    let row: Option<(Uuid, i32, String, rust_decimal::Decimal, String)> =
        order_order::Entity::find()
            .select_only()
            .column(order_order::Column::Id)
            .column(order_order::Column::Number)
            .column(order_order::Column::Status)
            .column(order_order::Column::TotalGrossAmount)
            .column(order_order::Column::Currency)
            .filter(order_order::Column::CheckoutToken.eq(token.to_string()))
            .into_tuple()
            .one(db)
            .await?;
    Ok(row)
}

async fn write_order_event(
    txn: &impl ConnectionTrait,
    order_id: Uuid,
    event_type: &str,
    parameters: serde_json::Value,
    user_id: Option<i32>,
) -> Result<()> {
    order_orderevent::ActiveModel {
        date: Set(Utc::now().into()),
        r#type: Set(event_type.to_string()),
        user_id: Set(user_id),
        parameters: Set(parameters),
        order_id: Set(order_id),
        ..Default::default()
    }
    .insert(txn)
    .await?;
    Ok(())
}

/// Complete a checkout atomically. See module docs for the protocol.
pub async fn complete_checkout(
    db: &DatabaseConnection,
    token: Uuid,
) -> Result<CompleteOutcome> {
    complete_checkout_opts(db, token, true).await
}

/// Complete a checkout atomically with configurable payment enforcement
/// (`orderCreateFromCheckout` passes `require_payment = false`, matching
/// Saleor's unpaid order creation from checkout).
pub async fn complete_checkout_opts(
    db: &DatabaseConnection,
    token: Uuid,
    require_payment: bool,
) -> Result<CompleteOutcome> {
    // Idempotent replay first (no locks needed for the read).
    if let Some(done) = existing_order(db, token).await? {
        return Ok(done);
    }

    let txn = db.begin().await?;
    // 1. Lock the checkout row.
    let co_opt = checkout_checkout::Entity::find_by_id(token)
        .lock(LockType::Update)
        .one(&txn)
        .await?;
    let Some(_co) = co_opt else {
        // The row is gone: it never existed, or a concurrent completion
        // committed between our replay read and our lock (R7 race window —
        // in READ COMMITTED the locked read skips the deleted row).
        // Re-check the completion record before 404ing.
        if let Some(done) = existing_order(&txn, token).await? {
            txn.commit().await?;
            return Ok(done);
        }
        return Err(fail("checkout not found"));
    };
    let mut lines = crate::entities::checkout_checkoutline::Entity::find()
        .filter(crate::entities::checkout_checkoutline::Column::CheckoutId.eq(token))
        .order_by_asc(crate::entities::checkout_checkoutline::Column::CreatedAt)
        .order_by_asc(crate::entities::checkout_checkoutline::Column::Id)
        .lock(LockType::Update)
        .all(&txn)
        .await?;
    if lines.is_empty() {
        return Err(fail("checkout has no lines"));
    }
    // Re-check idempotency inside the lock (a concurrent completion may
    // have committed between our read and our lock — R7 race window).
    if let Some(done) = existing_order(&txn, token).await? {
        txn.commit().await?;
        return Ok(done);
    }
    // Re-sync catalogue prices/promotions and persist the payable total under
    // the checkout lock, so the gate and the mint evaluate the same amount.
    checkout_store::refresh_checkout_discounts_and_totals(&txn, token).await?;
    lines = crate::entities::checkout_checkoutline::Entity::find()
        .filter(crate::entities::checkout_checkoutline::Column::CheckoutId.eq(token))
        .order_by_asc(crate::entities::checkout_checkoutline::Column::CreatedAt)
        .order_by_asc(crate::entities::checkout_checkoutline::Column::Id)
        .lock(LockType::Update)
        .all(&txn)
        .await?;
    if lines.is_empty() {
        return Err(fail("checkout has no lines"));
    }
    let co = checkout_checkout::Entity::find_by_id(token)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("checkout not found"))?;
    let ch_slug = catalog::channel_slug_for_id(&txn, co.channel_id).await?;

    // Required completion preconditions (enforced here so both checkoutComplete
    // and orderCreateFromCheckout share identical validation).
    if co.email.as_deref().map(str::trim).unwrap_or("").is_empty() {
        return Err(fail("email is required to complete checkout"));
    }
    let ch_active: bool = channel_channel::Entity::find_by_id(co.channel_id)
        .select_only()
        .column(channel_channel::Column::IsActive)
        .into_tuple::<bool>()
        .one(&txn)
        .await?
        .unwrap_or(false);
    if !ch_active {
        return Err(fail("Cannot complete checkout with inactive channel."));
    }

    // Lock attached gift cards once before any coverage check or voucher
    // increment so every completion path (including zero-total / unpaid /
    // status-covered) acquires gift-card locks before the voucher row lock.
    let cards = giftcards::checkout_cards_for_update(&txn, token).await?;
    // Read the UTC date once so the coverage gate and redemption agree on
    // which gift cards are active even across a UTC midnight boundary.
    let utc_today = Utc::now().date_naive();

    // Validate attached gift cards are active/unexpired and eligible for this user.
    if !cards.is_empty() {
        let expired = cards.iter().any(|c| {
            !saleor_rustify_core::giftcard::is_active_card(
                c.is_active,
                c.expiry_date,
                utc_today,
            )
        });
        if expired {
            return Err(fail("Gift card has expired. Order placement cancelled."));
        }
        let restricted = cards.iter().any(|c| {
            c.assigned_to_email
                .as_deref()
                .map(|e| !e.trim().is_empty())
                .unwrap_or(false)
                && match co.user_id {
                    Some(uid) => c.assigned_to_id != Some(uid),
                    None => true,
                }
        });
        if restricted {
            return Err(fail("Gift card cannot be used. Order placement cancelled."));
        }
    }

    // Validate line availability, channel listings, prices, publish dates, and
    // stock (excluding this checkout's own reservations).
    {
        let mut totals_by_var: std::collections::HashMap<i32, i32> =
            std::collections::HashMap::new();
        let own_line_ids: Vec<Uuid> = lines.iter().map(|l| l.id).collect();
        for l in &lines {
            if !l.is_gift {
                *totals_by_var.entry(l.variant_id).or_insert(0) += l.quantity;
            }
        }
        if !totals_by_var.is_empty() {
            let items: Vec<(i32, i32)> = totals_by_var.into_iter().collect();
            let allow_cc =
                co.assigned_delivery_id.is_none() && co.shipping_method_id.is_none();
            let ship_country: Option<String> = match co.shipping_address_id {
                Some(aid) => account_address::Entity::find_by_id(aid)
                    .select_only()
                    .column(account_address::Column::Country)
                    .into_tuple::<String>()
                    .one(&txn)
                    .await?
                    .filter(|c| !c.is_empty()),
                None => None,
            };
            if let Err(inv) = checkout_store::validate_lines_ext_for_checkout(
                &txn,
                co.channel_id,
                &items,
                allow_cc,
                ship_country.as_deref(),
                Some(&own_line_ids),
            )
            .await
            {
                return match inv.code {
                    "INSUFFICIENT_STOCK" => {
                        let sku = match inv.variants.first().copied() {
                            Some(vid) => variant_sku(&txn, vid).await?,
                            None => String::new(),
                        };
                        Err(fail(format!("Insufficient product stock: {sku}")))
                    }
                    "UNAVAILABLE_VARIANT_IN_CHANNEL"
                    | "PRODUCT_UNAVAILABLE_FOR_PURCHASE"
                    | "PRODUCT_NOT_PUBLISHED" => {
                        Err(fail(format!("variant channel listing unavailable: {}", inv.message)))
                    }
                    _ => Err(fail(inv.message)),
                };
            }
        }
    }

    // Address & delivery preconditions (click-and-collect skips shipping_address
    // requirement but verifies the collection warehouse is still enabled/linked).
    if co.billing_address_id.is_none() {
        return Err(fail("billing address is required to complete checkout"));
    }
    let needs_shipping = checkout_store::checkout_requires_shipping(&txn, token).await?;
    if needs_shipping {
        if let Some(cp_id) = co.collection_point_id {
            let opt: Option<String> = warehouse_warehouse::Entity::find_by_id(cp_id)
                .select_only()
                .column(warehouse_warehouse::Column::ClickAndCollectOption)
                .into_tuple::<String>()
                .one(&txn)
                .await?;
            let linked = warehouse_channelwarehouse::Entity::find()
                .filter(warehouse_channelwarehouse::Column::WarehouseId.eq(cp_id))
                .filter(warehouse_channelwarehouse::Column::ChannelId.eq(co.channel_id))
                .one(&txn)
                .await?
                .is_some();
            let valid_cp = opt
                .map(|o| !o.eq_ignore_ascii_case("disabled"))
                .unwrap_or(false)
                && linked;
            if !valid_cp {
                return Err(fail(
                    "Invalid shipping method: collection point is disabled or unavailable",
                ));
            }
        } else {
            if co.shipping_address_id.is_none() {
                return Err(fail("shipping address is required to complete checkout"));
            }
            let delivery: Option<bool> = if let Some(did) = co.assigned_delivery_id {
                checkout_checkoutdelivery::Entity::find_by_id(did)
                    .select_only()
                    .column(checkout_checkoutdelivery::Column::Active)
                    .column(checkout_checkoutdelivery::Column::IsValid)
                    .into_tuple::<(bool, bool)>()
                    .one(&txn)
                    .await?
                    .map(|(active, valid)| active && valid)
            } else if co.shipping_method_id.is_some() {
                Some(true)
            } else {
                None
            };
            match delivery {
                None => return Err(fail("shipping method is required to complete checkout")),
                Some(false) => {
                    return Err(fail(
                        "Invalid shipping method: delivery method is not valid for your shipping address",
                    ));
                }
                Some(true) => {}
            }
        }
    }

    let domain = checkout_store::to_domain(&co, &lines, &ch_slug);
    let vids: Vec<i32> = lines.iter().map(|l| l.variant_id).collect();
    let pricing = catalog::checkout_pricing(&txn, &ch_slug, &vids).await?;
    let payable_total = order_store::checkout_payable_total(&txn, &domain, &pricing).await?;

    // Enforce payment / gift-card coverage before minting an order when payable total > 0.
    if require_payment && payable_total > Decimal::ZERO {
        let allow_unpaid = channel_channel::Entity::find_by_id(co.channel_id)
            .select_only()
            .column(channel_channel::Column::AllowUnpaidOrders)
            .into_tuple::<bool>()
            .one(&txn)
            .await?
            .unwrap_or(false);
        let status_covered = co.authorize_status == "full"
            || co.charge_status == "full"
            || co.charge_status == "overcharged";
        if !allow_unpaid && !status_covered {
            let tx_covered: Decimal = payment_transactionitem::Entity::find()
                .select_only()
                .column(payment_transactionitem::Column::ChargedValue)
                .column(payment_transactionitem::Column::AuthorizedValue)
                .filter(payment_transactionitem::Column::CheckoutId.eq(token))
                .filter(payment_transactionitem::Column::Currency.eq(co.currency.as_str()))
                .order_by_asc(payment_transactionitem::Column::Id)
                .lock(LockType::Update)
                .into_tuple::<(Decimal, Decimal)>()
                .all(&txn)
                .await?
                .into_iter()
                .map(|(c, a)| c + a)
                .sum();
            let legacy_covered: Decimal = payment_payment::Entity::find()
                .select_only()
                .column(payment_payment::Column::CapturedAmount)
                .column(payment_payment::Column::ExtraData)
                .filter(payment_payment::Column::CheckoutId.eq(token))
                .filter(payment_payment::Column::Currency.eq(co.currency.as_str()))
                .filter(payment_payment::Column::IsActive.eq(true))
                .filter(payment_payment::Column::ChargeStatus.is_in([
                    "partially-charged",
                    "fully-charged",
                    "partially-refunded",
                ]))
                .order_by_asc(payment_payment::Column::Id)
                .lock(LockType::Update)
                .into_tuple::<(Decimal, String)>()
                .all(&txn)
                .await?
                .into_iter()
                .map(|(captured, extra_data)| {
                    let refunded = serde_json::from_str::<serde_json::Value>(&extra_data)
                        .ok()
                        .and_then(|v| v.get("refunded").cloned())
                        .and_then(|v| {
                            if let Some(s) = v.as_str() {
                                s.parse::<Decimal>().ok()
                            } else if v.is_number() {
                                v.to_string().parse::<Decimal>().ok()
                            } else {
                                None
                            }
                        })
                        .unwrap_or(Decimal::ZERO);
                    (captured - refunded).max(Decimal::ZERO)
                })
                .sum();
            let gc_total: Decimal = cards
                .iter()
                .filter(|c| {
                    c.currency == co.currency
                        && saleor_rustify_core::giftcard::is_active_card(
                            c.is_active,
                            c.expiry_date,
                            utc_today,
                        )
                })
                .map(|c| c.current_balance_amount)
                .sum();
            let covered = tx_covered + legacy_covered + gc_total;
            if covered < payable_total {
                return Err(fail(format!(
                    "payment required: checkout is not fully paid (covered {} of {})",
                    covered, payable_total
                )));
            }
        }
    }

    // 2. Mint the order (header + lines, pre-tax — base-calculation parity).
    // Reuse the gated payable total so validation and minting share one value.
    let order = order_store::mint_from_checkout_with_total(
        &txn,
        &domain,
        co.channel_id,
        &ch_slug,
        &pricing,
        payable_total,
    )
    .await?;
    let order_id: Uuid = order.id.parse().map_err(|_| fail("minted bad order id"))?;

    // 2b. Order-promotion carry (T3): ORDER_PROMOTION discount row +
    // gift order line, same transaction as the mint.
    crate::order_promotions::carry_to_order(&txn, token, order_id).await?;

    // 2c. Guest→user + addresses (E3/E11): the order inherits the checkout's
    // identity. If the checkout was authenticated, order.user is that user;
    // otherwise the email is matched for a conversion (guest buys with an
    // existing email → order links). Billing/shipping addresses are carried
    // as-is (reused ids — checkout deletion never cascades to addresses).
    let mut final_status = order.status.as_str().to_string();
    {
        let mut order_user_id = co.user_id;
        if order_user_id.is_none() {
            if let Some(email) = co.email.clone().filter(|e| !e.is_empty()) {
                if let Some(u) = account_user::Entity::find()
                    .filter(account_user::Column::Email.eq(email))
                    .one(&txn)
                    .await?
                {
                    order_user_id = Some(u.id);
                }
            }
        }
        let collection_point_name: Option<String> = match co.collection_point_id {
            Some(cp_id) => warehouse_warehouse::Entity::find_by_id(cp_id)
                .select_only()
                .column(warehouse_warehouse::Column::Name)
                .into_tuple::<String>()
                .one(&txn)
                .await?,
            None => None,
        };
        let shipping_method_name: Option<String> = if co.shipping_method_name.is_some() {
            co.shipping_method_name.clone()
        } else if let Some(did) = co.assigned_delivery_id {
            checkout_checkoutdelivery::Entity::find_by_id(did)
                .select_only()
                .column(checkout_checkoutdelivery::Column::Name)
                .into_tuple::<String>()
                .one(&txn)
                .await?
        } else {
            None
        };
        let meta_row = checkout_checkoutmetadata::Entity::find()
            .filter(checkout_checkoutmetadata::Column::CheckoutId.eq(token))
            .one(&txn)
            .await?;
        let merged_meta = {
            let base = co.metadata.clone().unwrap_or_else(|| json!({}));
            match meta_row.as_ref() {
                Some(m) => checkout_store::merge_metadata_values(&base, &m.metadata),
                None => base,
            }
        };
        let merged_private_meta = {
            let base = co.private_metadata.clone().unwrap_or_else(|| json!({}));
            match meta_row.as_ref() {
                Some(m) => checkout_store::merge_metadata_values(&base, &m.private_metadata),
                None => base,
            }
        };
        if let Some(order_row) = order_order::Entity::find_by_id(order_id).one(&txn).await? {
            let mut am: order_order::ActiveModel = order_row.into();
            if let Some(uid) = order_user_id {
                am.user_id = Set(Some(uid));
            }
            if let Some(bid) = co.billing_address_id {
                am.billing_address_id = Set(Some(bid));
            }
            if let Some(sid) = co.shipping_address_id {
                am.shipping_address_id = Set(Some(sid));
            }
            if let Some(cp_id) = co.collection_point_id {
                am.collection_point_id = Set(Some(cp_id));
                am.collection_point_name = Set(collection_point_name);
            }
            if let Some(mid) = co.shipping_method_id {
                am.shipping_method_id = Set(Some(mid));
            }
            if shipping_method_name.is_some() {
                am.shipping_method_name = Set(shipping_method_name);
            }
            am.customer_note = Set(co.note.clone());
            am.language_code = Set(co.language_code.clone());
            am.tax_exemption = Set(co.tax_exemption);
            if co.redirect_url.is_some() {
                am.redirect_url = Set(co.redirect_url.clone());
            }
            if merged_meta != json!({}) {
                am.metadata = Set(merged_meta);
            }
            if merged_private_meta != json!({}) {
                am.private_metadata = Set(merged_private_meta);
            }
            // Saleor `orderCreateFromCheckout` always creates orders as UNCONFIRMED
            // regardless of `channel.automatically_confirm_all_new_orders`.
            if !require_payment {
                am.status = Set("unconfirmed".to_string());
                final_status = "unconfirmed".to_string();
            }
            am.updated_at = Set(Utc::now().into());
            am.update(&txn).await?;
        }
        // Save customer address copies into their address book when requested
        // (never save click-and-collect warehouse addresses).
        if let Some(uid) = order_user_id {
            if co.save_billing_address {
                if let Some(bid) = co.billing_address_id {
                    save_user_address_copy(&txn, uid, bid).await?;
                }
            }
            if co.save_shipping_address && co.collection_point_id.is_none() {
                if let Some(sid) = co.shipping_address_id {
                    save_user_address_copy(&txn, uid, sid).await?;
                }
            }
        }
    }

    // 2d. Backfill order line parity fields (`product_variant_id`,
    // `product_type_id`, `product_sku`, translated product/variant names).
    {
        let ol_rows = order_orderline::Entity::find()
            .filter(order_orderline::Column::OrderId.eq(order_id))
            .all(&txn)
            .await?;
        for ol in ol_rows {
            let Some(vid) = ol.variant_id else {
                continue;
            };
            let var_info: Option<(i32, Option<String>)> =
                product_productvariant::Entity::find_by_id(vid)
                    .select_only()
                    .column(product_productvariant::Column::ProductId)
                    .column(product_productvariant::Column::Sku)
                    .into_tuple::<(i32, Option<String>)>()
                    .one(&txn)
                    .await?;
            let Some((pid, sku)) = var_info else {
                continue;
            };
            let prod_type_id: Option<i32> = product_product::Entity::find_by_id(pid)
                .select_only()
                .column(product_product::Column::ProductTypeId)
                .into_tuple::<i32>()
                .one(&txn)
                .await?;
            let pt_name: Option<String> = product_producttranslation::Entity::find()
                .select_only()
                .column(product_producttranslation::Column::Name)
                .filter(product_producttranslation::Column::ProductId.eq(pid))
                .filter(product_producttranslation::Column::LanguageCode.eq(&co.language_code))
                .into_tuple::<Option<String>>()
                .one(&txn)
                .await?
                .flatten()
                .filter(|s| !s.is_empty());
            let vt_name: Option<String> = product_productvarianttranslation::Entity::find()
                .select_only()
                .column(product_productvarianttranslation::Column::Name)
                .filter(product_productvarianttranslation::Column::ProductVariantId.eq(vid))
                .filter(
                    product_productvarianttranslation::Column::LanguageCode.eq(&co.language_code),
                )
                .into_tuple::<String>()
                .one(&txn)
                .await?
                .filter(|s| !s.is_empty());
            let need_pvid = ol
                .product_variant_id
                .as_deref()
                .map(str::is_empty)
                .unwrap_or(true);
            let need_ptid = ol.product_type_id.is_none() && prod_type_id.is_some();
            let need_pt = pt_name.is_some() && ol.translated_product_name.is_empty();
            let need_vt = vt_name.is_some() && ol.translated_variant_name.is_empty();
            let need_sku = ol.product_sku != sku;
            if need_pvid || need_ptid || need_pt || need_vt || need_sku {
                let mut am: order_orderline::ActiveModel = ol.into();
                if need_pvid {
                    am.product_variant_id = Set(Some(encode_gid("ProductVariant", vid)));
                }
                if need_ptid {
                    am.product_type_id = Set(prod_type_id);
                }
                if need_pt {
                    if let Some(n) = pt_name {
                        am.translated_product_name = Set(n);
                    }
                }
                if need_vt {
                    if let Some(n) = vt_name {
                        am.translated_variant_name = Set(n);
                    }
                }
                if need_sku {
                    am.product_sku = Set(sku);
                }
                am.update(&txn).await?;
            }
        }
    }

    // 3. Voucher usage (locked increment, R4).
    // Guard against double-increment: order_store::mint_from_checkout_with_total
    // already increments usage and flips `is_voucher_usage_increased = true`.
    if let Some(code) = co.voucher_code.clone() {
        let already_increased = checkout_checkout::Entity::find_by_id(token)
            .one(&txn)
            .await?
            .map(|r| r.is_voucher_usage_increased)
            .unwrap_or(co.is_voucher_usage_increased);
        if !already_increased {
            let email = co.email.clone().filter(|e| !e.is_empty());
            promotions::increase_usage(&txn, &code, email.as_deref()).await?;
            if let Some(co_row) = checkout_checkout::Entity::find_by_id(token).one(&txn).await? {
                let mut co_am: checkout_checkout::ActiveModel = co_row.into();
                co_am.is_voucher_usage_increased = Set(true);
                co_am.update(&txn).await?;
            }
        }
    }

    // 4. Gift cards, greedy over active attached balances (R5).
    // Cover base: the MINTED order total (post order-promotion discount),
    // not the pre-discount domain total — Django charges gift cards on the
    // discounted total too.
    if !cards.is_empty() {
        let minted_total: Decimal = order_store::get_order_rows(&txn, order_id)
            .await?
            .map(|(h, _)| h.total_gross_amount)
            .unwrap_or(Decimal::ZERO);
        let balances: Vec<Decimal> = cards
            .iter()
            .filter(|c| {
                c.currency == co.currency
                    && saleor_rustify_core::giftcard::is_active_card(
                        c.is_active,
                        c.expiry_date,
                        utc_today,
                    )
            })
            .map(|c| c.current_balance_amount)
            .collect();
        let mut total_redeemed = Decimal::ZERO;
        let mut remaining = saleor_rustify_core::giftcard::cover_total(minted_total, &balances).0;
        for card in cards.iter().filter(|c| {
            c.currency == co.currency
                && saleor_rustify_core::giftcard::is_active_card(
                    c.is_active,
                    c.expiry_date,
                    utc_today,
                )
        }) {
            if remaining <= Decimal::ZERO {
                break;
            }
            let take = card.current_balance_amount.min(remaining);
            if take > Decimal::ZERO {
                let taken = giftcards::redeem_for_order_tx(
                    &txn,
                    &card.code,
                    Some(order_id),
                    take,
                    co.user_id,
                    utc_today,
                )
                .await?;
                if taken < take {
                    return Err(fail(format!(
                        "gift card {} balance insufficient during redemption (needed {}, got {})",
                        card.code, take, taken
                    )));
                }
                remaining -= taken;
                total_redeemed += taken;
            }
        }
        if total_redeemed > Decimal::ZERO {
            if let Some(orow) = order_order::Entity::find_by_id(order_id).one(&txn).await? {
                let new_gross = (orow.total_gross_amount - total_redeemed).max(Decimal::ZERO);
                let new_net = (orow.total_net_amount - total_redeemed).max(Decimal::ZERO);
                let mut oam: order_order::ActiveModel = orow.into();
                oam.total_gross_amount = Set(new_gross);
                oam.total_net_amount = Set(new_net);
                oam.update(&txn).await?;
            }
        }
    }

    // 5. Allocate stocks (locked, ascending id — R1/R6; E1/E13 surface here
    // as INSUFFICIENT_STOCK and roll everything back).
    let order_lines = order_store::get_order_rows(&txn, order_id)
        .await?
        .map(|(_, ls)| ls)
        .unwrap_or_default();
    let alloc_items: Vec<(Uuid, i32, i32)> = order_lines
        .iter()
        .filter_map(|l| l.variant_id.map(|v| (l.id, v, l.quantity)))
        .collect();
    let own_lines: Vec<Uuid> = lines.iter().map(|l| l.id).collect();
    if let Err(e) = warehouses::allocate_order_lines(&txn, &alloc_items, &own_lines).await {
        let msg = e.to_string();
        if let Some(rest) = msg.split("insufficient stock for variant ").nth(1) {
            let vid_str: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
            if let Ok(vid) = vid_str.parse::<i32>() {
                let sku = variant_sku(&txn, vid).await.unwrap_or_default();
                return Err(fail(format!("Insufficient product stock: {sku}")));
            }
        }
        return Err(e);
    }

    // 6. Consume this checkout's reservations (now allocations).
    if !own_lines.is_empty() {
        warehouse_reservation::Entity::delete_many()
            .filter(warehouse_reservation::Column::CheckoutLineId.is_in(own_lines))
            .exec(&txn)
            .await?;
    }

    // 7. Order event (R8/RC8 audit trail).
    write_order_event(
        &txn,
        order_id,
        "placed",
        json!({"checkout_token": token.to_string()}),
        co.user_id,
    )
    .await?;

    // 8. Payments follow the order (Django `_create_order_from_checkout`:
    // `payments.update(order=order, checkout_id=None)` for BOTH the legacy
    // Payment and the TransactionItem tables). Without this the money trail
    // detaches when `delete_checkout_row` NULLs checkout_id below, and the
    // auto-complete path (E10) would mint orders that look unpaid.
    // Order charge/authorize data mirrors the checkout's — a fully
    // authorized checkout mints a fully authorized order, same end state as
    // Django's `update_order_charge_data` on full coverage.
    payment_transactionitem::Entity::update_many()
        .col_expr(
            payment_transactionitem::Column::OrderId,
            sea_orm::sea_query::Expr::value(Some(order_id)),
        )
        .filter(payment_transactionitem::Column::CheckoutId.eq(token))
        .exec(&txn)
        .await?;
    payment_payment::Entity::update_many()
        .col_expr(
            payment_payment::Column::OrderId,
            sea_orm::sea_query::Expr::value(Some(order_id)),
        )
        .filter(payment_payment::Column::CheckoutId.eq(token))
        .exec(&txn)
        .await?;
    crate::payments::refresh_order_statuses(&txn, Some(order_id)).await?;
    // Zero-total completed checkouts are fully authorized and charged in Saleor 3.23.
    let minted_total_after: Decimal = order_order::Entity::find_by_id(order_id)
        .select_only()
        .column(order_order::Column::TotalGrossAmount)
        .into_tuple::<Decimal>()
        .one(&txn)
        .await?
        .unwrap_or(payable_total);
    if minted_total_after <= Decimal::ZERO {
        order_order::Entity::update_many()
            .col_expr(
                order_order::Column::AuthorizeStatus,
                sea_orm::sea_query::Expr::value("full"),
            )
            .col_expr(
                order_order::Column::ChargeStatus,
                sea_orm::sea_query::Expr::value("full"),
            )
            .filter(order_order::Column::Id.eq(order_id))
            .exec(&txn)
            .await?;
    }

    // 9. Delete the checkout (same end state as Django).
    checkout_store::delete_checkout_row(&txn, token).await?;

    // 10. OUTBOX writes inside the same transaction (R8): deliveries are
    // atomic with money. HTTP sending happens after commit (service,
    // best-effort) or via the sweeper — never inside this transaction.
    let payload = json!({
        "id": order_id.to_string(),
        "number": order.number,
        "status": final_status.as_str(),
        "checkout_token": token.to_string(),
    })
    .to_string();
    let mut delivery_ids =
        webhooks::trigger_event_tx(&txn, "order_created", Some(&ch_slug), &payload).await?;
    delivery_ids.extend(
        webhooks::trigger_event_tx(&txn, "checkout_completed", Some(&ch_slug), &payload).await?,
    );

    txn.commit().await?;

    Ok(CompleteOutcome {
        order_id,
        number: order.number.parse().unwrap_or(0),
        status: final_status,
        replayed: false,
        delivery_ids,
    })
}
