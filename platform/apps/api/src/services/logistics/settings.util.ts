import { db } from '../../config/drizzle.js';
import { sql } from 'drizzle-orm';

export interface LogisticsSettings {
    freeShippingThreshold: number;
    tipaxEnabled: boolean;
    peykEnabled: boolean;
    postMaxWeight: number;
    postBasePrice: number;
    peykPrice: number;
    // Origin (denormalized convenience — canonical source is shipping_settings table)
    originCityId?: number | null;
    originCityName?: string | null;
    originProvinceId?: number | null;
    originProvinceName?: string | null;
    postalCode?: string | null;
    addressLine1?: string | null;
    // Amadast enterprise
    amadastEnabled: boolean;
    amadastTimeoutMs: number;
    amadastFallbackCost: number;
    amadastFallbackMode: string;
    amadastAllowCouriers: number[];
    amadastExtraCost: number;
    amadastExtraCostPercent: number;
    amadastCodEnabled: boolean;
    // Postex enterprise
    postexEnabled: boolean;
    postexTimeoutMs: number;
    postexFallbackCost: number;
    postexFallbackMode: string;
    postexAllowCouriers: string[];
    postexExtraCost: number;
    postexExtraCostPercent: number;
    postexBoxTypeId: number;
    postexCollectType: string;
    postexPaymentType: string;
    postexCouponCode?: string | null;
    postexOriginCityId?: number | null;
}

const DEFAULT_SETTINGS: LogisticsSettings = {
    freeShippingThreshold: 0,
    tipaxEnabled: true,
    peykEnabled: false,
    postMaxWeight: 30000,
    postBasePrice: 500000,
    peykPrice: 800000,
    originCityId: null,
    originCityName: null,
    originProvinceId: null,
    originProvinceName: null,
    postalCode: null,
    addressLine1: null,
    amadastEnabled: true,
    amadastTimeoutMs: 4000,
    amadastFallbackCost: 500000,
    amadastFallbackMode: 'fixed',
    amadastAllowCouriers: [13, 4, 18, 26],
    amadastExtraCost: 0,
    amadastExtraCostPercent: 0,
    amadastCodEnabled: false,
    postexEnabled: false,
    postexTimeoutMs: 5000,
    postexFallbackCost: 500000,
    postexFallbackMode: 'fixed',
    postexAllowCouriers: ["IR_POST", "CHAPAR", "POSTEX_EXPRESS"],
    postexExtraCost: 0,
    postexExtraCostPercent: 0,
    postexBoxTypeId: 0,
    postexCollectType: 'PICKUP',
    postexPaymentType: 'SENDER',
    postexCouponCode: null,
    postexOriginCityId: null,
};

export async function getLogisticsSettings(): Promise<LogisticsSettings> {
    // Primary source: shipping_settings table (enterprise DB) — single active row
    try {
        const rowRes = await db.execute(sql`
            SELECT * FROM shipping_settings WHERE is_active = true ORDER BY updated_at DESC LIMIT 1
        `);
        const row: any = rowRes.rows[0];
        if (row) {
            return {
                ...DEFAULT_SETTINGS,
                freeShippingThreshold: Number(row.free_shipping_threshold ?? 0),
                postMaxWeight: Number(row.post_max_weight ?? 30000),
                postBasePrice: Number(row.post_base_price ?? 500000),
                peykPrice: Number(row.peyk_price ?? 800000),
                tipaxEnabled: Boolean(row.tipax_enabled ?? true),
                peykEnabled: Boolean(row.peyk_enabled ?? false),
                originCityId: row.origin_city_id != null ? Number(row.origin_city_id) : null,
                originCityName: row.origin_city_name || null,
                originProvinceId: row.origin_province_id != null ? Number(row.origin_province_id) : null,
                originProvinceName: row.origin_province_name || null,
                postalCode: row.postal_code || null,
                addressLine1: row.address_line1 || null,
                amadastEnabled: Boolean(row.amadast_enabled ?? true),
                amadastTimeoutMs: Number(row.amadast_timeout_ms ?? 4000),
                amadastFallbackCost: Number(row.amadast_fallback_cost ?? 500000),
                amadastFallbackMode: String(row.amadast_fallback_mode || 'fixed'),
                amadastAllowCouriers: Array.isArray(row.amadast_allow_couriers) ? row.amadast_allow_couriers.map(Number) : DEFAULT_SETTINGS.amadastAllowCouriers,
                amadastExtraCost: Number(row.amadast_extra_cost ?? 0),
                amadastExtraCostPercent: Number(row.amadast_extra_cost_percent ?? 0),
                amadastCodEnabled: Boolean(row.amadast_cod_enabled ?? false),
                postexEnabled: Boolean(row.postex_enabled ?? false),
                postexTimeoutMs: Number(row.postex_timeout_ms ?? 5000),
                postexFallbackCost: Number(row.postex_fallback_cost ?? 500000),
                postexFallbackMode: String(row.postex_fallback_mode || 'fixed'),
                postexAllowCouriers: Array.isArray(row.postex_allow_couriers) ? row.postex_allow_couriers.map(String) : DEFAULT_SETTINGS.postexAllowCouriers,
                postexExtraCost: Number(row.postex_extra_cost ?? 0),
                postexExtraCostPercent: Number(row.postex_extra_cost_percent ?? 0),
                postexBoxTypeId: Number(row.postex_box_type_id ?? 0),
                postexCollectType: String(row.postex_collect_type || 'PICKUP'),
                postexPaymentType: String(row.postex_payment_type || 'SENDER'),
                postexCouponCode: row.postex_coupon_code || null,
                postexOriginCityId: row.postex_origin_city_id != null ? Number(row.postex_origin_city_id) : null,
            };
        }
    } catch (e: any) {
        // table may not exist yet during early boot before migration
        if (!String(e?.message || '').includes('does not exist')) {
            // only log unexpected
        }
    }
    // Fallback: legacy app_settings JSON (back-compat)
    try {
        const result = await db.execute(sql`
            SELECT value FROM app_settings WHERE key = 'SHIPPING_RULES' LIMIT 1
        `);
        if (result.rows[0]?.value) {
            return { ...DEFAULT_SETTINGS, ...JSON.parse(result.rows[0].value as string) };
        }
    } catch (e) {
        // Fallback silently if not set or parse error
    }
    return DEFAULT_SETTINGS;
}
