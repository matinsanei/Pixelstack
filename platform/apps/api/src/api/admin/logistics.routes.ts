// @ts-nocheck
import { Router, Request, Response } from 'express';
import { db } from '../../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { adminAuthMiddleware } from '../../middlewares/adminAuth.middleware.js';
import { logger } from '../../utils/logger.js';
import { getAmadastCityById, getAmadastProvinceById, normalizeCityId, getAllProvinces, getCitiesByProvinceId } from '../../services/logistics/amadast-city-mapper.js';
import { fetchAmadastQuote, getAmadastCircuitStatus } from '../../services/logistics/amadast.client.js';

const router = Router();

// Middleware ensures caller is an admin
router.use(adminAuthMiddleware);

/**
 * GET /admin/logistics/settings
 * Reads from shipping_settings table (enterprise DB) with fallback to app_settings JSON
 */
router.get('/settings', async (_req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.set('Pragma', 'no-cache');
    try {
        // Try enterprise table first
        try {
            const rowRes = await db.execute(sql`SELECT * FROM shipping_settings WHERE is_active = true ORDER BY updated_at DESC LIMIT 1`);
            const row: any = rowRes.rows[0];
            if (row) {
                return res.json({
                    success: true,
                    data: {
                        // origin
                        originCityId: Number(row.origin_city_id),
                        originCityName: row.origin_city_name,
                        originProvinceId: Number(row.origin_province_id),
                        originProvinceName: row.origin_province_name,
                        postalCode: row.postal_code,
                        addressLine1: row.address_line1,
                        addressLine2: row.address_line2 || '',
                        phone: row.phone || '',
                        label: row.label,
                        originType: row.origin_type,
                        // amadast
                        amadastEnabled: Boolean(row.amadast_enabled),
                        amadastTimeoutMs: Number(row.amadast_timeout_ms),
                        amadastFallbackCost: Number(row.amadast_fallback_cost),
                        amadastFallbackMode: row.amadast_fallback_mode,
                        amadastAllowCouriers: Array.isArray(row.amadast_allow_couriers) ? row.amadast_allow_couriers : [13, 4, 18, 26],
                        amadastExtraCost: Number(row.amadast_extra_cost),
                        amadastExtraCostPercent: Number(row.amadast_extra_cost_percent),
                        amadastCodEnabled: Boolean(row.amadast_cod_enabled),
                        // legacy flat rates
                        freeShippingThreshold: Number(row.free_shipping_threshold),
                        tipaxEnabled: Boolean(row.tipax_enabled),
                        postMaxWeight: Number(row.post_max_weight),
                        postBasePrice: Number(row.post_base_price),
                        peykPrice: Number(row.peyk_price),
                        source: 'shipping_settings',
                    },
                });
            }
        } catch (e: any) {
            if (!String(e?.message || '').includes('does not exist')) throw e;
        }

        // Fallback: legacy app_settings JSON
        const result = await db.execute(sql`SELECT value FROM app_settings WHERE key = 'SHIPPING_RULES' LIMIT 1`);
        const settingsRaw = result.rows[0]?.value as string | undefined;
        let settings: any = {
            freeShippingThreshold: 0,
            tipaxEnabled: true,
            postMaxWeight: 30000,
            postBasePrice: 500000,
            peykPrice: 800000,
            amadastEnabled: true,
            amadastTimeoutMs: 4000,
            amadastFallbackCost: 500000,
            amadastFallbackMode: 'fixed',
            amadastAllowCouriers: [13, 4, 18, 26],
            amadastExtraCost: 0,
            amadastExtraCostPercent: 0,
            amadastCodEnabled: false,
            originCityId: null,
            originCityName: null,
            originProvinceId: null,
            originProvinceName: null,
            postalCode: null,
            addressLine1: null,
        };
        if (settingsRaw) {
            try { settings = { ...settings, ...JSON.parse(settingsRaw) }; } catch {}
        }
        res.json({ success: true, data: { ...settings, source: 'app_settings' } });
    } catch (error: any) {
        logger.error('Failed to get logistics settings', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /admin/logistics/settings
 * Upserts into shipping_settings table (enterprise) and keeps app_settings JSON in sync
 */
router.post('/settings', async (req: Request, res: Response) => {
    try {
        const raw: any = req.body;

        // ---- Validate & sanitize origin ----
        const originCityId = Number(raw.originCityId);
        if (!Number.isFinite(originCityId) || originCityId <= 0) {
            return res.status(400).json({ success: false, error: 'originCityId is required (select origin city)' });
        }
        const city = getAmadastCityById(originCityId);
        if (!city) {
            return res.status(400).json({ success: false, error: `Invalid originCityId ${originCityId} — not in Amadast city list` });
        }
        const province = getAmadastProvinceById(city.province_id);
        const postalCode = String(raw.postalCode || '').trim().replace(/\s/g, '');
        if (!postalCode || !/^\d{10}$/.test(postalCode)) {
            return res.status(400).json({ success: false, error: 'postalCode is required and must be 10 digits (Iranian postal code)' });
        }
        const addressLine1 = String(raw.addressLine1 || '').trim();
        if (!addressLine1 || addressLine1.length < 10) {
            return res.status(400).json({ success: false, error: 'addressLine1 is required (at least 10 chars)' });
        }
        const phone = String(raw.phone || '').trim();
        if (phone && !/^0\d{10}$/.test(phone)) {
            return res.status(400).json({ success: false, error: 'phone must be 11 digits starting with 0 (e.g. 021...) if provided' });
        }
        const label = String(raw.label || 'Primary Origin').trim().slice(0, 100) || 'Primary Origin';
        const originType = ['warehouse', 'store', 'dropship'].includes(raw.originType) ? raw.originType : 'warehouse';

        // ---- Sanitize logistics fields ----
        const amadastEnabled = raw.amadastEnabled !== false && raw.amadastEnabled !== 'false';
        const amadastTimeoutMs = Math.min(20000, Math.max(1000, Number(raw.amadastTimeoutMs) || 4000));
        const amadastFallbackCost = Math.max(0, Number(raw.amadastFallbackCost) || 0);
        const amadastFallbackMode = raw.amadastFallbackMode === 'message' ? 'message' : 'fixed';
        let amadastAllowCouriers: number[] = Array.isArray(raw.amadastAllowCouriers) ? raw.amadastAllowCouriers.map((n: unknown) => Number(n)).filter((n: number) => Number.isFinite(n) && n > 0) : [13, 4, 18, 26];
        if (amadastAllowCouriers.length === 0) amadastAllowCouriers = [13, 4, 18, 26];
        const amadastExtraCost = Math.max(0, Number(raw.amadastExtraCost) || 0);
        const amadastExtraCostPercent = Math.min(100, Math.max(0, Number(raw.amadastExtraCostPercent) || 0));
        const amadastCodEnabled = raw.amadastCodEnabled === true || raw.amadastCodEnabled === 'true';

        const freeShippingThreshold = Math.max(0, Number(raw.freeShippingThreshold) || 0);
        const tipaxEnabled = raw.tipaxEnabled === true || raw.tipaxEnabled === 'true' || raw.tipaxEnabled === undefined;
        const postMaxWeight = Math.max(0, Number(raw.postMaxWeight) || 0);
        const postBasePrice = Math.max(0, Number(raw.postBasePrice) || 0);
        const peykPrice = Math.max(0, Number(raw.peykPrice) || 0);

        // ---- Upsert into shipping_settings ----
        try {
            await db.execute(sql`
                INSERT INTO shipping_settings (
                    label, origin_type, is_active,
                    origin_city_id, origin_city_name, origin_province_id, origin_province_name,
                    postal_code, address_line1, address_line2, phone,
                    amadast_enabled, amadast_timeout_ms, amadast_fallback_cost, amadast_fallback_mode,
                    amadast_allow_couriers, amadast_extra_cost, amadast_extra_cost_percent, amadast_cod_enabled,
                    free_shipping_threshold, tipax_enabled, post_max_weight, post_base_price, peyk_price,
                    updated_at
                ) VALUES (
                    ${label}, ${originType}::logistics_origin_type, true,
                    ${originCityId}, ${city.name}, ${city.province_id}, ${province?.name || city.province_name},
                    ${postalCode}, ${addressLine1}, ${String(raw.addressLine2 || '').trim() || null}, ${phone || null},
                    ${amadastEnabled}, ${amadastTimeoutMs}, ${amadastFallbackCost}, ${amadastFallbackMode},
                    ${JSON.stringify(amadastAllowCouriers)}::jsonb, ${amadastExtraCost}, ${amadastExtraCostPercent}, ${amadastCodEnabled},
                    ${freeShippingThreshold}, ${tipaxEnabled}, ${postMaxWeight}, ${postBasePrice}, ${peykPrice},
                    NOW()
                )
                ON CONFLICT (id) DO NOTHING
            `);
            const existing = await db.execute(sql`SELECT id FROM shipping_settings WHERE is_active = true ORDER BY updated_at DESC LIMIT 1`);
            const existingId: string | undefined = (existing.rows[0] as any)?.id;
            if (existingId) {
                await db.execute(sql`DELETE FROM shipping_settings WHERE id != ${existingId}::uuid AND is_active = true`);
                await db.execute(sql`
                    UPDATE shipping_settings SET
                        label = ${label},
                        origin_type = ${originType}::logistics_origin_type,
                        origin_city_id = ${originCityId},
                        origin_city_name = ${city.name},
                        origin_province_id = ${city.province_id},
                        origin_province_name = ${province?.name || city.province_name},
                        postal_code = ${postalCode},
                        address_line1 = ${addressLine1},
                        address_line2 = ${String(raw.addressLine2 || '').trim() || null},
                        phone = ${phone || null},
                        amadast_enabled = ${amadastEnabled},
                        amadast_timeout_ms = ${amadastTimeoutMs},
                        amadast_fallback_cost = ${amadastFallbackCost},
                        amadast_fallback_mode = ${amadastFallbackMode},
                        amadast_allow_couriers = ${JSON.stringify(amadastAllowCouriers)}::jsonb,
                        amadast_extra_cost = ${amadastExtraCost},
                        amadast_extra_cost_percent = ${amadastExtraCostPercent},
                        amadast_cod_enabled = ${amadastCodEnabled},
                        free_shipping_threshold = ${freeShippingThreshold},
                        tipax_enabled = ${tipaxEnabled},
                        post_max_weight = ${postMaxWeight},
                        post_base_price = ${postBasePrice},
                        peyk_price = ${peykPrice},
                        updated_at = NOW()
                    WHERE id = ${existingId}::uuid
                `);
            }
        } catch (e: any) {
            if (String(e?.message || '').includes('does not exist') || String(e?.message || '').includes('logistics_origin_type')) {
                logger.warn('[Logistics] shipping_settings table not ready, falling back to app_settings JSON');
            } else {
                throw e;
            }
        }

        // Keep app_settings JSON in sync for back-compat
        const legacySettings = {
            freeShippingThreshold, tipaxEnabled, postMaxWeight, postBasePrice, peykPrice,
            originCityId, originCityName: city.name, originProvinceId: city.province_id,
            originProvinceName: province?.name || city.province_name,
            postalCode, addressLine1, addressLine2: String(raw.addressLine2 || '').trim(),
            phone: phone || null,
            amadastEnabled, amadastTimeoutMs, amadastFallbackCost, amadastFallbackMode,
            amadastAllowCouriers, amadastExtraCost, amadastExtraCostPercent, amadastCodEnabled,
        };
        const settingsStr = JSON.stringify(legacySettings);
        await db.execute(sql`
            INSERT INTO app_settings (key, value, updated_at) VALUES ('SHIPPING_RULES', ${settingsStr}, NOW())
            ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
        `);

        res.json({ success: true, data: legacySettings, message: 'Logistics origin & Amadast settings saved' });
    } catch (error: any) {
        logger.error('Failed to set logistics settings', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ---------- Amadast city/province lookup endpoints ----------

router.get('/amadast/provinces', async (_req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.set('Pragma', 'no-cache');
    res.json({ success: true, data: getAllProvinces() });
});

router.get('/amadast/cities', async (req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.set('Pragma', 'no-cache');
    const provinceId = Number(req.query.provinceId);
    if (!Number.isFinite(provinceId) || provinceId <= 0) {
        return res.status(400).json({ success: false, error: 'provinceId query param required' });
    }
    res.json({ success: true, data: getCitiesByProvinceId(provinceId) });
});

router.get('/amadast/circuit', async (_req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store');
    res.json({ success: true, data: getAmadastCircuitStatus() });
});

// Test quote — validates origin + destination wiring without creating an order
router.post('/amadast/test-quote', async (req: Request, res: Response) => {
    try {
        const { toCityId, toCityName, weight, value, packageType } = req.body as any;
        let destId: number | null = null;
        if (toCityId) destId = normalizeCityId(toCityId);
        else if (toCityName) destId = normalizeCityId(toCityName);
        if (!destId) return res.status(400).json({ success: false, error: 'toCityId or toCityName required' });

        // Get origin from settings
        const rowRes = await db.execute(sql`SELECT * FROM shipping_settings WHERE is_active = true LIMIT 1`);
        const row: any = rowRes.rows[0];
        let fromId: number | null = row?.origin_city_id ? Number(row.origin_city_id) : null;
        let couriers: number[] = Array.isArray(row?.amadast_allow_couriers) ? row.amadast_allow_couriers : [13, 4, 18, 26];
        let timeoutMs = row?.amadast_timeout_ms ? Number(row.amadast_timeout_ms) : 4000;
        if (!fromId) {
            const legacy = await db.execute(sql`SELECT value FROM app_settings WHERE key='SHIPPING_RULES' LIMIT 1`);
            const parsed: any = legacy.rows[0]?.value ? JSON.parse(String(legacy.rows[0].value)) : {};
            fromId = parsed.originCityId ? Number(parsed.originCityId) : null;
            couriers = Array.isArray(parsed.amadastAllowCouriers) ? parsed.amadastAllowCouriers : couriers;
            timeoutMs = Number(parsed.amadastTimeoutMs) || timeoutMs;
        }
        if (!fromId) return res.status(400).json({ success: false, error: 'Origin not configured — save logistics settings first' });

        const w = Math.max(10, Number(weight) || 1000);
        const v = Math.max(0, Number(value) || 100000);
        const pt = Number(packageType) || 4;

        const result = await fetchAmadastQuote(
            { from_city: fromId, to_city: destId, weight: w, package_type: pt, value: v, couriers },
            { timeoutMs, useCache: false }
        );
        if (!result) return res.json({ success: true, data: null, message: 'Amadast returned no quote (using fallback)', circuit: getAmadastCircuitStatus() });
        res.json({ success: true, data: result, circuit: getAmadastCircuitStatus() });
    } catch (e: any) {
        res.status(500).json({ success: false, error: e.message });
    }
});

export default router;
