//! Compile Saleor `OrderWhereInput` / `DraftOrderWhereInput` into SQL.
//!
//! Mirrors `saleor/graphql/order/filters.py` and the shared helpers in
//! `saleor/graphql/utils/filters.py`: every filter accepts `eq`, `oneOf`
//! (plus `range` for numbers/dates), and a filter object with no usable
//! operator matches nothing (upstream returns an empty queryset).
//!
//! All values are bound as SQL parameters — no value is spliced into SQL text.

use sea_orm::sea_query::{Alias, Condition, Expr};
use uuid::Uuid;

use crate::gen;

fn col(name: &str) -> Expr {
    Expr::col((Alias::new("order_order"), Alias::new(name)))
}

/// Global ID (base64 `Type:id`) or plain integer to a primary key.
fn gid(s: &str) -> Option<i32> {
    saleor_rustify_db::catalog::parse_gid(s)
}

/// Order global ID / UUID string to the order's UUID primary key.
fn order_uuid(s: &str) -> Option<Uuid> {
    let s = s.trim();
    if let Ok(u) = s.parse::<Uuid>() {
        return Some(u);
    }
    let bytes = {
        use base64::Engine as _;
        base64::engine::general_purpose::STANDARD.decode(s).ok()?
    };
    let t = String::from_utf8(bytes).ok()?;
    t.split_once(':')?.1.parse::<Uuid>().ok()
}

fn and_all(parts: Vec<Option<Condition>>) -> Option<Condition> {
    let mut acc = Condition::all();
    for p in parts {
        acc = acc.add(p?);
    }
    Some(acc)
}

fn or_all(parts: Vec<Option<Condition>>) -> Option<Condition> {
    // A `None` branch represents SQL FALSE; in a disjunction it drops only
    // that branch unless every branch is empty.
    let mut acc = Condition::any();
    let mut any = false;
    for p in parts.into_iter().flatten() {
        acc = acc.add(p);
        any = true;
    }
    if any { Some(acc) } else { None }
}

/// Field absent → no condition; field present but with no usable operator →
/// `None` (matches nothing).
fn opt_field<T>(f: Option<&T>, apply: impl Fn(&T) -> Option<Condition>) -> Option<Condition> {
    match f {
        None => Some(Condition::all()),
        Some(v) => apply(v),
    }
}

fn eq_or_in(eq: Option<String>, one_of: Option<Vec<String>>, column: &str) -> Option<Condition> {
    if let Some(v) = eq {
        return Some(Condition::all().add(col(column).eq(v)));
    }
    match one_of {
        Some(v) if !v.is_empty() => Some(Condition::all().add(col(column).is_in(v))),
        _ => None,
    }
}

fn int_cond(f: &gen::IntFilterInput, column: &str) -> Option<Condition> {
    if let Some(v) = f.eq {
        return Some(Condition::all().add(col(column).eq(v)));
    }
    if let Some(v) = f.one_of.as_ref().filter(|v| !v.is_empty()) {
        return Some(Condition::all().add(col(column).is_in(v.clone())));
    }
    if let Some(r) = f.range.as_ref() {
        if r.gte.is_none() && r.lte.is_none() {
            return None;
        }
        let mut c = Condition::all();
        if let Some(v) = r.gte {
            c = c.add(col(column).gte(v));
        }
        if let Some(v) = r.lte {
            c = c.add(col(column).lte(v));
        }
        return Some(c);
    }
    None
}

fn range_cond(r: &gen::DateTimeRangeInput, column: &str) -> Option<Condition> {
    if r.gte.is_none() && r.lte.is_none() {
        return None;
    }
    let mut c = Condition::all();
    if let Some(v) = r.gte {
        c = c.add(col(column).gte(v));
    }
    if let Some(v) = r.lte {
        c = c.add(col(column).lte(v));
    }
    Some(c)
}

fn gid_cond(f: &gen::GlobalIDFilterInput, column: &str) -> Option<Condition> {
    if let Some(eq) = f.eq.as_ref() {
        let id = gid(&eq.0)?;
        return Some(Condition::all().add(col(column).eq(id)));
    }
    let ids: Vec<i32> = f
        .one_of
        .clone()
        .unwrap_or_default()
        .iter()
        .filter_map(|i| gid(&i.0))
        .collect();
    if ids.is_empty() {
        return None;
    }
    Some(Condition::all().add(col(column).is_in(ids)))
}

fn enum_str<T: std::fmt::Debug>(v: &T) -> String {
    format!("{v:?}").to_lowercase()
}

fn enum_cond<T: std::fmt::Debug>(
    eq: Option<&T>,
    one_of: Option<&Vec<T>>,
    column: &str,
) -> Option<Condition> {
    if let Some(v) = eq {
        return Some(Condition::all().add(col(column).eq(enum_str(v))));
    }
    match one_of {
        Some(v) if !v.is_empty() => Some(
            Condition::all().add(col(column).is_in(v.iter().map(enum_str).collect::<Vec<_>>())),
        ),
        _ => None,
    }
}

fn price_cond(f: &gen::PriceFilterInput, amount_column: &str) -> Option<Condition> {
    let mut c = Condition::all();
    if let Some(cur) = f.currency.as_ref().filter(|c| !c.trim().is_empty()) {
        c = c.add(col("currency").eq(cur.clone()));
    }
    if let Some(eq) = f.amount.eq.as_ref() {
        let v: rust_decimal::Decimal = eq.0.parse().ok()?;
        return Some(c.add(col(amount_column).eq(v)));
    }
    if let Some(one) = f.amount.one_of.as_ref().filter(|v| !v.is_empty()) {
        let vals: Option<Vec<rust_decimal::Decimal>> =
            one.iter().map(|x| x.0.parse().ok()).collect();
        return Some(c.add(col(amount_column).is_in(vals?)));
    }
    if let Some(r) = f.amount.range.as_ref() {
        let gte = r
            .gte
            .as_ref()
            .and_then(|d| d.0.parse::<rust_decimal::Decimal>().ok());
        let lte = r
            .lte
            .as_ref()
            .and_then(|d| d.0.parse::<rust_decimal::Decimal>().ok());
        if gte.is_none() && lte.is_none() {
            return None;
        }
        if let Some(g) = gte {
            c = c.add(col(amount_column).gte(g));
        }
        if let Some(l) = lte {
            c = c.add(col(amount_column).lte(l));
        }
        return Some(c);
    }
    None
}

fn metadata_cond(f: &gen::MetadataFilterInput) -> Option<Condition> {
    let key = f.key.clone();
    match f.value.as_ref() {
        None => Some(Condition::all().add(Expr::cust_with_values(
            "(\"order_order\".\"metadata\" ? $1)",
            [key],
        ))),
        Some(v) => {
            if let Some(eq) = v.eq.as_ref() {
                return Some(Condition::all().add(Expr::cust_with_values(
                    "(\"order_order\".\"metadata\" ->> $1) = $2",
                    [key, eq.clone()],
                )));
            }
            let values = v.one_of.clone().unwrap_or_default();
            if values.is_empty() {
                return None;
            }
            or_all(
                values
                    .into_iter()
                    .map(|val| {
                        Some(Condition::all().add(Expr::cust_with_values(
                            "(\"order_order\".\"metadata\" ->> $1) = $2",
                            [key.clone(), val],
                        )))
                    })
                    .collect(),
            )
        }
    }
}

/// `EXISTS` over one address column with a single scalar comparison.
fn address_exists(address_column: &str, pred: &str, values: Vec<sea_orm::Value>) -> Condition {
    let sql = format!(
        "EXISTS (SELECT 1 FROM account_address a \
         WHERE a.id = order_order.{address_column} AND {pred})"
    );
    Condition::all().add(Expr::cust_with_values(sql, values))
}

fn address_cond(f: &gen::AddressFilterInput, address_column: &str) -> Option<Condition> {
    let mut c = Condition::all();
    let mut used = false;
    if let Some(p) = f.phone_number.as_ref() {
        if let Some(eq) = p.eq.as_ref() {
            c = c.add(address_exists(
                address_column,
                "a.phone = $1",
                vec![eq.clone().into()],
            ));
            used = true;
        } else if let Some(one) = p.one_of.as_ref().filter(|v| !v.is_empty()) {
            c = c.add(or_all(
                one.iter()
                    .map(|p| {
                        Some(address_exists(
                            address_column,
                            "a.phone = $1",
                            vec![p.clone().into()],
                        ))
                    })
                    .collect(),
            )?);
            used = true;
        } else {
            return None;
        }
    }
    if let Some(country) = f.country.as_ref() {
        if let Some(eq) = country.eq.as_ref() {
            c = c.add(address_exists(
                address_column,
                "a.country = $1",
                vec![enum_str(eq).to_uppercase().into()],
            ));
            used = true;
        } else if let Some(one) = country.one_of.as_ref().filter(|v| !v.is_empty()) {
            c = c.add(or_all(
                one.iter()
                    .map(|v| {
                        Some(address_exists(
                            address_column,
                            "a.country = $1",
                            vec![enum_str(v).to_uppercase().into()],
                        ))
                    })
                    .collect(),
            )?);
            used = true;
        } else if let Some(not) = country.not_one_of.as_ref().filter(|v| !v.is_empty()) {
            c = c.add(and_all(
                not.iter()
                    .map(|v| {
                        Some(address_exists(
                            address_column,
                            "a.country <> $1",
                            vec![enum_str(v).to_uppercase().into()],
                        ))
                    })
                    .collect(),
            )?);
            used = true;
        } else {
            return None;
        }
    }
    if used {
        Some(c)
    } else {
        None
    }
}

fn lines_cond(items: &[gen::LinesFilterInput]) -> Option<Condition> {
    let mut c = Condition::all();
    for item in items {
        let md = item.metadata.as_ref()?;
        match md.value.as_ref() {
            None => {
                c = c.add(Expr::cust_with_values(
                    "EXISTS (SELECT 1 FROM order_orderline l \
                     WHERE l.order_id = order_order.id AND (l.metadata ? $1))",
                    [md.key.clone()],
                ));
            }
            Some(v) => {
                if let Some(eq) = v.eq.as_ref() {
                    c = c.add(Expr::cust_with_values(
                        "EXISTS (SELECT 1 FROM order_orderline l \
                         WHERE l.order_id = order_order.id AND (l.metadata ->> $1) = $2)",
                        [md.key.clone(), eq.clone()],
                    ));
                } else {
                    let vals = v.one_of.clone().unwrap_or_default();
                    if vals.is_empty() {
                        return None;
                    }
                    c = c.add(or_all(
                        vals.into_iter()
                            .map(|val| {
                                Some(Condition::all().add(Expr::cust_with_values(
                                    "EXISTS (SELECT 1 FROM order_orderline l \
                                     WHERE l.order_id = order_order.id \
                                     AND (l.metadata ->> $1) = $2)",
                                    [md.key.clone(), val],
                                )))
                            })
                            .collect(),
                    )?);
                }
            }
        }
    }
    Some(c)
}

fn product_type_cond(f: &gen::GlobalIDFilterInput) -> Option<Condition> {
    let ids: Vec<i32> = if let Some(eq) = f.eq.as_ref() {
        vec![gid(&eq.0)?]
    } else {
        f.one_of
            .clone()
            .unwrap_or_default()
            .iter()
            .filter_map(|i| gid(&i.0))
            .collect()
    };
    if ids.is_empty() {
        return None;
    }
    let per_id: Vec<Option<Condition>> = ids
        .into_iter()
        .map(|id| {
            Some(Condition::all().add(Expr::cust_with_values(
                "EXISTS (SELECT 1 FROM order_orderline l \
                 JOIN product_productvariant v ON v.id = l.variant_id \
                 JOIN product_product p ON p.id = v.product_id \
                 WHERE l.order_id = order_order.id AND p.product_type_id = $1)",
                [id],
            )))
        })
        .collect();
    or_all(per_id)
}

fn has_fulfillments_cond(v: bool) -> Condition {
    let inner = "SELECT 1 FROM order_fulfillment r WHERE r.order_id = order_order.id";
    if v {
        Condition::all().add(Expr::cust(format!("EXISTS ({inner})")))
    } else {
        Condition::all().add(Expr::cust(format!("NOT EXISTS ({inner})")))
    }
}

fn has_invoices_cond(v: bool) -> Condition {
    let inner = "SELECT 1 FROM invoice_invoice r WHERE r.order_id = order_order.id";
    if v {
        Condition::all().add(Expr::cust(format!("EXISTS ({inner})")))
    } else {
        Condition::all().add(Expr::cust(format!("NOT EXISTS ({inner})")))
    }
}

fn invoices_cond(items: &[gen::InvoiceFilterInput]) -> Option<Condition> {
    let mut c = Condition::all();
    for item in items {
        let r = item.created_at.as_ref()?;
        if r.gte.is_none() && r.lte.is_none() {
            return None;
        }
        if let Some(g) = r.gte {
            c = c.add(Expr::cust_with_values(
                "EXISTS (SELECT 1 FROM invoice_invoice r \
                 WHERE r.order_id = order_order.id AND r.created_at >= $1)",
                [g],
            ));
        }
        if let Some(l) = r.lte {
            c = c.add(Expr::cust_with_values(
                "EXISTS (SELECT 1 FROM invoice_invoice r \
                 WHERE r.order_id = order_order.id AND r.created_at <= $1)",
                [l],
            ));
        }
    }
    Some(c)
}

fn checkout_id_cond(f: &gen::GlobalIDFilterInput) -> Option<Condition> {
    // `checkout_checkout` PK is `token` (UUID) and `order_order.checkout_token`
    // stores the UUID string; match upstream `filter_checkouts` directly.
    let tokens: Vec<String> = if let Some(eq) = f.eq.as_ref() {
        vec![order_uuid(&eq.0)?.to_string()]
    } else {
        f.one_of
            .clone()
            .unwrap_or_default()
            .iter()
            .filter_map(|i| order_uuid(&i.0).map(|u| u.to_string()))
            .collect()
    };
    if tokens.is_empty() {
        return None;
    }
    Some(Condition::all().add(col("checkout_token").is_in(tokens)))
}

fn checkout_token_cond(f: &gen::UUIDFilterInput) -> Option<Condition> {
    let vals: Vec<String> = if let Some(eq) = f.eq.as_ref() {
        vec![eq.clone()]
    } else {
        f.one_of.clone().unwrap_or_default()
    };
    if vals.is_empty() {
        return None;
    }
    Some(Condition::all().add(col("checkout_token").is_in(vals)))
}

fn ids_cond(ids: Option<&Vec<async_graphql::ID>>) -> Option<Condition> {
    match ids {
        None => Some(Condition::all()),
        Some(ids) => {
            let uuids: Vec<Uuid> = ids.iter().filter_map(|i| order_uuid(&i.0)).collect();
            if uuids.is_empty() {
                None
            } else {
                Some(Condition::all().add(col("id").is_in(uuids)))
            }
        }
    }
}

fn click_and_collect_cond(v: Option<bool>) -> Option<Condition> {
    match v {
        None => Some(Condition::all()),
        Some(true) => Some(Condition::all().add(col("collection_point_id").is_not_null())),
        Some(false) => Some(Condition::all().add(col("collection_point_id").is_null())),
    }
}

/// Order status DB values follow Django's choices; `partially fulfilled`
/// keeps its legacy space spelling.
fn status_cond(f: &gen::OrderStatusEnumFilterInput) -> Option<Condition> {
    fn spellings(s: &gen::OrderStatus) -> Vec<String> {
        match s {
            gen::OrderStatus::PARTIALLYFULFILLED => {
                vec!["partially fulfilled".into(), "partially_fulfilled".into()]
            }
            gen::OrderStatus::PARTIALLYRETURNED => {
                vec!["partially returned".into(), "partially_returned".into()]
            }
            other => vec![crate::order::order_status_db(other).to_string()],
        }
    }
    if let Some(eq) = f.eq.as_ref() {
        return Some(Condition::all().add(col("status").is_in(spellings(eq))));
    }
    match f.one_of.as_ref().filter(|v| !v.is_empty()) {
        Some(v) => Some(Condition::all().add(
            col("status").is_in(v.iter().flat_map(spellings).collect::<Vec<_>>()),
        )),
        None => None,
    }
}

fn fulfillment_status_db(s: &gen::FulfillmentStatus) -> Vec<String> {
    match s {
        gen::FulfillmentStatus::FULFILLED => vec!["fulfilled".into()],
        gen::FulfillmentStatus::REFUNDED => vec!["refunded".into()],
        gen::FulfillmentStatus::RETURNED => vec!["returned".into()],
        gen::FulfillmentStatus::REPLACED => vec!["replaced".into()],
        gen::FulfillmentStatus::REFUNDEDANDRETURNED => {
            vec!["refunded and returned".into(), "refunded_and_returned".into()]
        }
        gen::FulfillmentStatus::CANCELED => vec!["canceled".into()],
        gen::FulfillmentStatus::WAITINGFORAPPROVAL => {
            vec!["waiting for approval".into(), "waiting_for_approval".into()]
        }
    }
}

fn payment_method_type_db(t: &gen::PaymentMethodTypeEnum) -> &'static str {
    match t {
        gen::PaymentMethodTypeEnum::CARD => "card",
        gen::PaymentMethodTypeEnum::OTHER => "other",
        gen::PaymentMethodTypeEnum::GIFTCARD => "gift_card",
    }
}

fn string_filter_sql(
    f: &gen::StringFilterInput,
    col_sql: &str,
    params: &mut Vec<sea_orm::Value>,
) -> Option<String> {
    if let Some(eq) = f.eq.as_ref() {
        params.push(eq.clone().into());
        return Some(format!("{col_sql} = ${}", params.len()));
    }
    if let Some(one) = f.one_of.as_ref() {
        if one.is_empty() {
            return None;
        }
        params.push(one.clone().into());
        return Some(format!("{col_sql} = ANY(${})", params.len()));
    }
    None
}

fn fulfillments_cond(items: &[gen::FulfillmentFilterInput]) -> Option<Condition> {
    let mut c = Condition::all();
    for item in items {
        let mut f_preds: Vec<String> = vec!["f.order_id = order_order.id".into()];
        let mut params: Vec<sea_orm::Value> = vec![];
        let mut used = false;
        if let Some(st) = item.status.as_ref() {
            used = true;
            let vals: Vec<String> = if let Some(eq) = st.eq.as_ref() {
                fulfillment_status_db(eq)
            } else {
                st.one_of
                    .as_ref()
                    .map(|v| v.iter().flat_map(fulfillment_status_db).collect())
                    .unwrap_or_default()
            };
            if vals.is_empty() {
                return None;
            }
            params.push(vals.into());
            f_preds.push(format!("f.status = ANY(${})", params.len()));
        }
        if let Some(md) = item.metadata.as_ref() {
            used = true;
            params.push(md.key.clone().into());
            let pk = params.len();
            match md.value.as_ref() {
                None => f_preds.push(format!("(f.metadata ? ${pk})")),
                Some(v) => {
                    if let Some(eq) = v.eq.as_ref() {
                        params.push(eq.clone().into());
                        f_preds.push(format!("(f.metadata ->> ${pk}) = ${}", params.len()));
                    } else if let Some(one) = v.one_of.as_ref().filter(|x| !x.is_empty()) {
                        params.push(one.clone().into());
                        f_preds.push(format!("(f.metadata ->> ${pk}) = ANY(${})", params.len()));
                    } else {
                        return None;
                    }
                }
            }
        }
        if let Some(wh) = item.warehouse.as_ref() {
            used = true;
            let mut w_preds: Vec<String> = vec![];
            if let Some(id_f) = wh.id.as_ref() {
                let ids: Vec<String> = if let Some(eq) = id_f.eq.as_ref() {
                    let Some(u) = order_uuid(&eq.0) else { return None };
                    vec![u.to_string()]
                } else {
                    id_f.one_of
                        .as_ref()
                        .map(|v| v.iter().filter_map(|i| order_uuid(&i.0).map(|u| u.to_string())).collect())
                        .unwrap_or_default()
                };
                if ids.is_empty() {
                    return None;
                }
                let uuids: Vec<Uuid> = ids.iter().filter_map(|s| s.parse().ok()).collect();
                params.push(uuids.into());
                w_preds.push(format!("w.id = ANY(${})", params.len()));
            }
            if let Some(slug_f) = wh.slug.as_ref() {
                let Some(p) = string_filter_sql(slug_f, "w.slug", &mut params) else {
                    return None;
                };
                w_preds.push(p);
            }
            if let Some(ext_f) = wh.external_reference.as_ref() {
                let Some(p) = string_filter_sql(ext_f, "w.external_reference", &mut params) else {
                    return None;
                };
                w_preds.push(p);
            }
            if w_preds.is_empty() {
                return None;
            }
            f_preds.push(format!(
                "EXISTS (SELECT 1 FROM order_fulfillmentline fl \
                 JOIN warehouse_stock s ON s.id = fl.stock_id \
                 JOIN warehouse_warehouse w ON w.id = s.warehouse_id \
                 WHERE fl.fulfillment_id = f.id AND {})",
                w_preds.join(" AND ")
            ));
        }
        if !used {
            return None;
        }
        let sql = format!(
            "EXISTS (SELECT 1 FROM order_fulfillment f WHERE {})",
            f_preds.join(" AND ")
        );
        c = c.add(Expr::cust_with_values(sql, params));
    }
    Some(c)
}

fn transactions_cond(items: &[gen::TransactionFilterInput]) -> Option<Condition> {
    let mut c = Condition::all();
    for item in items {
        let mut t_preds: Vec<String> = vec!["t.order_id = order_order.id".into()];
        let mut params: Vec<sea_orm::Value> = vec![];
        let mut used = false;
        if let Some(psp) = item.psp_reference.as_ref() {
            used = true;
            let Some(p) = string_filter_sql(psp, "t.psp_reference", &mut params) else {
                return None;
            };
            t_preds.push(p);
        }
        if let Some(md) = item.metadata.as_ref() {
            used = true;
            params.push(md.key.clone().into());
            let pk = params.len();
            match md.value.as_ref() {
                None => t_preds.push(format!("(t.metadata ? ${pk})")),
                Some(v) => {
                    if let Some(eq) = v.eq.as_ref() {
                        params.push(eq.clone().into());
                        t_preds.push(format!("(t.metadata ->> ${pk}) = ${}", params.len()));
                    } else if let Some(one) = v.one_of.as_ref().filter(|x| !x.is_empty()) {
                        params.push(one.clone().into());
                        t_preds.push(format!("(t.metadata ->> ${pk}) = ANY(${})", params.len()));
                    } else {
                        return None;
                    }
                }
            }
        }
        if let Some(pmd) = item.payment_method_details.as_ref() {
            used = true;
            let mut p_used = false;
            if let Some(tf) = pmd.r#type.as_ref() {
                p_used = true;
                let vals: Vec<String> = if let Some(eq) = tf.eq.as_ref() {
                    vec![payment_method_type_db(eq).into()]
                } else {
                    tf.one_of
                        .as_ref()
                        .map(|v| v.iter().map(|x| payment_method_type_db(x).to_string()).collect())
                        .unwrap_or_default()
                };
                if vals.is_empty() {
                    return None;
                }
                params.push(vals.into());
                t_preds.push(format!("t.payment_method_type = ANY(${})", params.len()));
            }
            if let Some(card) = pmd.card.as_ref() {
                p_used = true;
                if let Some(brand) = card.brand.as_ref() {
                    let Some(p) = string_filter_sql(brand, "LOWER(t.cc_brand)", &mut params) else {
                        return None;
                    };
                    // Match case-insensitively on card brand.
                    let last_idx = params.len() - 1;
                    if let sea_orm::Value::String(Some(s)) = &params[last_idx] {
                        params[last_idx] = s.to_ascii_lowercase().into();
                    } else if let sea_orm::Value::Array(_, Some(arr)) = &params[last_idx] {
                        let lower: Vec<String> = arr
                            .iter()
                            .filter_map(|v| match v {
                                sea_orm::Value::String(Some(s)) => Some(s.to_ascii_lowercase()),
                                _ => None,
                            })
                            .collect();
                        params[last_idx] = lower.into();
                    }
                    t_preds.push(p);
                } else {
                    return None;
                }
            }
            if !p_used {
                return None;
            }
        }
        if !used {
            return None;
        }
        let sql = format!(
            "EXISTS (SELECT 1 FROM payment_transactionitem t WHERE {})",
            t_preds.join(" AND ")
        );
        c = c.add(Expr::cust_with_values(sql, params));
    }
    Some(c)
}

fn is_gift_card_bought_cond(v: Option<bool>) -> Option<Condition> {
    let inner = "SELECT 1 FROM order_orderline l WHERE l.order_id = order_order.id AND l.is_gift_card = TRUE";
    match v {
        None => Some(Condition::all()),
        Some(true) => Some(Condition::all().add(Expr::cust(format!("EXISTS ({inner})")))),
        Some(false) => Some(Condition::all().add(Expr::cust(format!("NOT EXISTS ({inner})")))),
    }
}

fn is_gift_card_used_cond(v: Option<bool>) -> Option<Condition> {
    let inner = "SELECT 1 FROM order_order_gift_cards og WHERE og.order_id = order_order.id";
    match v {
        None => Some(Condition::all()),
        Some(true) => Some(Condition::all().add(Expr::cust(format!("EXISTS ({inner})")))),
        Some(false) => Some(Condition::all().add(Expr::cust(format!("NOT EXISTS ({inner})")))),
    }
}

/// Compile an `OrderWhereInput`.
pub fn order_where(w: &gen::OrderWhereInput) -> Option<Condition> {
    let mut parts: Vec<Option<Condition>> = vec![
        ids_cond(w.ids.as_ref()),
        opt_field(w.number.as_ref(), |f| int_cond(f, "number")),
        opt_field(w.channel_id.as_ref(), |f| gid_cond(f, "channel_id")),
        opt_field(w.created_at.as_ref(), |r| range_cond(r, "created_at")),
        opt_field(w.updated_at.as_ref(), |r| range_cond(r, "updated_at")),
        opt_field(w.user.as_ref(), |f| gid_cond(f, "user_id")),
        opt_field(w.user_email.as_ref(), |f| {
            eq_or_in(f.eq.clone(), f.one_of.clone(), "user_email")
        }),
        opt_field(w.authorize_status.as_ref(), |f| {
            enum_cond(f.eq.as_ref(), f.one_of.as_ref(), "authorize_status")
        }),
        opt_field(w.charge_status.as_ref(), |f| {
            enum_cond(f.eq.as_ref(), f.one_of.as_ref(), "charge_status")
        }),
        opt_field(w.status.as_ref(), |f| status_cond(f)),
        opt_field(w.checkout_token.as_ref(), checkout_token_cond),
        opt_field(w.checkout_id.as_ref(), checkout_id_cond),
        click_and_collect_cond(w.is_click_and_collect),
        is_gift_card_bought_cond(w.is_gift_card_bought),
        is_gift_card_used_cond(w.is_gift_card_used),
        opt_field(w.voucher_code.as_ref(), |f| {
            eq_or_in(f.eq.clone(), f.one_of.clone(), "voucher_code")
        }),
        Some(match w.has_invoices {
            None => Condition::all(),
            Some(v) => has_invoices_cond(v),
        }),
        opt_field(w.invoices.as_ref(), |v| invoices_cond(v)),
        Some(match w.has_fulfillments {
            None => Condition::all(),
            Some(v) => has_fulfillments_cond(v),
        }),
        opt_field(w.fulfillments.as_ref(), |v| fulfillments_cond(v)),
        opt_field(w.transactions.as_ref(), |v| transactions_cond(v)),
        opt_field(w.lines.as_ref(), |v| lines_cond(v)),
        opt_field(w.lines_count.as_ref(), |f| int_cond(f, "lines_count")),
        opt_field(w.total_gross.as_ref(), |f| {
            price_cond(f, "total_gross_amount")
        }),
        opt_field(w.total_net.as_ref(), |f| {
            price_cond(f, "total_net_amount")
        }),
        opt_field(w.product_type_id.as_ref(), product_type_cond),
        opt_field(w.metadata.as_ref(), metadata_cond),
        opt_field(w.billing_address.as_ref(), |f| {
            address_cond(f, "billing_address_id")
        }),
        opt_field(w.shipping_address.as_ref(), |f| {
            address_cond(f, "shipping_address_id")
        }),
    ];
    if let Some(list) = w.and.as_ref().filter(|l| !l.is_empty()) {
        parts.push(and_all(list.iter().map(order_where).collect()));
    }
    if let Some(list) = w.or.as_ref().filter(|l| !l.is_empty()) {
        parts.push(or_all(list.iter().map(order_where).collect()));
    }
    and_all(parts)
}

/// Compile a `DraftOrderWhereInput`.
pub fn draft_order_where(w: &gen::DraftOrderWhereInput) -> Option<Condition> {
    let mut parts: Vec<Option<Condition>> = vec![
        ids_cond(w.ids.as_ref()),
        opt_field(w.number.as_ref(), |f| int_cond(f, "number")),
        opt_field(w.channel_id.as_ref(), |f| gid_cond(f, "channel_id")),
        opt_field(w.created_at.as_ref(), |r| range_cond(r, "created_at")),
        opt_field(w.updated_at.as_ref(), |r| range_cond(r, "updated_at")),
        opt_field(w.user.as_ref(), |f| gid_cond(f, "user_id")),
        opt_field(w.user_email.as_ref(), |f| {
            eq_or_in(f.eq.clone(), f.one_of.clone(), "user_email")
        }),
        opt_field(w.authorize_status.as_ref(), |f| {
            enum_cond(f.eq.as_ref(), f.one_of.as_ref(), "authorize_status")
        }),
        opt_field(w.charge_status.as_ref(), |f| {
            enum_cond(f.eq.as_ref(), f.one_of.as_ref(), "charge_status")
        }),
        click_and_collect_cond(w.is_click_and_collect),
        opt_field(w.voucher_code.as_ref(), |f| {
            eq_or_in(f.eq.clone(), f.one_of.clone(), "voucher_code")
        }),
        opt_field(w.transactions.as_ref(), |v| transactions_cond(v)),
        opt_field(w.lines.as_ref(), |v| lines_cond(v)),
        opt_field(w.lines_count.as_ref(), |f| int_cond(f, "lines_count")),
        opt_field(w.total_gross.as_ref(), |f| {
            price_cond(f, "total_gross_amount")
        }),
        opt_field(w.total_net.as_ref(), |f| {
            price_cond(f, "total_net_amount")
        }),
        opt_field(w.product_type_id.as_ref(), product_type_cond),
        opt_field(w.metadata.as_ref(), metadata_cond),
        opt_field(w.billing_address.as_ref(), |f| {
            address_cond(f, "billing_address_id")
        }),
        opt_field(w.shipping_address.as_ref(), |f| {
            address_cond(f, "shipping_address_id")
        }),
    ];
    if let Some(list) = w.and.as_ref().filter(|l| !l.is_empty()) {
        parts.push(and_all(list.iter().map(draft_order_where).collect()));
    }
    if let Some(list) = w.or.as_ref().filter(|l| !l.is_empty()) {
        parts.push(or_all(list.iter().map(draft_order_where).collect()));
    }
    and_all(parts)
}

/// Saleor rejects `filter` + `where` in the same request.
pub fn ensure_single_filter(filter: bool, where_input: bool) -> Result<(), async_graphql::Error> {
    if filter && where_input {
        return Err(async_graphql::Error::new(
            "Only one filtering argument (filter or where) can be specified.",
        ));
    }
    Ok(())
}
