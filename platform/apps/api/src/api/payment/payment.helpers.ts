// src/api/payment/payment.helpers.ts
// Shared helpers extracted from payment.routes.ts — pure functions and
// Saleor GraphQL small wrappers used by both checkout and callback flows.

import { logger } from '../../utils/logger.js';

/**
 * Stable fingerprint for a set of cart lines.
 * Sorted `variantId:qty` joined by `|`. Used to detect Saleor checkout
 * staleness (e.g. voucher applied to old subtotal).
 */
export function fingerprintFor(lines: Array<{ variantId: string; quantity: number }>): string {
  return lines.map((l) => `${l.variantId}:${l.quantity || 1}`).sort().join('|');
}

/**
 * Check if a Saleor checkout's lines are stale compared to local lines.
 * Compares length and each variantId (suffix match for global IDs) + quantity.
 */
export function isSaleorStale(
  saleorLines: Array<{ variant?: { id?: string }; quantity?: number }>,
  localLines: Array<{ variantId: string; quantity: number }>,
): boolean {
  if (saleorLines.length !== localLines.length) return true;
  return saleorLines.some((sl: any, idx: number) => {
    const exp: any = (localLines as any[])[idx];
    const saleorVid = String(sl.variant?.id || '');
    return (!saleorVid.endsWith(exp.variantId) && saleorVid !== exp.variantId) || sl.quantity !== exp.quantity;
  });
}

/**
 * Delete a Saleor checkout — best-effort, never throws.
 */
export async function deleteSaleorCheckout(
  checkoutId: string,
  paymentExecuteGraphQL: (query: string, variables: any) => Promise<any>,
): Promise<void> {
  try {
    await paymentExecuteGraphQL(`mutation DeleteCheckout($id: ID!){ checkoutDelete(id: $id){ errors{ message } } }`, { id: checkoutId }).catch(() => {});
  } catch {
    // non-critical
  }
}

/**
 * Re-apply a voucher to a Saleor checkout — best-effort, logs result.
 * Returns the discount amount reported by Saleor (0 if failed).
 */
export async function reApplyVoucherToCheckout(
  checkoutId: string,
  promoCode: string,
  _paymentExecuteGraphQL: (query: string, variables: any) => Promise<any>,
  saleorApiUrl: string,
  paymentAppToken: string,
): Promise<number> {
  try {
    // Pre-condition: Saleor only applies SHIPPING vouchers when the checkout has a
    // delivery method. Ensure one is set (idempotent, symbolic) before applying so
    // we don't hit VOUCHER_NOT_APPLICABLE. Non-critical — a non-shipping voucher
    // works regardless.
    const { ensureDeliveryMethodOnCheckout } = await import('../../services/cart-service/ensure-delivery-method.service.js');
    await ensureDeliveryMethodOnCheckout(checkoutId).catch(() => {});
    const { CHECKOUT_ADD_PROMO_CODE_MUTATION } = await import('../../services/cart-service/queries.js');
    const { saleorGraphQLWithRetry } = await import('../../services/payment/saleor-client.js');
    const res: any = await saleorGraphQLWithRetry(
      CHECKOUT_ADD_PROMO_CODE_MUTATION,
      { checkoutId, promoCode },
      saleorApiUrl,
      paymentAppToken,
    );
    const errs = res?.data?.checkoutAddPromoCode?.errors;
    if (errs?.length) {
      logger.warn(`[Payment] checkoutAddPromoCode voucher '${promoCode}' errors: ${JSON.stringify(errs)}`);
      return 0;
    }
    const discount = Number(res?.data?.checkoutAddPromoCode?.checkout?.discount?.amount || 0);
    logger.info(`[Payment] Voucher '${promoCode}' re-applied to checkout ${checkoutId} — discount: ${discount}`);
    return discount;
  } catch (e: any) {
    logger.warn(`[Payment] Voucher re-apply non-critical '${promoCode}': ${e.message}`);
    return 0;
  }
}
