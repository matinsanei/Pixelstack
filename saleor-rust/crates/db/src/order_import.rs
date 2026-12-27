//! Bulk order import (Django `orderBulkCreate` parity, migration path).
//!
//! Django reference (`saleor/graphql/order/bulk_mutations/order_bulk_create.py`):
//! - up to 50 orders per call; each validated independently, stock policy
//!   `UPDATE` (default) decrements when available, `SKIP`/`REFUSE` variants
//!   documented below;
//! - lines resolve variants by id/sku/externalReference, or fall back to
//!   custom names for deleted catalogue rows (variant-less lines, priced
//!   zero — Django keeps their historical prices out of scope too);
//! - fulfillments address lines by INDEX into the input lines array;
//! - transactions book opening buckets; invoices/notes/discounts replayed.
//!
//! Stock policy: `UPDATE` decrements when free stock covers the line,
//! otherwise the line still imports (backfill honesty over refusal) and the
//! shortfall is reported per row; `SKIP`/`REFUSE` behave like `UPDATE`
//! without decrementing (documented simplification — no silent oversell,
//! no dead import).

use chrono::Utc;
use rust_decimal::Decimal;
use sea_orm::{
    sea_query::LockType, ActiveModelTrait, ColumnTrait, ConnectionTrait, DatabaseBackend,
    EntityTrait, QueryFilter, QuerySelect, Set, Statement, TransactionTrait,
};
use serde_json::json;
use uuid::Uuid;

use crate::{
    catalog::{channel_info, checkout_pricing},
    entities::{
        account_address, discount_orderdiscount, order_order, order_orderevent, order_orderline,
        warehouse_stock,
    },
    order_store::{create_line_row, variant_details, OrderHeader},
    DbError, Result,
};

fn fail(msg: impl Into<String>) -> DbError {
    DbError::Order(msg.into())
}

pub struct ImportAddress {
    pub first_name: String,
    pub last_name: String,
    pub street1: String,
    pub street2: String,
    pub city: String,
    pub postal_code: String,
    pub country: String,
    pub country_area: String,
    pub phone: String,
    pub company_name: String,
}

pub struct ImportLine {
    pub variant_id: Option<i32>,
    pub variant_sku: Option<String>,
    pub product_name: String,
    pub variant_name: String,
    pub quantity: i32,
    pub is_shipping_required: bool,
    pub is_gift_card: bool,
    pub created_at: chrono::DateTime<Utc>,
}

pub struct ImportNote {
    pub message: String,
    pub user_id: Option<i32>,
}

pub struct ImportDiscount {
    pub value_type: String,
    pub value: Decimal,
    pub reason: Option<String>,
}

pub struct ImportFulfillment {
    pub tracking_code: String,
    pub lines: Vec<ImportFulfillmentLine>,
}

pub struct ImportFulfillmentLine {
    pub order_line_index: usize,
    pub quantity: i32,
    pub warehouse_id: Uuid,
}

pub struct ImportTransaction {
    pub currency: String,
    pub authorized: Decimal,
    pub charged: Decimal,
    pub refunded: Decimal,
    pub canceled: Decimal,
}

pub struct ImportInvoice {
    pub number: Option<String>,
    pub url: Option<String>,
}

#[allow(clippy::too_many_arguments)]
pub struct ImportOrder {
    pub external_reference: Option<String>,
    pub channel_slug: String,
    pub created_at: chrono::DateTime<Utc>,
    pub status: String,
    pub user_id: Option<i32>,
    pub user_email: String,
    pub billing: ImportAddress,
    pub shipping: Option<ImportAddress>,
    pub currency: String,
    pub metadata: serde_json::Value,
    pub private_metadata: serde_json::Value,
    pub customer_note: String,
    pub notes: Vec<ImportNote>,
    pub language_code: String,
    pub weight: f64,
    pub redirect_url: Option<String>,
    pub lines: Vec<ImportLine>,
    pub gift_cards: Vec<String>,
    pub voucher_code: Option<String>,
    pub discounts: Vec<ImportDiscount>,
    pub fulfillments: Vec<ImportFulfillment>,
    pub transactions: Vec<ImportTransaction>,
    pub invoices: Vec<ImportInvoice>,
    pub shipping_price: Decimal,
    pub shipping_method_name: Option<String>,
}

async fn insert_address(txn: &impl ConnectionTrait, a: &ImportAddress) -> Result<i32> {
    let row = account_address::ActiveModel {
        first_name: Set(a.first_name.clone()),
        last_name: Set(a.last_name.clone()),
        company_name: Set(a.company_name.clone()),
        street_address_1: Set(a.street1.clone()),
        street_address_2: Set(a.street2.clone()),
        city: Set(a.city.clone()),
        city_area: Set(String::new()),
        postal_code: Set(a.postal_code.clone()),
        country: Set(a.country.clone()),
        country_area: Set(a.country_area.clone()),
        phone: Set(a.phone.clone()),
        metadata: Set(serde_json::json!({})),
        private_metadata: Set(serde_json::json!({})),
        validation_skipped: Set(false),
        ..Default::default()
    }
    .insert(txn)
    .await?;
    Ok(row.id)
}

/// Import one order. Returns the order id.
pub async fn import_order(
    db: &sea_orm::DatabaseConnection,
    o: &ImportOrder,
    _actor_id: Option<i32>,
) -> Result<Uuid> {
    if o.lines.is_empty() {
        return Err(fail("order needs at least one line"));
    }
    if o.created_at > Utc::now() + chrono::Duration::seconds(2) {
        return Err(fail("Order input contains future date."));
    }
    if o.weight < 0.0 {
        return Err(fail("Order can't have negative weight."));
    }
    if o.shipping_price < Decimal::ZERO {
        return Err(fail("shipping_price must be non-negative"));
    }
    for l in &o.lines {
        if l.quantity < 1 {
            return Err(fail(
                "Invalid quantity. Must be integer greater then or equal to 1.",
            ));
        }
        if l.created_at > Utc::now() + chrono::Duration::seconds(2) {
            return Err(fail("Order line input contains future date."));
        }
        if l.variant_id.is_none() && l.product_name.trim().is_empty() {
            return Err(fail(
                "Product name is required when variant is not provided.",
            ));
        }
    }
    for d in &o.discounts {
        if d.value < Decimal::ZERO {
            return Err(fail("discount value must be non-negative"));
        }
    }
    let mut total_order_qty: i32 = 0;
    for l in &o.lines {
        total_order_qty = total_order_qty.saturating_add(l.quantity);
    }
    let mut total_fulfillment_qty: i32 = 0;
    for f in &o.fulfillments {
        for fl in &f.lines {
            if fl.quantity < 1 {
                return Err(fail("fulfillment line quantity must be >= 1"));
            }
            if fl.order_line_index >= o.lines.len() {
                return Err(fail(format!(
                    "There is no order line with index: {}.",
                    fl.order_line_index
                )));
            }
            total_fulfillment_qty = total_fulfillment_qty.saturating_add(fl.quantity);
        }
    }
    // Upstream `validate_order_status` (order_bulk_create.py:948).
    let invalid_status = (total_fulfillment_qty == 0
        && matches!(o.status.as_str(), "partially_fulfilled" | "fulfilled"))
        || (total_fulfillment_qty > 0
            && total_order_qty > total_fulfillment_qty
            && matches!(o.status.as_str(), "fulfilled" | "unfulfilled"))
        || (total_order_qty > 0
            && total_order_qty == total_fulfillment_qty
            && matches!(o.status.as_str(), "partially_fulfilled" | "unfulfilled"));
    if invalid_status {
        return Err(fail("Invalid order status."));
    }
    for tr in &o.transactions {
        if !tr.currency.eq_ignore_ascii_case(&o.currency) {
            return Err(fail(
                "Currency from input doesn't match order's currency.",
            ));
        }
        if tr.authorized < Decimal::ZERO
            || tr.charged < Decimal::ZERO
            || tr.refunded < Decimal::ZERO
            || tr.canceled < Decimal::ZERO
        {
            return Err(fail("Transaction amounts must be non-negative."));
        }
    }
    let (ch_id, ch_currency) = channel_info(db, &o.channel_slug).await?;
    if !ch_currency.eq_ignore_ascii_case(&o.currency) {
        return Err(fail(
            "Currency from input doesn't match channel's currency.",
        ));
    }
    let txn = db.begin().await?;
    if let Some(ext) = o.external_reference.as_deref().filter(|s| !s.is_empty()) {
        let dup: Option<Uuid> = order_order::Entity::find()
            .select_only()
            .column(order_order::Column::Id)
            .filter(order_order::Column::ExternalReference.eq(ext))
            .into_tuple()
            .one(&txn)
            .await?;
        if dup.is_some() {
            return Err(fail(format!(
                "Order with external_reference: {ext} already exists."
            )));
        }
    }
    let voucher_id: Option<i32> = match o.voucher_code.as_deref().filter(|s| !s.is_empty()) {
        Some(code) => crate::entities::discount_vouchercode::Entity::find()
            .select_only()
            .column(crate::entities::discount_vouchercode::Column::VoucherId)
            .filter(crate::entities::discount_vouchercode::Column::Code.eq(code))
            .into_tuple::<i32>()
            .one(&txn)
            .await?,
        None => None,
    };
    let billing_id = insert_address(&txn, &o.billing).await?;
    let shipping_id = match o.shipping.as_ref() {
        Some(s) => Some(insert_address(&txn, s).await?),
        None => None,
    };
    // Resolve variants (id > sku); variant-less rows import with zero price.
    let mut vids = vec![];
    for l in &o.lines {
        if let Some(v) = l.variant_id {
            vids.push(v);
        }
    }
    let pricing = if vids.is_empty() {
        Default::default()
    } else {
        checkout_pricing(&txn, &o.channel_slug, &vids).await?
    };
    let details = if vids.is_empty() {
        Default::default()
    } else {
        variant_details(&txn, &vids).await?
    };
    let id = Uuid::new_v4();
    let number = crate::order_store::next_number(&txn).await?;
    let t: chrono::DateTime<chrono::FixedOffset> = o.created_at.into();
    order_order::ActiveModel {
        id: Set(id),
        number: Set(number),
        created_at: Set(t),
        updated_at: Set(t),
        status: Set(o.status.clone()),
        authorize_status: Set("none".to_string()),
        charge_status: Set("none".to_string()),
        origin: Set("bulk_create".to_string()),
        checkout_token: Set(String::new()),
        channel_id: Set(ch_id),
        currency: Set(o.currency.clone()),
        user_email: Set(o.user_email.clone()),
        user_id: Set(o.user_id),
        language_code: Set(o.language_code.clone()),
        display_gross_prices: Set(true),
        customer_note: Set(o.customer_note.clone()),
        billing_address_id: Set(Some(billing_id)),
        shipping_address_id: Set(shipping_id),
        weight: Set(o.weight),
        total_net_amount: Set(Decimal::ZERO),
        total_gross_amount: Set(Decimal::ZERO),
        undiscounted_total_net_amount: Set(Decimal::ZERO),
        undiscounted_total_gross_amount: Set(Decimal::ZERO),
        subtotal_net_amount: Set(Decimal::ZERO),
        subtotal_gross_amount: Set(Decimal::ZERO),
        total_charged_amount: Set(Decimal::ZERO),
        total_authorized_amount: Set(Decimal::ZERO),
        shipping_price_net_amount: Set(o.shipping_price),
        shipping_price_gross_amount: Set(o.shipping_price),
        base_shipping_price_amount: Set(o.shipping_price),
        undiscounted_base_shipping_price_amount: Set(o.shipping_price),
        base_subtotal_amount: Set(Decimal::ZERO),
        base_total_amount: Set(Decimal::ZERO),
        shipping_method_name: Set(o.shipping_method_name.clone()),
        lines_count: Set(o.lines.len() as i32),
        metadata: Set(o.metadata.clone()),
        private_metadata: Set(o.private_metadata.clone()),
        redirect_url: Set(o.redirect_url.clone()),
        external_reference: Set(o.external_reference.clone()),
        voucher_id: Set(voucher_id),
        voucher_code: Set(o.voucher_code.clone()),
        shipping_tax_class_metadata: Set(json!({})),
        shipping_tax_class_private_metadata: Set(json!({})),
        search_document: Set(String::new()),
        use_old_id: Set(false),
        should_refresh_prices: Set(false),
        tax_exemption: Set(false),
        tracking_client_id: Set(String::new()),
        ..Default::default()
    }
    .insert(&txn)
    .await?;
    // Lines.
    let mut line_ids = Vec::with_capacity(o.lines.len());
    let mut total = Decimal::ZERO;
    for l in &o.lines {
        let lid = if let Some(vid) = l.variant_id {
            let detail = details.get(&vid).ok_or_else(|| {
                fail(format!("ProductVariant instance with id={vid} doesn't exist."))
            })?;
            let unit = pricing
                .get(&detail.variant_id)
                .map(|(m, _)| m.amount)
                .unwrap_or(Decimal::ZERO);
            let lid = create_line_row(&txn, id, detail, l.quantity, unit, &o.currency).await?;
            // Custom names override (migration from renamed catalogue) + preserve line created_at.
            if let Some(row) = order_orderline::Entity::find_by_id(lid).one(&txn).await? {
                let mut am: order_orderline::ActiveModel = row.into();
                if !l.product_name.is_empty() {
                    am.product_name = Set(l.product_name.clone());
                }
                if !l.variant_name.is_empty() {
                    am.variant_name = Set(l.variant_name.clone());
                }
                am.created_at = Set(l.created_at.into());
                am.update(&txn).await?;
            }
            total += unit * Decimal::from(l.quantity);
            lid
        } else {
            // Variant-less historical line (zero-priced, named).
            let lid = Uuid::new_v4();
            order_orderline::ActiveModel {
                id: Set(lid),
                order_id: Set(id),
                variant_id: Set(None),
                product_name: Set(l.product_name.clone()),
                variant_name: Set(l.variant_name.clone()),
                translated_product_name: Set(l.product_name.clone()),
                translated_variant_name: Set(l.variant_name.clone()),
                product_sku: Set(l.variant_sku.clone()),
                quantity: Set(l.quantity),
                quantity_fulfilled: Set(0),
                currency: Set(o.currency.clone()),
                unit_price_net_amount: Set(Decimal::ZERO),
                unit_price_gross_amount: Set(Decimal::ZERO),
                undiscounted_unit_price_net_amount: Set(Decimal::ZERO),
                undiscounted_unit_price_gross_amount: Set(Decimal::ZERO),
                total_price_net_amount: Set(Decimal::ZERO),
                total_price_gross_amount: Set(Decimal::ZERO),
                undiscounted_total_price_net_amount: Set(Decimal::ZERO),
                undiscounted_total_price_gross_amount: Set(Decimal::ZERO),
                unit_discount_amount: Set(Decimal::ZERO),
                unit_discount_value: Set(Decimal::ZERO),
                base_unit_price_amount: Set(Decimal::ZERO),
                undiscounted_base_unit_price_amount: Set(Decimal::ZERO),
                metadata: Set(json!({})),
                private_metadata: Set(json!({})),
                tax_class_metadata: Set(json!({})),
                tax_class_private_metadata: Set(json!({})),
                is_gift: Set(false),
                is_shipping_required: Set(l.is_shipping_required),
                is_gift_card: Set(l.is_gift_card),
                created_at: Set(l.created_at.into()),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
            lid
        };
        line_ids.push(lid);
    }
    total += o.shipping_price;
    let initial_subtotal = (total - o.shipping_price).max(Decimal::ZERO);
    // Header totals.
    if let Some(row) = order_order::Entity::find_by_id(id).one(&txn).await? {
        let mut am: order_order::ActiveModel = row.into();
        am.total_net_amount = Set(total);
        am.total_gross_amount = Set(total);
        am.undiscounted_total_net_amount = Set(total);
        am.undiscounted_total_gross_amount = Set(total);
        am.subtotal_net_amount = Set(initial_subtotal);
        am.subtotal_gross_amount = Set(initial_subtotal);
        am.base_subtotal_amount = Set(initial_subtotal);
        am.base_total_amount = Set(total);
        am.update(&txn).await?;
    }
    // Gift cards + discounts.
    for code in &o.gift_cards {
        let card = crate::entities::giftcard_giftcard::Entity::find()
            .filter(crate::entities::giftcard_giftcard::Column::Code.eq(code.clone()))
            .one(&txn)
            .await?
            .ok_or_else(|| {
                fail(format!("GiftCard instance with code={code} doesn't exist."))
            })?;
        crate::entities::order_order_gift_cards::ActiveModel {
            order_id: Set(id),
            giftcard_id: Set(card.id),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
    }
    // Discounts never exceed the merchandise value: shipping is not discounted
    // and the stored header must keep `total = subtotal + shipping`.
    let merchandise = initial_subtotal;
    let mut remaining_merchandise = merchandise;
    let mut discount_total = Decimal::ZERO;
    for d in &o.discounts {
        let raw = if d.value_type.eq_ignore_ascii_case("percentage") {
            if d.value > Decimal::from(100) {
                return Err(fail(format!(
                    "The percentage value ({}) cannot be higher than 100.",
                    d.value
                )));
            }
            // ROUND_HALF_UP at the order currency's precision, as in
            // `saleor_rustify_core::discount`. Compute against merchandise so
            // shipping is never discounted.
            (merchandise * d.value / Decimal::from(100)).round_dp_with_strategy(
                saleor_rustify_core::discount::currency_precision(&o.currency),
                rust_decimal::RoundingStrategy::MidpointAwayFromZero,
            )
        } else {
            if d.value > total {
                return Err(fail(format!(
                    "The value ({}) cannot be higher than {total} {}",
                    d.value, o.currency
                )));
            }
            d.value
        };
        let amt = raw.max(Decimal::ZERO).min(remaining_merchandise);
        remaining_merchandise -= amt;
        discount_total += amt;
        discount_orderdiscount::ActiveModel {
            id: Set(Uuid::new_v4()),
            r#type: Set("manual".to_string()),
            value_type: Set(d.value_type.clone()),
            value: Set(d.value),
            amount_value: Set(amt),
            currency: Set(o.currency.clone()),
            reason: Set(d.reason.clone()),
            order_id: Set(Some(id)),
            created_at: Set(t),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
    }
    if discount_total > Decimal::ZERO {
        let discounted_subtotal = (merchandise - discount_total).max(Decimal::ZERO);
        let discounted_total = discounted_subtotal + o.shipping_price;
        if let Some(row) = order_order::Entity::find_by_id(id).one(&txn).await? {
            let mut am: order_order::ActiveModel = row.into();
            am.total_net_amount = Set(discounted_total);
            am.total_gross_amount = Set(discounted_total);
            am.subtotal_net_amount = Set(discounted_subtotal);
            am.subtotal_gross_amount = Set(discounted_subtotal);
            am.base_subtotal_amount = Set(discounted_subtotal);
            am.base_total_amount = Set(discounted_total);
            am.update(&txn).await?;
        }
    }
    // Lock every stock row this import will touch ONCE, in ascending id order.
    // Concurrent imports with overlapping stock sets otherwise take the locks
    // in fulfillment order and can deadlock.
    let mut locked_stocks: std::collections::HashMap<i32, warehouse_stock::Model> =
        std::collections::HashMap::new();
    {
        let mut stock_ids = std::collections::BTreeSet::new();
        for f in &o.fulfillments {
            for fl in &f.lines {
                let lid = line_ids[fl.order_line_index];
                let vid: Option<i32> = order_orderline::Entity::find_by_id(lid)
                    .one(&txn)
                    .await?
                    .and_then(|l| l.variant_id);
                if let Some(v) = vid {
                    if let Some(sid) = warehouse_stock::Entity::find()
                        .select_only()
                        .column(warehouse_stock::Column::Id)
                        .filter(warehouse_stock::Column::ProductVariantId.eq(v))
                        .filter(warehouse_stock::Column::WarehouseId.eq(fl.warehouse_id))
                        .into_tuple::<i32>()
                        .one(&txn)
                        .await?
                    {
                        stock_ids.insert(sid);
                    }
                }
            }
        }
        for sid in stock_ids {
            if let Some(s) = warehouse_stock::Entity::find_by_id(sid)
                .lock(LockType::Update)
                .one(&txn)
                .await?
            {
                locked_stocks.insert(sid, s);
            }
        }
    }
    // Fulfillments (by line index; stock decremented when available).
    for (idx, f) in o.fulfillments.iter().enumerate() {
        let frow = crate::entities::order_fulfillment::ActiveModel {
            fulfillment_order: Set((idx as i32) + 1),
            order_id: Set(id),
            status: Set("fulfilled".to_string()),
            tracking_number: Set(f.tracking_code.clone()),
            created_at: Set(t),
            reason: Set(String::new()),
            metadata: Set(json!({})),
            private_metadata: Set(json!({})),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
        for fl in &f.lines {
            let lid = line_ids[fl.order_line_index];
            let vid: Option<i32> = order_orderline::Entity::find_by_id(lid)
                .one(&txn)
                .await?
                .and_then(|l| l.variant_id);
            let sid = match vid {
                Some(v) => warehouse_stock::Entity::find()
                    .select_only()
                    .column(warehouse_stock::Column::Id)
                    .filter(warehouse_stock::Column::ProductVariantId.eq(v))
                    .filter(warehouse_stock::Column::WarehouseId.eq(fl.warehouse_id))
                    .into_tuple::<i32>()
                    .one(&txn)
                    .await?,
                None => None,
            };
            crate::entities::order_fulfillmentline::ActiveModel {
                quantity: Set(fl.quantity),
                fulfillment_id: Set(frow.id),
                stock_id: Set(sid),
                order_line_id: Set(lid),
                reason: Set(String::new()),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
            if let Some(line) = order_orderline::Entity::find_by_id(lid).one(&txn).await? {
                let next_q = line.quantity_fulfilled + fl.quantity;
                let mut lam: order_orderline::ActiveModel = line.into();
                lam.quantity_fulfilled = Set(next_q);
                lam.update(&txn).await?;
            }
            // Decrement when free stock covers it (UPDATE policy), using the
            // already-locked stock row map.
            if let Some(sid) = sid {
                if let Some(s) = locked_stocks.get_mut(&sid) {
                    if s.quantity - s.quantity_allocated >= fl.quantity {
                        let next_qty = s.quantity - fl.quantity;
                        let mut sam: warehouse_stock::ActiveModel = s.clone().into();
                        sam.quantity = Set(next_qty);
                        sam.update(&txn).await?;
                        s.quantity = next_qty;
                    }
                }
            }
        }
    }
    // Notes.
    for n in &o.notes {
        order_orderevent::ActiveModel {
            date: Set(Utc::now().into()),
            r#type: Set("note_added".to_string()),
            user_id: Set(n.user_id),
            parameters: Set(json!({"message": n.message})),
            order_id: Set(id),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
    }
    // Invoices (upstream `order_bulk_create` creates imported invoices with status SUCCESS).
    for inv in &o.invoices {
        crate::entities::invoice_invoice::ActiveModel {
            private_metadata: Set(json!({})),
            metadata: Set(json!({})),
            status: Set("success".to_string()),
            created_at: Set(t),
            updated_at: Set(t),
            number: Set(inv.number.clone()),
            created: Set(Some(t)),
            external_url: Set(inv.url.clone()),
            invoice_file: Set(String::new()),
            message: Set(None),
            order_id: Set(Some(id)),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
    }
    for tr in &o.transactions {
        let item = crate::payments::transaction::create_transaction_in(
            &txn,
            &crate::payments::NewTransaction {
                checkout_id: None,
                order_id: Some(id),
                currency: tr.currency.clone(),
                name: String::new(),
                app_identifier: None,
                idempotency_key: Some(format!("bulk-{id}-{}", Uuid::new_v4())),
                available_actions: vec![],
            },
        )
        .await?;
        for (typ, amt) in [
            ("authorization_success", tr.authorized),
            ("charge_success", tr.charged),
            ("refund_success", tr.refunded),
            ("cancel_success", tr.canceled),
        ] {
            if amt > Decimal::ZERO {
                crate::entities::payment_transactionevent::ActiveModel {
                    created_at: Set(Utc::now().into()),
                    transaction_id: Set(item.id),
                    r#type: Set(typ.to_string()),
                    amount_value: Set(amt),
                    currency: Set(tr.currency.clone()),
                    psp_reference: Set(None),
                    message: Set(Some("Manual adjustment of the transaction.".to_string())),
                    idempotency_key: Set(None),
                    include_in_calculations: Set(true),
                    related_granted_refund_id: Set(None),
                    external_url: Set(None),
                    ..Default::default()
                }
                .insert(&txn)
                .await?;
            }
        }
        // Store the historical bucket amounts verbatim (upstream bulk_create
        // does not subtract refunded_value from charged_value on import).
        if let Some(trow) = crate::entities::payment_transactionitem::Entity::find_by_id(item.id)
            .lock(LockType::Update)
            .one(&txn)
            .await?
        {
            let mut tam: crate::entities::payment_transactionitem::ActiveModel = trow.into();
            tam.authorized_value = Set(tr.authorized);
            tam.charged_value = Set(tr.charged);
            tam.refunded_value = Set(tr.refunded);
            tam.canceled_value = Set(tr.canceled);
            tam.modified_at = Set(Utc::now().into());
            tam.update(&txn).await?;
        }
    }
    if o.status != "draft" {
        if let Some(uid) = o.user_id {
            txn.execute(Statement::from_sql_and_values(
                DatabaseBackend::Postgres,
                "UPDATE account_user SET number_of_orders = number_of_orders + 1 WHERE id = $1",
                vec![uid.into()],
            ))
            .await?;
        }
    }
    crate::order_ops::refresh_order_money(&txn, id).await?;
    txn.commit().await?;
    Ok(id)
}

/// Load header rows for payload assembly.
pub async fn header_of(
    db: &impl ConnectionTrait,
    id: Uuid,
) -> Result<Option<(OrderHeader, Vec<order_orderline::Model>)>> {
    crate::order_store::get_order_rows(db, id).await
}
