// apps/api/src/services/cart-service/cart-item.service.js
import { executeGraphQL } from '../saleor.client.js';
import { logger } from '../../utils/logger.js';
import {
  CHECKOUT_CREATE_MUTATION,
  CHECKOUT_LINES_ADD_MUTATION,
  CHECKOUT_LINES_UPDATE_MUTATION,
  CHECKOUT_LINE_DELETE_MUTATION,
} from './queries.js';
import { fetchCartById } from './cart-fetch.service.js';
import { getOrCreateSaleorCustomer } from '../saleorCustomer.service.js';
import { toGlobalId } from '../../utils/saleor-id.js';

const CHECKOUT_CUSTOMER_ATTACH_MUTATION = `
  mutation CheckoutCustomerAttach($checkoutId: ID!, $customerId: ID!) {
    checkoutCustomerAttach(id: $checkoutId, customerId: $customerId) {
      checkout {
        id
      }
      errors {
        field
        message
      }
    }
  }
`;

/**
 * Ensures that a variant ID is always in Saleor global ID format.
 * If a plain numeric ID is passed (e.g. 399), it is converted to
 * "UHJvZHVjdFZhcmlhbnQ6Mzk5".  Already‑formatted strings are returned as‑is.
 */
function ensureGlobalVariantId(id) {
  if (typeof id === 'number' || !String(id).includes(':')) {
    return toGlobalId('ProductVariant', String(id));
  }
  return String(id);
}

/**
 * Create a new checkout or add an item to an existing one.
 * If a userId is provided, lazily creates a Saleor customer and attaches
 * them to the checkout (non-critical – failures are logged, not thrown).
 *
 * @param {string} variantId
 * @param {number} quantity
 * @param {string} channel
 * @param {string} [checkoutId]
 * @param {string} [userId] – internal user UUID (from JWT)
 * @returns {Promise<{checkoutId: string, cart: object}>}
 */
export async function addItemToCart(variantId, quantity, channel, checkoutId, userId) {
  if (!variantId || !quantity || !channel) {
    logger.warn('[CART_SERVICE] addItemToCart called with missing parameters.', {
      variantId,
      quantity,
      channel,
      checkoutId,
    });
    throw new Error('Variant ID, quantity, and channel are required.');
  }

  // ════════════════════════════════════════════════════════════════════
  // 🔁 Convert plain numeric variant ID to Saleor global ID
  // ════════════════════════════════════════════════════════════════════
  const globalVariantId = ensureGlobalVariantId(variantId);

  try {
    let currentCheckoutId = checkoutId;

    // ── 1. Create checkout if none exists ────────────────────────────────
    if (!currentCheckoutId) {
      logger.info('[CART_SERVICE] No existing checkoutId, creating new checkout', {
        variantId: globalVariantId,
        quantity,
        channel,
      });

      const response = await executeGraphQL(CHECKOUT_CREATE_MUTATION, {
        input: {
          channel,
          lines: [{ variantId: globalVariantId, quantity }],
        },
      });

      if (response.errors || !response.data?.checkoutCreate?.checkout) {
        logger.error('[CART_SERVICE] Failed to create checkout', { errors: response.errors });
        throw new Error(response.errors?.[0]?.message || 'Failed to create checkout');
      }

      currentCheckoutId = response.data.checkoutCreate.checkout.id;
      logger.info(`[CART_SERVICE] Created new checkout ${currentCheckoutId}`);
    } else {
      // ── 2. Add line to existing checkout ───────────────────────────────
      logger.info('[CART_SERVICE] Adding item to existing checkout', {
        checkoutId: currentCheckoutId,
        variantId: globalVariantId,
        quantity,
      });

      const response = await executeGraphQL(CHECKOUT_LINES_ADD_MUTATION, {
        id: currentCheckoutId,
        lines: [{ variantId: globalVariantId, quantity }],
      });

      if (response.errors || !response.data?.checkoutLinesAdd?.checkout) {
        logger.error(`[CART_SERVICE] Failed to add lines to checkout ${currentCheckoutId}`, {
          errors: response.errors,
        });
        throw new Error(response.errors?.[0]?.message || 'Failed to add lines to checkout');
      }

      logger.info(`[CART_SERVICE] Added item to checkout ${currentCheckoutId}`);
    }

    // ── 3. Lazy Customer Creation (logged-in users only) ────────────────
    if (userId) {
      try {
        const customerId = await getOrCreateSaleorCustomer(userId);

        const attachResult = await executeGraphQL(CHECKOUT_CUSTOMER_ATTACH_MUTATION, {
          checkoutId: currentCheckoutId,
          customerId,
        });

        const attachErrors = attachResult?.data?.checkoutCustomerAttach?.errors;
        if (attachErrors && attachErrors.length > 0) {
          logger.warn(
            `[CART_SERVICE] CheckoutCustomerAttach returned errors for checkout ${currentCheckoutId}:`,
            attachErrors
          );
        } else {
          logger.info(
            `[CART_SERVICE] Attached customer ${customerId} to checkout ${currentCheckoutId}`
          );
        }
      } catch (attachError) {
        // Non-critical – cart still works without the customer attached
        logger.warn(
          `[CART_SERVICE] Could not attach customer to checkout ${currentCheckoutId} (non-critical):`,
          attachError
        );
      }
    }

    // ── 4. Return full cart ────────────────────────────────────────────
    const cart = await fetchCartById(currentCheckoutId);
    return { checkoutId: currentCheckoutId, cart };
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in addItemToCart', {
      error: error.message,
      variantId: globalVariantId,
      quantity,
      channel,
      checkoutId,
    });
    throw error;
  }
}

/**
 * Update quantities (lines) in the checkout.
 */
export async function updateCartItem(checkoutId, lines) {
  if (!checkoutId || !lines || !Array.isArray(lines)) {
    logger.warn('[CART_SERVICE] updateCartItem called with invalid parameters.');
    throw new Error('Checkout ID and lines are required.');
  }

  try {
    const response = await executeGraphQL(CHECKOUT_LINES_UPDATE_MUTATION, {
      id: checkoutId,
      lines,
    });

    if (response.errors || !response.data?.checkoutLinesUpdate?.checkout) {
      logger.error(`[CART_SERVICE] Failed to update lines in checkout ${checkoutId}`, {
        errors: response.errors,
      });
      throw new Error(response.errors?.[0]?.message || 'Failed to update cart items');
    }

    logger.info(`[CART_SERVICE] Updated items in checkout ${checkoutId}`);
    return fetchCartById(checkoutId);
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in updateCartItem', error);
    throw error;
  }
}

/**
 * Remove an item from the cart.
 */
export async function removeFromCart(checkoutId, lineId) {
  if (!checkoutId || !lineId) {
    logger.warn('[CART_SERVICE] removeFromCart called with missing parameters.');
    throw new Error('Checkout ID and line ID are required.');
  }

  try {
    const response = await executeGraphQL(CHECKOUT_LINE_DELETE_MUTATION, {
      id: checkoutId,
      lineId,
    });

    if (response.errors || !response.data?.checkoutLineDelete?.checkout) {
      logger.error(`[CART_SERVICE] Failed to remove line from checkout ${checkoutId}`, {
        errors: response.errors,
      });
      throw new Error(response.errors?.[0]?.message || 'Failed to remove item from cart');
    }

    logger.info(`[CART_SERVICE] Removed item from checkout ${checkoutId}`);
    return fetchCartById(checkoutId);
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in removeFromCart', error);
    throw error;
  }
}