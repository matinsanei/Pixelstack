//! Flat-rate taxes over Django's `tax_*` tables.
//!
//! Mirrors `saleor/tax/calculations/{checkout,order}.py` (FLAT_RATES path):
//! - default rate = `TaxClassCountryRate` for the country with
//!   `tax_class = NULL`, else 0;
//! - class rate = the class's row for the country, else the default
//!   (`get_tax_rate_for_country`);
//! - per-channel `TaxConfiguration` (`charge_taxes`, `prices_entered_with_tax`)
//!   decides whether math happens at all and in which direction.

use rust_decimal::Decimal;
use saleor_rustify_core::tax as domain;
use sea_orm::{
    ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QuerySelect,
};

use crate::{
    catalog::channel_info,
    entities::{
        product_product, product_productvariant, tax_taxclasscountryrate, tax_taxconfiguration,
    },
    DbError, Result,
};

pub struct ChannelTaxConfig {
    pub charge_taxes: bool,
    pub prices_entered_with_tax: bool,
    pub strategy: Option<String>,
}

/// Tax configuration for a channel slug. Missing row = Django defaults
/// (`charge_taxes=True` on the model; prices entered net).
pub async fn channel_config(
    db: &impl ConnectionTrait,
    channel_slug: &str,
) -> Result<ChannelTaxConfig> {
    let (ch_id, _) = channel_info(db, channel_slug).await?;
    let row = tax_taxconfiguration::Entity::find()
        .filter(tax_taxconfiguration::Column::ChannelId.eq(ch_id))
        .one(db)
        .await?;
    Ok(match row {
        Some(r) => ChannelTaxConfig {
            charge_taxes: r.charge_taxes,
            prices_entered_with_tax: r.prices_entered_with_tax,
            strategy: r.tax_calculation_strategy,
        },
        None => ChannelTaxConfig {
            charge_taxes: true,
            prices_entered_with_tax: false,
            strategy: None,
        },
    })
}

/// Rate (percent) for a tax class + country, with the null-class default
/// fallback (`get_tax_rate_for_country`).
pub async fn rate_for_class(
    db: &impl ConnectionTrait,
    tax_class_id: Option<i32>,
    country: &str,
) -> Result<Decimal> {
    let default: Decimal = tax_taxclasscountryrate::Entity::find()
        .select_only()
        .column(tax_taxclasscountryrate::Column::Rate)
        .filter(tax_taxclasscountryrate::Column::Country.eq(country))
        .filter(tax_taxclasscountryrate::Column::TaxClassId.is_null())
        .into_tuple()
        .one(db)
        .await?
        .unwrap_or(Decimal::ZERO);
    let Some(tcid) = tax_class_id else {
        return Ok(default);
    };
    Ok(tax_taxclasscountryrate::Entity::find()
        .select_only()
        .column(tax_taxclasscountryrate::Column::Rate)
        .filter(tax_taxclasscountryrate::Column::Country.eq(country))
        .filter(tax_taxclasscountryrate::Column::TaxClassId.eq(tcid))
        .into_tuple()
        .one(db)
        .await?
        .unwrap_or(default))
}

/// Tax class of a variant (via its product).
pub async fn class_for_variant(
    db: &impl ConnectionTrait,
    variant_id: i32,
) -> Result<Option<i32>> {
    let product_id: Option<i32> = product_productvariant::Entity::find_by_id(variant_id)
        .select_only()
        .column(product_productvariant::Column::ProductId)
        .into_tuple()
        .one(db)
        .await?;
    let Some(pid) = product_id else {
        return Err(DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(format!(
            "variant {variant_id}"
        ))));
    };
    let prod = product_product::Entity::find_by_id(pid)
        .select_only()
        .column(product_product::Column::TaxClassId)
        .column(product_product::Column::ProductTypeId)
        .into_tuple::<(Option<i32>, i32)>()
        .one(db)
        .await?;
    let Some((ptc, ptid)) = prod else {
        return Ok(None);
    };
    if ptc.is_some() {
        return Ok(ptc);
    }
    Ok(crate::entities::product_producttype::Entity::find_by_id(ptid)
        .select_only()
        .column(crate::entities::product_producttype::Column::TaxClassId)
        .into_tuple::<Option<i32>>()
        .one(db)
        .await?
        .flatten())
}

pub struct TaxedLine {
    pub variant_id: i32,
    pub quantity: i32,
    pub unit_net: Decimal,
    pub unit_gross: Decimal,
    pub total_net: Decimal,
    pub total_gross: Decimal,
    pub tax_rate: Decimal,
}

/// Apply channel taxes to lines. When the channel doesn't charge taxes,
/// net == gross (today's storage behavior — and correct for such channels).
pub async fn calculate_lines(
    db: &impl ConnectionTrait,
    channel_slug: &str,
    country: &str,
    lines: &[(i32, Decimal, i32)],
) -> Result<Vec<TaxedLine>> {
    let cfg = channel_config(db, channel_slug).await?;
    let mut out = Vec::with_capacity(lines.len());
    for (vid, unit, qty) in lines {
        let (rate, unit_net, unit_gross) = if cfg.charge_taxes {
            let class = class_for_variant(db, *vid).await?;
            let rate = rate_for_class(db, class, country).await?;
            let (n, g) = domain::flat_rate_tax(*unit, rate, cfg.prices_entered_with_tax);
            (rate, n, g)
        } else {
            (Decimal::ZERO, *unit, *unit)
        };
        let q = Decimal::from(*qty);
        // Line totals quantize like Django (unit-taxed × qty, then quantize).
        let zero = Decimal::ZERO;
        out.push(TaxedLine {
            variant_id: *vid,
            quantity: *qty,
            unit_net,
            unit_gross,
            total_net: domain::flat_rate_tax(unit_net * q, zero, false).0,
            total_gross: domain::flat_rate_tax(unit_gross * q, zero, false).0,
            tax_rate: rate,
        });
    }
    Ok(out)
}

/// Per-country override for `update_tax_configuration`.
#[derive(Debug, Clone)]
pub struct CountryOverride {
    pub country_code: String,
    pub charge_taxes: bool,
    pub strategy: Option<String>,
    pub display_gross: bool,
    pub tax_app_id: Option<String>,
    pub use_weighted_tax_for_shipping: bool,
}

#[derive(Debug, Default)]
pub struct TaxConfigPatch {
    pub charge_taxes: Option<bool>,
    pub strategy: Option<String>,
    pub display_gross: Option<bool>,
    pub prices_entered_with_tax: Option<bool>,
    pub use_weighted_tax_for_shipping: Option<bool>,
    pub tax_app_id: Option<String>,
    pub upsert_countries: Vec<CountryOverride>,
    pub remove_countries: Vec<String>,
}

fn valid_tax_strategy(s: &str) -> bool {
    matches!(s, "FLAT_RATES" | "TAX_APP")
}

async fn verify_tax_app_id(db: &impl ConnectionTrait, app_id: &str) -> Result<()> {
    let trimmed = app_id.trim();
    if trimmed.is_empty() || trimmed.starts_with("plugin:") {
        return Ok(());
    }
    let gid_id = crate::catalog::parse_gid(trimmed);
    let sql = if gid_id.is_some() {
        "SELECT a.id FROM app_app a \
         JOIN webhook_webhook w ON w.app_id = a.id \
         JOIN webhook_webhookevent e ON e.webhook_id = w.id \
         WHERE (a.id = $2::int OR a.identifier = $1) \
           AND a.is_active = TRUE \
           AND a.removed_at IS NULL \
           AND w.is_active = TRUE \
           AND LOWER(e.event_type) IN ('checkout_calculate_taxes', 'order_calculate_taxes') \
         LIMIT 1"
    } else {
        "SELECT a.id FROM app_app a \
         JOIN webhook_webhook w ON w.app_id = a.id \
         JOIN webhook_webhookevent e ON e.webhook_id = w.id \
         WHERE a.identifier = $1 \
           AND a.is_active = TRUE \
           AND a.removed_at IS NULL \
           AND w.is_active = TRUE \
           AND LOWER(e.event_type) IN ('checkout_calculate_taxes', 'order_calculate_taxes') \
         LIMIT 1"
    };
    let vals: Vec<sea_orm::Value> = if let Some(id) = gid_id {
        vec![trimmed.into(), id.into()]
    } else {
        vec![trimmed.into()]
    };
    let exists = db
        .query_one(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            sql,
            vals,
        ))
        .await?
        .is_some();
    if !exists {
        return Err(DbError::App(
            "Did not found Tax App with provided taxAppId.".into(),
        ));
    }
    Ok(())
}

/// Update a tax configuration + its per-country rows (Django
/// `TaxConfigurationUpdate`: scalar patch plus country upserts/removals).
pub async fn update_tax_configuration(
    db: &impl ConnectionTrait,
    config_id: i32,
    patch: &TaxConfigPatch,
) -> Result<()> {
    use crate::entities::tax_taxconfigurationpercountry;
    use sea_orm::{ActiveModelTrait, Set, sea_query::LockType};
    let Some(m) = tax_taxconfiguration::Entity::find_by_id(config_id)
        .lock(LockType::Update)
        .one(db)
        .await?
    else {
        return Err(DbError::App("tax configuration not found".into()));
    };

    // Normalize + validate EVERYTHING before mutating any row.
    if let Some(ref s) = patch.strategy {
        if !valid_tax_strategy(s) {
            return Err(DbError::App(format!(
                "Invalid tax calculation strategy: {s}"
            )));
        }
    }
    let effective_weighted = patch
        .use_weighted_tax_for_shipping
        .unwrap_or(m.use_weighted_tax_for_shipping);
    let effective_strategy = patch
        .strategy
        .as_deref()
        .or(m.tax_calculation_strategy.as_deref());
    if effective_weighted && effective_strategy != Some("FLAT_RATES") {
        return Err(DbError::App(
            "`useWeightedTaxForShipping` can be used only with `taxCalculationStrategy` set to `FLAT_RATES`."
                .into(),
        ));
    }
    if let Some(ref app_id) = patch.tax_app_id {
        verify_tax_app_id(db, app_id).await?;
    }

    let mut upsert_codes = std::collections::HashSet::with_capacity(patch.upsert_countries.len());
    let mut normalized_upserts = Vec::with_capacity(patch.upsert_countries.len());
    for c in &patch.upsert_countries {
        let code = c.country_code.trim().to_ascii_uppercase();
        if code.is_empty() {
            return Err(DbError::App("country code is required".into()));
        }
        if !upsert_codes.insert(code.clone()) {
            return Err(DbError::App(format!(
                "Duplicate country code in updateCountriesConfiguration: {code}"
            )));
        }
        if let Some(ref s) = c.strategy {
            if !valid_tax_strategy(s) {
                return Err(DbError::App(format!(
                    "Invalid tax calculation strategy for {code}: {s}"
                )));
            }
        }
        if let Some(ref app_id) = c.tax_app_id {
            verify_tax_app_id(db, app_id).await?;
        }
        normalized_upserts.push((code, c));
    }

    let mut remove_codes = std::collections::HashSet::with_capacity(patch.remove_countries.len());
    let mut normalized_removes = Vec::with_capacity(patch.remove_countries.len());
    let mut overlaps = Vec::new();
    for raw in &patch.remove_countries {
        let code = raw.trim().to_ascii_uppercase();
        if code.is_empty() {
            return Err(DbError::App("country code is required".into()));
        }
        if !remove_codes.insert(code.clone()) {
            return Err(DbError::App(format!(
                "Duplicate country code in removeCountriesConfiguration: {code}"
            )));
        }
        if upsert_codes.contains(&code) {
            overlaps.push(code.clone());
        }
        normalized_removes.push(code);
    }
    if !overlaps.is_empty() {
        return Err(DbError::App(format!(
            "The same country code cannot be in both lists for updating and removing items (duplicate input item): {}",
            overlaps.join(", ")
        )));
    }

    // Pre-fetch existing country exception rows once for validation + update.
    let mut existing_by_country: std::collections::HashMap<String, tax_taxconfigurationpercountry::Model> =
        std::collections::HashMap::new();
    if !normalized_upserts.is_empty() {
        let codes: Vec<String> = normalized_upserts.iter().map(|(c, _)| c.clone()).collect();
        let existing_rows = tax_taxconfigurationpercountry::Entity::find()
            .filter(tax_taxconfigurationpercountry::Column::TaxConfigurationId.eq(config_id))
            .filter(tax_taxconfigurationpercountry::Column::Country.is_in(codes))
            .lock(LockType::Update)
            .all(db)
            .await?;
        for row in existing_rows {
            existing_by_country.insert(row.country.clone(), row);
        }
        let mut bad_weighted_countries = Vec::new();
        for (code, c) in &normalized_upserts {
            if c.use_weighted_tax_for_shipping {
                let existing_strategy = existing_by_country
                    .get(code)
                    .and_then(|r| r.tax_calculation_strategy.as_deref());
                let country_strategy = c.strategy.as_deref().or(existing_strategy);
                if country_strategy != Some("FLAT_RATES") {
                    bad_weighted_countries.push(code.clone());
                }
            }
        }
        if !bad_weighted_countries.is_empty() {
            return Err(DbError::App(format!(
                "`useWeightedTaxForShipping` can be used only with `taxCalculationStrategy` set to `FLAT_RATES` for country codes: {}",
                bad_weighted_countries.join(", ")
            )));
        }
    }

    // Per-country rows first (FK-safe: children before parent touch).
    for (code, c) in normalized_upserts {
        match existing_by_country.remove(&code) {
            Some(row) => {
                let mut am: tax_taxconfigurationpercountry::ActiveModel = row.into();
                am.charge_taxes = Set(c.charge_taxes);
                am.tax_calculation_strategy = Set(c.strategy.clone());
                am.display_gross_prices = Set(c.display_gross);
                am.tax_app_id = Set(c.tax_app_id.clone());
                am.use_weighted_tax_for_shipping = Set(c.use_weighted_tax_for_shipping);
                am.update(db).await?;
            }
            None => {
                tax_taxconfigurationpercountry::ActiveModel {
                    country: Set(code),
                    charge_taxes: Set(c.charge_taxes),
                    tax_calculation_strategy: Set(c.strategy.clone()),
                    display_gross_prices: Set(c.display_gross),
                    tax_configuration_id: Set(config_id),
                    tax_app_id: Set(c.tax_app_id.clone()),
                    use_weighted_tax_for_shipping: Set(c.use_weighted_tax_for_shipping),
                    ..Default::default()
                }
                .insert(db)
                .await?;
            }
        }
    }
    if !normalized_removes.is_empty() {
        tax_taxconfigurationpercountry::Entity::delete_many()
            .filter(tax_taxconfigurationpercountry::Column::TaxConfigurationId.eq(config_id))
            .filter(tax_taxconfigurationpercountry::Column::Country.is_in(normalized_removes))
            .exec(db)
            .await?;
    }
    let mut am: tax_taxconfiguration::ActiveModel = m.into();
    if let Some(v) = patch.charge_taxes {
        am.charge_taxes = Set(v);
    }
    if patch.strategy.is_some() {
        am.tax_calculation_strategy = Set(patch.strategy.clone());
    }
    if let Some(v) = patch.display_gross {
        am.display_gross_prices = Set(v);
    }
    if let Some(v) = patch.prices_entered_with_tax {
        am.prices_entered_with_tax = Set(v);
    }
    if let Some(v) = patch.use_weighted_tax_for_shipping {
        am.use_weighted_tax_for_shipping = Set(v);
    }
    if patch.tax_app_id.is_some() {
        am.tax_app_id = Set(patch.tax_app_id.clone());
    }
    am.update(db).await?;
    Ok(())
}
