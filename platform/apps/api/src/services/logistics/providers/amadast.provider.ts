// platform/apps/api/src/services/logistics/providers/amadast.provider.ts
import type { IShippingProvider, CartInfo, AddressInfo, GatewayValidationResult, ShippingCostResult } from '../types.js';
import { getLogisticsSettings } from '../settings.util.js';
import { fetchAmadastQuote, normalizeWeightGrams, getPackageTypeByDimensions } from '../amadast.client.js';
import { normalizeCityId } from '../amadast-city-mapper.js';
import { logger } from '../../../utils/logger.js';

// Known Amadast provider IDs (mirrors AMDSP_ShippingMethod)
const KNOWN_COURIERS = new Set([13, 4, 19, 22, 26, 18, 793, 794]);
const EXCLUDED = new Set([16]); // MAHEX excluded per WP

function displayNameForCourier(id: number): string {
  const map: Record<number, string> = {
    13: 'پست پیشتاز (آمادست)',
    4: 'تیپاکس (آمادست)',
    19: 'فوروارد - اکسپرس',
    22: 'فوروارد - پست پیشتاز',
    26: 'باکسیت (آمادست)',
    18: 'چاپار (آمادست)',
    793: 'دیجی‌اکسپرس',
    794: 'پارسی پست',
  };
  return map[id] || `سرویس ${id}`;
}

export class AmadastProvider implements IShippingProvider {
  public slug = 'amadast';
  public displayName = 'آمادست (محاسبه آنلاین)';

  public async validate(_cart: CartInfo, address?: AddressInfo): Promise<GatewayValidationResult> {
    const s = await getLogisticsSettings();
    if (!s.amadastEnabled) return { isValid: false, reason: 'آمادست غیرفعال است' };
    if (!address?.city) return { isValid: false, reason: 'برای محاسبه آمادست، شهر مقصد لازم است' };

    const toId = normalizeCityId(address.city);
    if (!toId) return { isValid: false, reason: `شهر "${address.city}" در لیست آمادست یافت نشد` };

    const fromId = s.originCityId;
    if (!fromId) return { isValid: false, reason: 'مبدا در تنظیمات لجستیک ثبت نشده' };

    // Weight check via per-courier max is done in calculateCost
    return { isValid: true };
  }

  public async calculateCost(cart: CartInfo, address?: AddressInfo): Promise<ShippingCostResult> {
    const s = await getLogisticsSettings();
    const toId = normalizeCityId(address?.city || '')!;
    const fromId = Number(s.originCityId);
    const weight = normalizeWeightGrams(Number(cart.totalWeightGrams || 1000));
    const value = Math.round(Number(cart.subtotal || 0)); // already in IRR; conversion if needed happens at caller
    // package_type: use dimensions if present on cart items
    let dims: { length: number; width: number; height: number } | undefined;
    try {
      const items: any[] = cart.items || [];
      // take max dims among items (simple heuristic)
      let maxL = 0, maxW = 0, maxH = 0;
      for (const it of items) {
        const p: any = it.product || it;
        const l = Number(p?.length ?? p?.dimensions?.length ?? 0);
        const w = Number(p?.width ?? p?.dimensions?.width ?? 0);
        const h = Number(p?.height ?? p?.dimensions?.height ?? 0);
        maxL = Math.max(maxL, l);
        maxW = Math.max(maxW, w);
        maxH = Math.max(maxH, h);
      }
      if (maxL || maxW || maxH) dims = { length: maxL, width: maxW, height: maxH };
    } catch {}
    const packageType = getPackageTypeByDimensions(dims);

    const allowCouriers = (Array.isArray(s.amadastAllowCouriers) && s.amadastAllowCouriers.length > 0
      ? s.amadastAllowCouriers
      : [13, 4, 18, 26]).map(Number).filter(n => KNOWN_COURIERS.has(n) && !EXCLUDED.has(n));

    // Peyk/in-person are handled by separate providers — exclude here

    const quote = await fetchAmadastQuote(
      {
        from_city: fromId,
        to_city: toId,
        weight,
        package_type: packageType,
        value,
        couriers: allowCouriers,
        meta_data: {
          plugin_version: '3.3.1-enterprise',
          site_url: process.env.DOMAIN_NAME ? `https://${process.env.DOMAIN_NAME}` : 'https://pixelstack.cloud',
        },
      },
      { timeoutMs: Number(s.amadastTimeoutMs || 4000), useCache: true }
    );

    if (quote && quote.items && quote.items.length > 0) {
      // Pick cheapest item among allowed couriers (WP dedup logic: cheapest per provider)
      let cheapest: any = null;
      for (const it of quote.items) {
        const price = it.discounted_price != null ? Number(it.discounted_price) : Number(it.price);
        if (!Number.isFinite(price) || price <= 0) continue;
        if (!cheapest || price < cheapest.price) cheapest = { item: it, price };
      }
      if (cheapest) {
        let finalPrice = cheapest.price + Number(s.amadastExtraCost || 0) + (cheapest.price * Number(s.amadastExtraCostPercent || 0) / 100);
        finalPrice = Math.max(0, Math.ceil(finalPrice / 1000) * 1000); // round up to 1000 like WP
        // free shipping threshold
        if (Number(s.freeShippingThreshold) > 0 && Number(cart.subtotal) >= Number(s.freeShippingThreshold)) {
          finalPrice = 0;
        }
        const courierId = Number(cheapest.item.shipping_method || cheapest.item.id);
        logger.info(`[AmadastProvider] cheapest ${courierId} price ${finalPrice} (raw ${cheapest.price})`);
        return {
          price: finalPrice,
          isPostPaid: false,
          estimatedDaysMin: 2,
          estimatedDaysMax: 5,
          currency: 'IRR',
        };
      }
    }

    // Fallback — fixed cost so checkout is never blocked
    if (s.amadastFallbackMode === 'message') {
      logger.warn('[AmadastProvider] using fallback message mode (price 0)');
      return { price: 0, isPostPaid: false, currency: 'IRR' };
    }
    const base = Number(s.amadastFallbackCost || 500000);
    const perKilo = 0; // could expose per-kilo extra if needed
    const kilos = Math.round(weight / 1000);
    let fallbackPrice = base + kilos * perKilo;
    if (Number(s.freeShippingThreshold) > 0 && Number(cart.subtotal) >= Number(s.freeShippingThreshold)) fallbackPrice = 0;
    fallbackPrice = Math.max(0, Math.ceil(fallbackPrice / 1000) * 1000);
    logger.warn(`[AmadastProvider] FALLBACK price ${fallbackPrice} (quote miss)`);
    return { price: fallbackPrice, isPostPaid: false, currency: 'IRR' };
  }

  // Bulk expansion — called by ShippingEngine to render per-courier selectable rates
  public async calculateAllCosts(cart: CartInfo, address?: AddressInfo): Promise<Array<{ courierId: number; name: string; price: number; isPostPaid?: boolean }>> {
    const s = await getLogisticsSettings();
    const toId = normalizeCityId(address?.city || '');
    if (!toId) return [];
    const fromId = Number(s.originCityId);
    if (!fromId) return [];
    const weight = normalizeWeightGrams(Number(cart.totalWeightGrams || 0));
    const value = Math.round(Number(cart.subtotal || 0));
    const packageType = getPackageTypeByDimensions();
    const allowCouriers = (Array.isArray(s.amadastAllowCouriers) ? s.amadastAllowCouriers : [13, 4, 18, 26]).map(Number);

    const quote = await fetchAmadastQuote(
      { from_city: fromId, to_city: toId, weight, package_type: packageType, value, couriers: allowCouriers },
      { timeoutMs: Number(s.amadastTimeoutMs || 4000), useCache: true }
    );
    if (quote?.items && quote.items.length > 0) {
      const dedup = new Map<number, number>(); // courierId -> cheapest price
      const nameMap = new Map<number, string>();
      for (const it of quote.items) {
        const courierId = Number(it.shipping_method || it.id);
        if (!allowCouriers.includes(courierId)) continue;
        const raw = it.discounted_price != null ? Number(it.discounted_price) : Number(it.price);
        if (!raw || raw <= 0) continue;
        let final = raw + Number(s.amadastExtraCost || 0) + (raw * Number(s.amadastExtraCostPercent || 0) / 100);
        final = Math.ceil(final / 1000) * 1000;
        if (Number(s.freeShippingThreshold) > 0 && Number(cart.subtotal) >= Number(s.freeShippingThreshold)) final = 0;
        const prev = dedup.get(courierId);
        if (prev == null || final < prev) {
          dedup.set(courierId, final);
          nameMap.set(courierId, displayNameForCourier(courierId));
        }
      }
      const out: Array<{ courierId: number; name: string; price: number }> = [];
      for (const [cid, price] of dedup.entries()) {
        out.push({ courierId: cid, name: nameMap.get(cid) || displayNameForCourier(cid), price });
      }
      if (out.length > 0) return out.sort((a, b) => a.price - b.price);
    }

    // Fallback — single entry so checkout is never blocked (uses first allowed courier id for selection)
    if (s.amadastFallbackMode === 'message') {
      const fallbackCourier = allowCouriers[0] || 13;
      return [{ courierId: fallbackCourier, name: displayNameForCourier(fallbackCourier), price: 0 }];
    }
    const base = Number(s.amadastFallbackCost || 500000);
    const kilos = Math.round(weight / 1000);
    let fallbackPrice = base + kilos * 0;
    if (Number(s.freeShippingThreshold) > 0 && Number(cart.subtotal) >= Number(s.freeShippingThreshold)) fallbackPrice = 0;
    fallbackPrice = Math.max(0, Math.ceil(fallbackPrice / 1000) * 1000);
    const fallbackCourier = allowCouriers[0] || 13;
    return [{ courierId: fallbackCourier, name: displayNameForCourier(fallbackCourier), price: fallbackPrice }];
  }
}
