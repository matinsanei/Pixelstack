// src/services/cartLocal.service.ts
import { db } from "../config/drizzle.js";
import { carts, type CartItem as SchemaCartItem } from "../db/schema.js";
import { eq, sql } from "drizzle-orm";
import { logger } from "../utils/logger.js";
import { saleorDb } from "../config/saleor-db.js";
import { fromGlobalId, toGlobalId } from "../utils/saleor-id.js";
import type { EnrichedCartItem, CartOwner } from "../types/cart.types.js";
import { getEnrichedProducts } from './saleor-wrapper.service.js';
import { RequestContextStore } from "../core/request-context.js";

const MEDIA_BASE_URL =
  process.env.NEXT_PUBLIC_MEDIA_URL || (process.env.DOMAIN_NAME ? `https://media.${process.env.DOMAIN_NAME}` : '');
const MEDIA_BUCKET = "saleor-media";

function ownerClause(owner: CartOwner) {
  return owner.type === "user"
    ? eq(carts.userId, owner.id)
    : eq(carts.guestId, owner.id);
}

export async function getOrCreateCart(owner: CartOwner, lock = false) {
  const query = db.select().from(carts).where(ownerClause(owner)).limit(1);
  const [cart] = lock
    ? ((await db
        .execute(
          sql`SELECT * FROM carts WHERE ${sql.identifier(owner.type === "user" ? "user_id" : "guest_id")} = ${owner.id} LIMIT 1 FOR UPDATE`,
        )
        .then((r) => r.rows)) as any[])
    : [await query.then((r) => r[0])];

  if (cart) {
    if (lock) {
      await db
        .update(carts)
        .set({ lastActivity: new Date() })
        .where(eq(carts.id, cart.id));
    }
    return cart;
  }

  const values =
    owner.type === "user"
      ? { userId: owner.id, items: [] as SchemaCartItem[] }
      : { guestId: owner.id, items: [] as SchemaCartItem[] };

  try {
    const [newCart] = await db.insert(carts).values(values).returning();
    if (!newCart) throw new Error("Failed to create cart");
    logger.info(`[CartLocal] Created cart for ${owner.type} ${owner.id}`);
    return newCart;
  } catch (err: any) {
    // Handle race condition: another request created the cart between our SELECT and INSERT
    if (err?.code === "23505") {
      logger.info(
        `[CartLocal] Cart already exists for ${owner.type} ${owner.id} (race condition), retrying read`,
      );
      const [existing] = await db
        .select()
        .from(carts)
        .where(ownerClause(owner))
        .limit(1);
      if (existing) return existing;
    }
    throw err;
  }
}

export async function addItem(
  owner: CartOwner,
  variantId: string,
  quantity: number,
): Promise<SchemaCartItem[]> {
  const strVariantId = String(variantId);

  // Price lookup OUTSIDE the lock — doesn't need cart row
  let price = 0;
  try {
    const numId = Number(fromGlobalId(strVariantId) ?? strVariantId);
    const { channelSlug } = RequestContextStore.get();
    const r = await saleorDb.execute(
      sql`
        SELECT pvc.price_amount AS min_price
        FROM product_productvariantchannellisting pvc
        JOIN channel_channel ch ON ch.slug = ${channelSlug}
        WHERE pvc.variant_id = ${numId} AND pvc.channel_id = ch.id
        LIMIT 1
      `,
    );
    price = parseFloat((r.rows[0] as any)?.min_price) || 0;
    if (price <= 0) {
      logger.warn(
        `[CartLocal] Price lookup returned 0 for variant ${variantId}`,
      );
    }
  } catch (err: any) {
    logger.error(
      `[CartLocal] Price lookup failed for variant ${variantId}: ${err.message}`,
    );
  }

  // Lock cart only for the read-modify-write
  const cart = await getOrCreateCart(owner, true);
  const items: SchemaCartItem[] = Array.isArray(cart.items)
    ? (cart.items as SchemaCartItem[])
    : [];

  const idx = items.findIndex(
    (item) => String(item.variantId) === strVariantId,
  );

  // Use existing price if we couldn't fetch new one
  const finalPrice = price || items[idx]?.price || 0;

  if (idx >= 0) {
    items[idx]!.quantity += quantity;
    if (finalPrice) items[idx]!.price = finalPrice;
  } else {
    items.push({
      variantId: strVariantId,
      quantity,
      price: finalPrice,
      addedAt: new Date().toISOString(),
    });
  }

  await db
    .update(carts)
    .set({ items, updatedAt: new Date(), lastActivity: new Date() })
    .where(eq(carts.id, cart.id));

  logger.info(
    `[CartLocal] Added ${variantId} x${quantity} for ${owner.type} ${owner.id}`,
  );
  return items;
}

export async function updateItemQuantity(
  owner: CartOwner,
  variantId: string,
  quantity: number,
): Promise<SchemaCartItem[]> {
  const cart = await getOrCreateCart(owner, true);
  const items: SchemaCartItem[] = Array.isArray(cart.items)
    ? (cart.items as SchemaCartItem[])
    : [];

  const strVariantId = String(variantId);
  const idx = items.findIndex(
    (item) => String(item.variantId) === strVariantId,
  );
  if (idx >= 0) {
    if (quantity <= 0) {
      items.splice(idx, 1);
    } else {
      items[idx]!.quantity = quantity;
    }
  }

  await db
    .update(carts)
    .set({ items, updatedAt: new Date(), lastActivity: new Date() })
    .where(eq(carts.id, cart.id));

  logger.info(
    `[CartLocal] Updated ${variantId} → qty ${quantity} for ${owner.type} ${owner.id}`,
  );
  return items;
}

export async function removeItem(
  owner: CartOwner,
  variantId: string,
): Promise<SchemaCartItem[]> {
  const cart = await getOrCreateCart(owner, true);
  const items: SchemaCartItem[] = Array.isArray(cart.items)
    ? (cart.items as SchemaCartItem[])
    : [];
  const strVariantId = String(variantId);
  const filtered = items.filter(
    (item) => String(item.variantId) !== strVariantId,
  );

  await db
    .update(carts)
    .set({ items: filtered, updatedAt: new Date(), lastActivity: new Date() })
    .where(eq(carts.id, cart.id));

  logger.info(`[CartLocal] Removed ${variantId} for ${owner.type} ${owner.id}`);
  return filtered;
}

export async function clearCart(owner: CartOwner): Promise<void> {
  const cart = await getOrCreateCart(owner, true);
  await db
    .update(carts)
    .set({ items: [], updatedAt: new Date() })
    .where(eq(carts.id, cart.id));

  logger.info(`[CartLocal] Cleared cart for ${owner.type} ${owner.id}`);
}

/**
 * Remove only the given variant ids from the user's cart. Used after a
 * successful online payment so the paid lines don't linger (and can't be
 * re-ordered), while anything the user added in another tab during payment
 * stays for the next purchase.
 */
export async function removeCartVariantIds(
  owner: CartOwner,
  variantIds: string[],
): Promise<void> {
  if (!variantIds || variantIds.length === 0) return;
  const cart = await getOrCreateCart(owner, true);
  const items = Array.isArray(cart.items) ? (cart.items as SchemaCartItem[]) : [];
  const set = new Set(variantIds.map((v) => String(v)));
  const filtered = items.filter((it) => !set.has(String(it.variantId)));

  if (filtered.length !== items.length) {
    await db
      .update(carts)
      .set({ items: filtered, updatedAt: new Date() })
      .where(eq(carts.id, cart.id));
    logger.info(
      `[CartLocal] Removed ${items.length - filtered.length} paid line(s) from cart ${owner.type}:${owner.id}`,
    );
  }
}

export async function getCartItems(
  owner: CartOwner,
): Promise<SchemaCartItem[]> {
  const cart = await getOrCreateCart(owner);
  return Array.isArray(cart.items) ? (cart.items as SchemaCartItem[]) : [];
}

export async function enrichCartItems(
  items: SchemaCartItem[],
): Promise<EnrichedCartItem[]> {
  if (items.length === 0) return [];

  const variantIds = items.map((item) => item.variantId);

  const numericIds = variantIds
    .map((id) => {
      const decoded = fromGlobalId(id);
      return decoded !== null && !isNaN(decoded) ? decoded : Number(id);
    })
    .filter((id): id is number => !isNaN(id));

  // ✅ Use saleor-wrapper with cache + circuit breaker
  let productData;
  try {
    const { channelSlug } = RequestContextStore.get();
    productData = await getEnrichedProducts(numericIds, channelSlug);
  } catch (err: any) {
    logger.error(
      `[CartLocal] Failed to get enriched products for [${numericIds.join(",")}]: ${err.message}`,
    );
    return items.map((item) => ({
      variantId: item.variantId,
      quantity: item.quantity,
      addedAt: item.addedAt || "",
      product: (item as any).price
        ? {
            id: "0",
            name: "Product",
            slug: "",
            price: (item as any).price,
            currency: null,
          }
        : null,
    })) as EnrichedCartItem[];
  }

  const productMap = new Map<number, any>();
  for (const row of productData) {
    productMap.set(Number((row as any).variant_id), row);
  }

  return items.map((item) => {
    const numericId = fromGlobalId(item.variantId) ?? Number(item.variantId);
    const product = productMap.get(numericId);
    return {
      variantId: item.variantId,
      quantity: item.quantity,
      addedAt: item.addedAt || "",
      product: product
        ? {
            id: String((product as any).product_id),
            globalId: toGlobalId('Product', Number((product as any).product_id)),
            name: (product as any).product_name,
            slug: (product as any).product_slug,
            variantName: (product as any).variant_name || null,
            image: (product as any).thumbnail_url
              ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${(product as any).thumbnail_url}`
              : undefined,
            price: parseFloat((product as any).min_price) || 0,
            currency: (product as any).currency ?? null,
            tax: {
              rate:
                (product as any).tax_rate != null
                  ? parseFloat((product as any).tax_rate)
                  : null,
              taxClass: (product as any).tax_class_name || null,
              chargeTaxes: !!(product as any).charge_taxes,
              displayGrossPrices: !!(product as any).display_gross_prices,
              pricesEnteredWithTax: !!(product as any).prices_entered_with_tax,
            },
          }
        : null,
    };
  }) as EnrichedCartItem[];
}

export async function getCartItemsEnriched(
  owner: CartOwner,
): Promise<EnrichedCartItem[]> {
  const cart = await getOrCreateCart(owner);
  const items: SchemaCartItem[] = Array.isArray(cart.items)
    ? (cart.items as SchemaCartItem[])
    : [];
  return enrichCartItems(items);
}

/**
 * Merge guest cart into user cart after login, then delete the guest cart row.
 * Uses transaction with FOR UPDATE to prevent race conditions.
 */
export async function mergeGuestCartToUser(
  userId: string,
  guestId: string,
): Promise<number> {
  return await db.transaction(async (tx) => {
    const guestCartResult = await tx.execute(sql`
      SELECT * FROM carts WHERE guest_id = ${guestId} LIMIT 1 FOR UPDATE
    `);
    const guestCart = guestCartResult.rows[0] as any;

    if (
      !guestCart ||
      !Array.isArray(guestCart.items) ||
      guestCart.items.length === 0
    ) {
      return 0;
    }

    const guestItems = guestCart.items as SchemaCartItem[];

    // Lock user cart too
    const userCartResult = await tx.execute(sql`
      SELECT * FROM carts WHERE user_id = ${userId} LIMIT 1 FOR UPDATE
    `);
    const userCart = userCartResult.rows[0] as any;
    const userItems: SchemaCartItem[] =
      userCart && Array.isArray(userCart.items) ? userCart.items : [];

    // Merge items
    for (const guestItem of guestItems) {
      const existingIdx = userItems.findIndex(
        (ui) => String(ui.variantId) === String(guestItem.variantId),
      );
      if (existingIdx >= 0) {
        userItems[existingIdx]!.quantity += guestItem.quantity;
      } else {
        userItems.push(guestItem);
      }
    }

    if (userCart) {
      await tx.execute(sql`
        UPDATE carts SET items = ${JSON.stringify(userItems)}, updated_at = NOW()
        WHERE user_id = ${userId}
      `);
    } else {
      await tx.execute(sql`
        INSERT INTO carts (user_id, items, updated_at)
        VALUES (${userId}::uuid, ${JSON.stringify(userItems)}, NOW())
      `);
    }

    await tx.execute(sql`DELETE FROM carts WHERE guest_id = ${guestId}`);

    logger.info(
      `[CartLocal] Merged ${guestItems.length} guest items into user ${userId}`,
    );
    return guestItems.length;
  });
}
