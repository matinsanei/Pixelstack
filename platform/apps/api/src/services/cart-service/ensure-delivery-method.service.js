// apps/api/src/services/cart-service/ensure-delivery-method.service.js
// Ensures a Saleor checkout has a deliveryMethod set BEFORE applying a promo code.
//
// Saleor only applies a SHIPPING (free-shipping) voucher when the checkout already
// has a delivery method selected — otherwise checkoutAddPromoCode raises
// VOUCHER_NOT_APPLICABLE. In PixelStack the user applies the voucher from the cart
// page (before the checkout steps), so the Saleor checkout has no delivery method yet.
//
// availableShippingMethods is only populated once a shipping address is present
// (methods are address/country-scoped). So when the checkout has no delivery method
// and no available methods:
//   1. if the checkout has NO shipping address, we temporarily set a symbolic
//      IR/Tehran address so Saleor exposes its shipping methods (this is later
//      overwritten by the real address at checkout); if it DOES have an address we
//      never touch it.
//   2. pick a method (prefer a zero-priced one, else the first available) and set it.
// The real Node logistics cost is applied later in payment.checkout.controller.ts.
// Node adds NO discount logic here — this only satisfies Saleor's precondition.

import { logger } from '../../utils/logger.js';

const DEFAULT_URL = 'http://saleor-api:8000/graphql/';

// A symbolic address that resolves to the IR shipping methods in production.
// Using first/last/city matching the country so checkoutShippingAddressUpdate passes.
const SYMBOLIC_ADDRESS = {
  firstName: 'Pixel',
  lastName: 'Stack',
  streetAddress1: 'Tehran',
  city: 'Tehran',
  country: 'IR',
  postalCode: '0000000000',
};

async function getExecutor() {
  const [{ saleorGraphQLWithRetry }, { getSecret }, queries] = await Promise.all([
    import('../payment/saleor-client.js'),
    import('../secret-store.service.js'),
    import('./queries.js'),
  ]);
  const url = process.env.SALEOR_API_URL || DEFAULT_URL;
  const token = getSecret('SALEOR_ADMIN_AUTH_TOKEN');
  if (!token) return null;
  return {
    query: (q, v) => saleorGraphQLWithRetry(q, v, url, token),
    GET_CART_QUERY: queries.GET_CART_QUERY,
    CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION: queries.CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION,
    CHECKOUT_SHIPPING_ADDRESS_UPDATE_MUTATION: queries.CHECKOUT_SHIPPING_ADDRESS_UPDATE_MUTATION,
  };
}

async function fetchCheckout(exec, checkoutId) {
  const res = await exec.query(exec.GET_CART_QUERY, { id: checkoutId });
  const checkout = res?.data?.checkout;
  if (!checkout) {
    logger.warn(`[EnsureDeliveryMethod] Checkout ${checkoutId} not found — skipping`);
    return null;
  }
  return checkout;
}

/**
 * Ensure the Saleor checkout has a delivery method selected. Idempotent.
 * @param {string} checkoutId
 * @returns {Promise<boolean>} true if a delivery method is (or was already) set
 */
export async function ensureDeliveryMethodOnCheckout(checkoutId) {
  if (!checkoutId) return false;
  const exec = await getExecutor();
  if (!exec) {
    logger.warn('[EnsureDeliveryMethod] Saleor token missing — skipping delivery method pre-set');
    return false;
  }
  try {
    let checkout = await fetchCheckout(exec, checkoutId);
    if (!checkout) return false;

    // Already has a selected delivery method — nothing to do (idempotent).
    if (checkout.deliveryMethod?.id) {
      return true;
    }

    // If no shipping address is present, availableShippingMethods is empty and
    // direct delivery-method assignment fails (DELIVERY_METHOD_NOT_APPLICABLE).
    // Set a symbolic IR/Tehran address so Saleor exposes its methods. If the
    // checkout already has an address (real one), leave it untouched.
    if ((checkout.availableShippingMethods || []).length === 0) {
      if (!checkout.shippingAddress?.id) {
        try {
          const addrRes = await exec.query(exec.CHECKOUT_SHIPPING_ADDRESS_UPDATE_MUTATION, {
            checkoutId,
            shippingAddress: SYMBOLIC_ADDRESS,
          });
          const addrErrs = addrRes?.data?.checkoutShippingAddressUpdate?.errors;
          if (addrErrs?.length) {
            logger.warn(`[EnsureDeliveryMethod] Symbolic address update errors on ${checkoutId}: ${JSON.stringify(addrErrs)}`);
            return false;
          }
          logger.info(`[EnsureDeliveryMethod] Set symbolic IR address on checkout ${checkoutId} to expose shipping methods`);
        } catch (e) {
          logger.warn(`[EnsureDeliveryMethod] Symbolic address set failed (non-critical): ${e?.message}`);
        }
      }
      // Re-fetch to get the now-populated availableShippingMethods.
      checkout = await fetchCheckout(exec, checkoutId);
      if (!checkout) return false;
    }

    const methods = checkout.availableShippingMethods || [];
    if (methods.length === 0) {
      logger.warn(`[EnsureDeliveryMethod] Checkout ${checkoutId} still has no available shipping methods — cannot pre-set delivery method`);
      return false;
    }

    // Prefer a zero-priced method when present (keeps saleorTotal/ssot unaffected),
    // otherwise fall back to the first available method — any works to satisfy Saleor.
    const zeroPriced = methods.find((m) => Number(m.price?.amount || 0) === 0);
    const selected = zeroPriced || methods[0];
    const dmRes = await exec.query(exec.CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION, {
      checkoutId,
      deliveryMethodId: selected.id,
    });
    const dmErrors = dmRes?.data?.checkoutDeliveryMethodUpdate?.errors;
    if (dmErrors?.length) {
      logger.warn(`[EnsureDeliveryMethod] Delivery method update errors for ${checkoutId}: ${JSON.stringify(dmErrors)}`);
      return false;
    }
    const dmCheckout = dmRes?.data?.checkoutDeliveryMethodUpdate?.checkout;
    if (dmCheckout?.deliveryMethod?.id === selected.id) {
      logger.info(`[EnsureDeliveryMethod] Set delivery method '${selected.id}' on checkout ${checkoutId} (symbolic, price ${selected.price?.amount ?? 0})`);
      return true;
    }
    logger.warn(`[EnsureDeliveryMethod] Delivery method not confirmed on checkout ${checkoutId}`);
    return false;
  } catch (e) {
    // Non-critical: Saleor promo apply may still work for non-shipping vouchers.
    logger.warn(`[EnsureDeliveryMethod] Pre-set delivery method failed (non-critical): ${e?.message}`);
    return false;
  }
}
