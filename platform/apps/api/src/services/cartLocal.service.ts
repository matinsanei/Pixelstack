// src/services/cartLocal.service.ts
import { db } from '../config/drizzle.js';
import { carts, type CartItem as SchemaCartItem } from '../db/schema.js';
import { eq, sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { saleorDb } from '../config/saleor-db.js';
import { fromGlobalId } from '../utils/saleor-id.js';
import type { EnrichedCartItem, CartOwner } from '../types/cart.types.js';

const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || 'https://media.pixelstack.cloud';
const MEDIA_BUCKET = 'saleor-media';

function ownerClause(owner: CartOwner) {
  return owner.type === 'user'
    ? eq(carts.userId, owner.id)
    : eq(carts.guestId, owner.id);
}

export async function getOrCreateCart(owner: CartOwner) {
  const [cart] = await db.select().from(carts).where(ownerClause(owner)).limit(1);

  if (cart) {
    await db.update(carts).set({ lastActivity: new Date() }).where(eq(carts.id, cart.id));
    return cart;
  }

  const values =
    owner.type === 'user'
      ? { userId: owner.id, items: [] as SchemaCartItem[] }
      : { guestId: owner.id, items: [] as SchemaCartItem[] };

  const [newCart] = await db.insert(carts).values(values).returning();

  if (!newCart) throw new Error('Failed to create cart');

  logger.info(`[CartLocal] Created cart for ${owner.type} ${owner.id}`);
  return newCart;
}

export async function addItem(owner: CartOwner, variantId: string, quantity: number): Promise<SchemaCartItem[]> {
  const cart = await getOrCreateCart(owner);
  const items: SchemaCartItem[] = Array.isArray(cart.items) ? (cart.items as SchemaCartItem[]) : [];

  const strVariantId = String(variantId);
  const idx = items.findIndex(item => String(item.variantId) === strVariantId);

  let price = items[idx]?.price || 0;
  if (!price) {
    try {
      const numId = Number(fromGlobalId(strVariantId) ?? strVariantId);
      const r = await saleorDb.execute(sql`SELECT min_price FROM product_productvariant WHERE id = ${numId}`);
      price = parseFloat((r.rows[0] as any)?.min_price) || 0;
    } catch {}
  }

  if (idx >= 0) {
    items[idx]!.quantity += quantity;
    if (price) items[idx]!.price = price;
  } else {
    items.push({ variantId: strVariantId, quantity, price, addedAt: new Date().toISOString() });
  }

  await db.update(carts)
    .set({ items, updatedAt: new Date(), lastActivity: new Date() })
    .where(eq(carts.id, cart.id));

  logger.info(`[CartLocal] Added ${variantId} x${quantity} for ${owner.type} ${owner.id}`);
  return items;
}

export async function updateItemQuantity(owner: CartOwner, variantId: string, quantity: number): Promise<SchemaCartItem[]> {
  const cart = await getOrCreateCart(owner);
  const items: SchemaCartItem[] = Array.isArray(cart.items) ? (cart.items as SchemaCartItem[]) : [];

  const strVariantId = String(variantId);
  const idx = items.findIndex(item => String(item.variantId) === strVariantId);
  if (idx >= 0) {
    if (quantity <= 0) {
      items.splice(idx, 1);
    } else {
      items[idx]!.quantity = quantity;
    }
  }

  await db.update(carts)
    .set({ items, updatedAt: new Date(), lastActivity: new Date() })
    .where(eq(carts.id, cart.id));

  logger.info(`[CartLocal] Updated ${variantId} → qty ${quantity} for ${owner.type} ${owner.id}`);
  return items;
}

export async function removeItem(owner: CartOwner, variantId: string): Promise<SchemaCartItem[]> {
  const cart = await getOrCreateCart(owner);
  const items: SchemaCartItem[] = Array.isArray(cart.items) ? (cart.items as SchemaCartItem[]) : [];
  const strVariantId = String(variantId);
  const filtered = items.filter(item => String(item.variantId) !== strVariantId);

  await db.update(carts)
    .set({ items: filtered, updatedAt: new Date(), lastActivity: new Date() })
    .where(eq(carts.id, cart.id));

  logger.info(`[CartLocal] Removed ${variantId} for ${owner.type} ${owner.id}`);
  return filtered;
}

export async function clearCart(owner: CartOwner): Promise<void> {
  await db.update(carts)
    .set({ items: [], updatedAt: new Date() })
    .where(ownerClause(owner));

  logger.info(`[CartLocal] Cleared cart for ${owner.type} ${owner.id}`);
}

export async function getCartItems(owner: CartOwner): Promise<SchemaCartItem[]> {
  const cart = await getOrCreateCart(owner);
  return Array.isArray(cart.items) ? (cart.items as SchemaCartItem[]) : [];
}

export async function getCartItemsEnriched(owner: CartOwner): Promise<EnrichedCartItem[]> {
  const cart = await getOrCreateCart(owner);
  const items: SchemaCartItem[] = Array.isArray(cart.items) ? (cart.items as SchemaCartItem[]) : [];

  if (items.length === 0) return [];

  const variantIds = items.map(item => item.variantId);

  const numericIds = variantIds
    .map(id => {
      const decoded = fromGlobalId(id);
      return decoded !== null && !isNaN(decoded) ? decoded : Number(id);
    })
    .filter((id): id is number => !isNaN(id));

  let result;
  try {
    result = await saleorDb.execute(sql`
      SELECT
        pv.id AS variant_id,
        pv.name AS variant_name,
        p.id AS product_id,
        p.name AS product_name,
        p.slug AS product_slug,
        p.thumbnail_url,
        p.min_price,
        p.currency
      FROM product_productvariant pv
      JOIN product_details_view p ON pv.product_id = p.id
      WHERE pv.id = ANY(ARRAY[${sql.raw(numericIds.join(','))}]::int[])
    `);
  } catch (err: any) {
    logger.error(`[CartLocal] Saleor DB query failed for variant IDs [${numericIds.join(',')}]: ${err.message}`);
    return items.map(item => ({
      variantId: item.variantId,
      quantity: item.quantity,
      addedAt: item.addedAt,
      product: (item as any).price ? { id: 0, name: 'Product', slug: '', price: (item as any).price, currency: 'USD' } : null,
    }));
  }

  const productMap = new Map<number, any>();
  for (const row of result.rows) {
    productMap.set(Number(row.variant_id), row);
  }

  return items.map(item => {
    const numericId = fromGlobalId(item.variantId) ?? Number(item.variantId);
    const product = productMap.get(numericId);
    return {
      variantId: item.variantId,
      quantity: item.quantity,
      addedAt: item.addedAt,
      product: product ? {
        id: product.product_id,
        name: product.product_name,
        slug: product.product_slug,
        image: product.thumbnail_url
          ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${product.thumbnail_url}`
          : undefined,
        price: parseFloat(product.min_price) || 0,
        currency: product.currency || 'USD',
      } : null,
    };
  });
}

/**
 * Merge guest cart into user cart after login, then delete the guest cart row.
 */
export async function mergeGuestCartToUser(userId: string, guestId: string): Promise<number> {
  const guestCart = await db.select().from(carts).where(eq(carts.guestId, guestId)).limit(1);
  if (!guestCart[0] || !Array.isArray(guestCart[0].items) || guestCart[0].items.length === 0) {
    return 0;
  }

  const guestItems = guestCart[0].items as SchemaCartItem[];

  for (const item of guestItems) {
    await addItem({ type: 'user', id: userId }, item.variantId, item.quantity);
  }

  await db.delete(carts).where(eq(carts.guestId, guestId));

  logger.info(`[CartLocal] Merged ${guestItems.length} guest items into user ${userId}`);
  return guestItems.length;
}
