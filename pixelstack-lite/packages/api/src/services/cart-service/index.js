// src/services/cart-service/index.js
// Local cart service — uses PostgreSQL directly instead of Saleor GraphQL.

import { db } from '../../config/drizzle.js';
import { carts, sql } from '../../config/drizzle.js';
import { logger } from '../../utils/logger.js';

/**
 * Generate a unique checkout ID.
 */
function generateCheckoutId() {
  return `checkout_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Get or create a cart by checkoutId.
 */
async function getCart(checkoutId) {
  const [cart] = await db.select().from(carts).where(sql`${carts.id} = ${checkoutId}`).limit(1);
  return cart || null;
}

/**
 * Create a new cart.
 */
async function createCart(userId = null, guestId = null) {
  const id = generateCheckoutId();
  const [cart] = await db.insert(carts).values({
    id,
    userId: userId || null,
    sessionId: guestId || null,
    items: '[]',
  }).returning();
  return cart;
}

/**
 * Parse cart items from JSON string.
 */
function parseItems(cart) {
  try {
    return typeof cart.items === 'string' ? JSON.parse(cart.items) : (cart.items || []);
  } catch {
    return [];
  }
}

/**
 * Serialize cart items to JSON string.
 */
function serializeItems(items) {
  return JSON.stringify(items);
}

// === Exported functions ===

/**
 * Fetch product by slug — uses Strapi REST API.
 */
export async function fetchProductBySlug(slug, channel = 'default-channel') {
  try {
    const { default: axios } = await import('axios');
    const STRAPI_URL = process.env.STRAPI_API_URL || 'http://localhost:1337';
    const TOKEN = process.env.STRAPI_API_TOKEN || '';

    const response = await axios.get(`${STRAPI_URL}/api/products`, {
      params: {
        'filters[slug][$eq]': slug,
        'populate[0]': 'thumbnail',
        'populate[1]': 'media',
        'populate[2]': 'category',
        'populate[3]': 'variants',
        'populate[4]': 'attributesList',
        'pagination[pageSize]': 1,
      },
      headers: TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {},
      timeout: 5000,
    });

    const item = response.data?.data?.[0];
    if (!item) return null;

    const a = item.attributes || item;
    return {
      id: String(item.id),
      name: a.name,
      slug: a.slug,
      description: a.description || '',
      price: a.price || 0,
      originalPrice: a.originalPrice || a.price || 0,
      currency: a.currency || 'USD',
      stock: a.stock || 0,
      isAvailable: a.isAvailable !== false,
      thumbnail: a.thumbnail?.url || null,
      category: a.category?.name || null,
    };
  } catch (error) {
    logger.error('[CartService] fetchProductBySlug failed:', error.message);
    return null;
  }
}

/**
 * Fetch cart by checkout ID.
 */
export async function fetchCartById(checkoutId) {
  const cart = await getCart(checkoutId);
  if (!cart) return null;

  const items = parseItems(cart);
  const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  return {
    id: cart.id,
    lines: items,
    totalPrice: { gross: { amount: subtotal, currency: 'IRR' } },
    email: cart.sessionId || null,
    billingAddress: null,
    shippingAddress: null,
    deliveryMethod: null,
  };
}

/**
 * Add item to cart.
 */
export async function addItemToCart(variantId, quantity, channel, checkoutId, userId) {
  let cart = checkoutId ? await getCart(checkoutId) : null;

  if (!cart) {
    cart = await createCart(userId);
    checkoutId = cart.id;
  }

  const items = parseItems(cart);
  const existingIndex = items.findIndex(item => item.variantId === variantId);

  if (existingIndex >= 0) {
    items[existingIndex].quantity += quantity;
  } else {
    // Fetch product details
    const product = await fetchProductBySlug(variantId, channel);
    items.push({
      variantId,
      quantity,
      name: product?.name || variantId,
      price: product?.price || 0,
      currency: product?.currency || 'IRR',
      thumbnail: product?.thumbnail || null,
    });
  }

  await db.update(carts).set({
    items: serializeItems(items),
  }).where(sql`${carts.id} = ${checkoutId}`);

  return { checkoutId, cart: await fetchCartById(checkoutId) };
}

/**
 * Update cart item quantities.
 */
export async function updateCartItem(checkoutId, lines) {
  const cart = await getCart(checkoutId);
  if (!cart) throw new Error('Cart not found');

  const items = parseItems(cart);

  for (const line of lines) {
    const index = items.findIndex(item => item.variantId === line.variantId);
    if (index >= 0) {
      items[index].quantity = line.quantity;
    }
  }

  await db.update(carts).set({
    items: serializeItems(items),
  }).where(sql`${carts.id} = ${checkoutId}`);

  return await fetchCartById(checkoutId);
}

/**
 * Remove item from cart.
 */
export async function removeFromCart(checkoutId, lineId) {
  const cart = await getCart(checkoutId);
  if (!cart) throw new Error('Cart not found');

  const items = parseItems(cart).filter(item => item.variantId !== lineId);

  await db.update(carts).set({
    items: serializeItems(items),
  }).where(sql`${carts.id} = ${checkoutId}`);

  return await fetchCartById(checkoutId);
}

/**
 * Create checkout with multiple lines.
 */
export async function createCheckoutWithLines(lines, channel, userId) {
  const cart = await createCart(userId);
  const items = [];

  for (const line of lines) {
    const product = await fetchProductBySlug(line.variantId, channel);
    items.push({
      variantId: line.variantId,
      quantity: line.quantity || 1,
      name: product?.name || line.variantId,
      price: product?.price || 0,
      currency: product?.currency || 'IRR',
      thumbnail: product?.thumbnail || null,
    });
  }

  await db.update(carts).set({
    items: serializeItems(items),
  }).where(sql`${carts.id} = ${cart.id}`);

  return { checkoutId: cart.id, cart: await fetchCartById(cart.id) };
}

/**
 * Update cart email.
 */
export async function updateCartEmail(checkoutId, email) {
  const cart = await getCart(checkoutId);
  if (!cart) throw new Error('Cart not found');

  await db.update(carts).set({
    sessionId: email,
  }).where(sql`${carts.id} = ${checkoutId}`);

  return await fetchCartById(checkoutId);
}

/**
 * Update cart addresses.
 */
export async function updateCartAddresses(checkoutId, address) {
  // Store address in items metadata or create separate table
  // For now, just return the cart (addresses can be stored in order creation)
  return await fetchCartById(checkoutId);
}

/**
 * Set delivery method.
 */
export async function setCartDeliveryMethod(checkoutId, deliveryMethodId) {
  // Store delivery method in cart metadata
  return await fetchCartById(checkoutId);
}

/**
 * Initialize payment — mock for Lite mode.
 */
export async function initializeSaleorTransaction(checkoutId, amount, paymentGateway) {
  logger.info(`[CartService] Payment initialized: ${checkoutId}, amount: ${amount}, gateway: ${paymentGateway}`);
  return {
    transactionId: `tx_${Date.now()}`,
    status: 'pending',
    paymentGateway,
    amount,
  };
}
