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
export function ensureGlobalVariantId(id) {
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
    let mutationResponse;
    let isNewCheckout = false;

    // ── 1. Create checkout if none exists ────────────────────────────────
    if (!currentCheckoutId) {
      logger.info('[CART_SERVICE] No existing checkoutId, creating new checkout', {
        variantId: globalVariantId,
        quantity,
        channel,
      });

      mutationResponse = await executeGraphQL(CHECKOUT_CREATE_MUTATION, {
        input: {
          channel,
          lines: [{ variantId: globalVariantId, quantity }],
        },
      });

      const createBusinessErrors = mutationResponse.data?.checkoutCreate?.errors;
      if (mutationResponse.errors || !mutationResponse.data?.checkoutCreate?.checkout) {
        const businessMsg = createBusinessErrors?.[0]?.message;
        const gqlMsg = mutationResponse.errors?.[0]?.message;
        logger.error('[CART_SERVICE] Failed to create checkout', {
          gqlErrors: mutationResponse.errors,
          businessErrors: createBusinessErrors,
        });
        throw new Error(businessMsg || gqlMsg || 'Failed to create checkout');
      }

      currentCheckoutId = mutationResponse.data.checkoutCreate.checkout.id;
      isNewCheckout = true;
      logger.info(`[CART_SERVICE] Created new checkout ${currentCheckoutId}`);
    } else {
      // ── 2. Add line to existing checkout ───────────────────────────────
      logger.info('[CART_SERVICE] Adding item to existing checkout', {
        checkoutId: currentCheckoutId,
        variantId: globalVariantId,
        quantity,
      });

      mutationResponse = await executeGraphQL(CHECKOUT_LINES_ADD_MUTATION, {
        id: currentCheckoutId,
        lines: [{ variantId: globalVariantId, quantity }],
      });

      const linesAddErrors = mutationResponse.data?.checkoutLinesAdd?.errors;
      if (mutationResponse.errors || !mutationResponse.data?.checkoutLinesAdd?.checkout) {
        logger.error(`[CART_SERVICE] Failed to add lines to checkout ${currentCheckoutId}`, {
          gqlErrors: mutationResponse.errors,
          businessErrors: linesAddErrors,
        });
        const msg = linesAddErrors?.[0]?.message || mutationResponse.errors?.[0]?.message || 'Failed to add lines to checkout';
        throw new Error(msg);
      }

      logger.info(`[CART_SERVICE] Added item to checkout ${currentCheckoutId}`);
    }

    // ── Customer attachment handled in payment callback (saleor-user.service.ts) ──

    // ── 4. Return cart from mutation response (no extra fetchCartById) ──────
    // Get cart data from the mutation response
    const cart = isNewCheckout
      ? mutationResponse.data.checkoutCreate.checkout
      : mutationResponse.data.checkoutLinesAdd.checkout;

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

    const updateErrors = response.data?.checkoutLinesUpdate?.errors;
    if (response.errors || !response.data?.checkoutLinesUpdate?.checkout) {
      logger.error(`[CART_SERVICE] Failed to update lines in checkout ${checkoutId}`, {
        gqlErrors: response.errors,
        businessErrors: updateErrors,
      });
      const msg = updateErrors?.[0]?.message || response.errors?.[0]?.message || 'Failed to update cart items';
      throw new Error(msg);
    }

    logger.info(`[CART_SERVICE] Updated items in checkout ${checkoutId}`);
    // Return cart from mutation response (no extra fetchCartById)
    return response.data.checkoutLinesUpdate.checkout;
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

    const deleteErrors = response.data?.checkoutLineDelete?.errors;
    if (response.errors || !response.data?.checkoutLineDelete?.checkout) {
      logger.error(`[CART_SERVICE] Failed to remove line from checkout ${checkoutId}`, {
        gqlErrors: response.errors,
        businessErrors: deleteErrors,
      });
      const msg = deleteErrors?.[0]?.message || response.errors?.[0]?.message || 'Failed to remove item from cart';
      throw new Error(msg);
    }

    logger.info(`[CART_SERVICE] Removed item from checkout ${checkoutId}`);
    // Return cart from mutation response (no extra fetchCartById)
    return response.data.checkoutLineDelete.checkout;
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in removeFromCart', error);
    throw error;
  }
}


/**
 * Structured checkout-line conflicts — thrown when Saleor reports business
 * errors for one or more lines (stock, availability, quantity limits).
 * Carries per-line details (Saleor code, variant IDs, parsed availability)
 * so callers can sync the local cart and return a precise, localizable
 * error instead of a generic message.
 *
 * Top-level `code` is one of INSUFFICIENT_STOCK | PRODUCT_UNAVAILABLE |
 * QUANTITY_LIMIT (dominant conflict wins, stock first).
 */
export class CheckoutConflictError extends Error {
  constructor(code, items) {
    super(code);
    this.name = 'CheckoutConflictError';
    this.code = code;
    // [{ message, code, variantIds, productName, available }]
    this.items = items;
  }
}

// Back-compat alias (was thrown by the first version of this handler).
export const InsufficientStockError = CheckoutConflictError;

// Saleor: "Could not add items <name>. Only <N> remaining in stock."
const STOCK_RE = /Could not add items (.+?)\.\s*Only (\d+) remaining in stock/i;
const STOCK_FALLBACK_RE = /Only (\d+) remaining in stock/i;

export function parseStockError(message) {
  if (typeof message !== 'string') return null;
  let m = STOCK_RE.exec(message);
  if (m) return { message, productName: m[1].trim(), available: Number(m[2]) };
  m = STOCK_FALLBACK_RE.exec(message);
  if (m) return { message, productName: '', available: Number(m[1]) };
  if (/insufficient.?stock|not enough stock/i.test(message)) {
    return { message, productName: '', available: 0 };
  }
  return null;
}

// Saleor codes that mean "this line can never be ordered" → remove from cart.
const UNAVAILABLE_CODES = new Set([
  'UNAVAILABLE_VARIANT_IN_CHANNEL',
  'PRODUCT_NOT_PUBLISHED',
  'PRODUCT_UNAVAILABLE_FOR_PURCHASE',
]);

// Saleor codes that mean "ordered too many" → flag for review, no auto-change.
const LIMIT_CODES = new Set(['QUANTITY_GREATER_THAN_LIMIT']);

/**
 * Normalize a Saleor global ID for comparison: strips dashboard URLs,
 * URL-decodes, and repairs base64 padding. Mirrors the layout service logic.
 */
export function normalizeSaleorId(id) {
  if (!id) return '';
  let out = String(id);
  if (out.includes('://') || out.startsWith('/')) {
    try {
      const url = new URL(out.includes('://') ? out : `http://x${out}`);
      const segments = url.pathname.split('/').filter(Boolean);
      out = segments[segments.length - 1] || out;
    } catch {
      // not a valid URL — keep as-is
    }
  }
  try {
    out = decodeURIComponent(out);
  } catch {
    /* already decoded */
  }
  const remainder = out.length % 4;
  if (remainder !== 0) out = out + '='.repeat(4 - remainder);
  return out;
}

/**
 * Classify raw Saleor checkout errors into structured conflict items.
 * Prefers the machine-readable `code` + `variants`; falls back to message
 * parsing for stock errors (older payloads without codes).
 */
export function classifyCheckoutErrors(businessErrors) {
  const items = [];
  for (const e of businessErrors || []) {
    const message = e?.message || '';
    const code = String(e?.code || '').toUpperCase();
    const variantIds = Array.isArray(e?.variants) ? e.variants.map(normalizeSaleorId).filter(Boolean) : [];

    if (code === 'INSUFFICIENT_STOCK' || (!code && parseStockError(message))) {
      const parsed = parseStockError(message) || {};
      items.push({
        message,
        code: 'INSUFFICIENT_STOCK',
        variantIds,
        productName: parsed.productName || '',
        available: typeof parsed.available === 'number' ? parsed.available : 0,
      });
    } else if (UNAVAILABLE_CODES.has(code)) {
      items.push({ message, code, variantIds, productName: '', available: 0 });
    } else if (LIMIT_CODES.has(code)) {
      items.push({ message, code, variantIds, productName: '', available: -1 });
    } else if (code === 'ZERO_QUANTITY') {
      items.push({ message, code, variantIds, productName: '', available: 0 });
    }
  }
  return items;
}

function dominantConflictCode(items) {
  if (items.some((i) => i.code === 'INSUFFICIENT_STOCK')) return 'INSUFFICIENT_STOCK';
  if (items.some((i) => UNAVAILABLE_CODES.has(i.code) || i.code === 'ZERO_QUANTITY')) return 'PRODUCT_UNAVAILABLE';
  if (items.some((i) => LIMIT_CODES.has(i.code))) return 'QUANTITY_LIMIT';
  return null;
}

/**
 * Create a new checkout with multiple lines at once (optimized for bulk creation).
 * This is more efficient than calling addItemToCart multiple times.
 * 
 * @param {Array<{variantId: string, quantity: number}>} lines - Array of items
 * @param {string} channel - Saleor channel
 * @param {string} [userId] - internal user UUID (from JWT)
 * @returns {Promise<{checkoutId: string, cart: object}>}
 */
export async function createCheckoutWithLines(lines, channel, userId) {
  if (!lines || !Array.isArray(lines) || lines.length === 0 || !channel) {
    logger.warn('[CART_SERVICE] createCheckoutWithLines called with invalid parameters.', {
      lines,
      channel,
    });
    throw new Error('Lines array and channel are required.');
  }

  try {
    // Convert all variant IDs to global format
    const saleorLines = lines.map(line => ({
      variantId: ensureGlobalVariantId(line.variantId),
      quantity: line.quantity
    }));

    logger.info('[CART_SERVICE] Creating new checkout with multiple lines', {
      lineCount: saleorLines.length,
      channel,
    });

    // Create checkout with all lines at once
    const response = await executeGraphQL(CHECKOUT_CREATE_MUTATION, {
      input: {
        channel,
        lines: saleorLines,
      },
    });

    const checkoutBusinessErrors = response.data?.checkoutCreate?.errors;
    if (response.errors || !response.data?.checkoutCreate?.checkout) {
      const businessMsg = checkoutBusinessErrors?.[0]?.message;
      const gqlMsg = response.errors?.[0]?.message;
      logger.error('[CART_SERVICE] Failed to create checkout with lines', {
        gqlErrors: response.errors,
        businessErrors: checkoutBusinessErrors,
      });
      // Structured path: collect ALL classifiable line conflicts so the caller
      // can sync the local cart line-by-line instead of failing generically.
      const conflictItems = classifyCheckoutErrors(checkoutBusinessErrors);
      if (conflictItems.length > 0) {
        throw new CheckoutConflictError(dominantConflictCode(conflictItems), conflictItems);
      }
      throw new Error(businessMsg || gqlMsg || 'Failed to create checkout');
    }

    const checkoutId = response.data.checkoutCreate.checkout.id;
    logger.info(`[CART_SERVICE] Created new checkout ${checkoutId} with ${saleorLines.length} lines`);

    // Customer attachment handled in payment callback (saleor-user.service.ts)

    // Return cart from mutation response (no extra fetchCartById)
    const cart = response.data.checkoutCreate.checkout;
    return { checkoutId, cart };
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in createCheckoutWithLines', {
      error: error.message,
      lineCount: lines?.length,
      channel,
    });
    throw error;
  }
}