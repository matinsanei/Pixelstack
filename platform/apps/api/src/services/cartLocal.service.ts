// src/services/cartLocal.service.ts
import { db } from "../config/drizzle.js";
import { carts, type CartItem as SchemaCartItem } from "../db/schema.js";
import { eq, sql } from "drizzle-orm";
import { logger } from "../utils/logger.js";
import { saleorDb } from "../config/saleor-db.js";
import { fromGlobalId, toGlobalId } from "../utils/saleor-id.js";
import type { EnrichedCartItem, CartOwner } from "../types/cart.types.js";
import { getEnrichedProducts } from './saleor-wrapper.service.js';
import { computeLinePricing } from './tax.util.js';
import { RequestContextStore } from "../core/request-context.js";
import { ConflictError } from "../utils/ApiError.js";

const MEDIA_BASE_URL =
  process.env.NEXT_PUBLIC_MEDIA_URL || (process.env.DOMAIN_NAME ? `https://media.${process.env.DOMAIN_NAME}` : '');
const MEDIA_BUCKET = "saleor-media";

function ownerClause(owner: CartOwner) {
  return owner.type === "user"
    ? eq(carts.userId, owner.id)
    : eq(carts.guestId, owner.id);
}

export async function getOrCreateCart(owner: CartOwner, lock = false, txClient: any = db) {
  const query = txClient.select().from(carts).where(ownerClause(owner)).limit(1);
  const [cart] = lock
    ? ((await txClient
      .execute(
        sql`SELECT * FROM carts WHERE ${sql.identifier(owner.type === "user" ? "user_id" : "guest_id")} = ${owner.id} LIMIT 1 FOR UPDATE`,
      )
      .then((r: any) => r.rows)) as any[])
    : [await query.then((r: any) => r[0])];

  if (cart) {
    if (lock) {
      await txClient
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

  // Fleet: stamp the owning shop so background jobs route to its engine.
  const shopId = RequestContextStore.get().shopId || 'default';

  try {
    const [newCart] = await txClient.insert(carts).values({ ...values, shopId }).returning();
    if (!newCart) throw new Error("Failed to create cart");
    logger.info(`[CartLocal] Created cart for ${owner.type} ${owner.id}`);
    return newCart;
  } catch (err: any) {
    // Handle race condition: another request created the cart between our SELECT and INSERT
    if (err?.code === "23505") {
      logger.info(
        `[CartLocal] Cart already exists for ${owner.type} ${owner.id} (race condition), retrying read`,
      );
      const [existing] = await txClient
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

  // Price lookup OUTSIDE the lock — doesn't need cart row. Also enforces
  // Saleor's publication + purchase-availability controls server-side (never
  // trust the client to gate the add-to-cart button):
  //   - unpublished (is_published = false)            → rejected
  //   - scheduled for later (published_at in future)  → rejected
  //   - not yet available for purchase                 → rejected (409)
  // The price stored is the SELLING price (discounted_price_amount falling
  // back to price_amount) and the variant's per-checkout quantity limit is
  // read so the cart cannot exceed it server-side.
  let price = 0;
  let basePrice = 0; // undiscounted price for compare-at display
  let quantityLimit: number | null = null;
  try {
    const numId = Number(fromGlobalId(strVariantId) ?? strVariantId);
    const { channelSlug } = RequestContextStore.get();
    const r = await saleorDb.execute(
      sql`
        SELECT COALESCE(pvc.discounted_price_amount, pvc.price_amount) AS min_price,
               pvc.price_amount AS base_price,
               COALESCE(pv.quantity_limit_per_customer,
                        site.limit_quantity_per_checkout) AS quantity_limit_per_customer,
               pc.is_published,
               pc.published_at,
               pc.available_for_purchase_at
        FROM product_productvariantchannellisting pvc
        JOIN channel_channel ch ON ch.slug = ${channelSlug}
        JOIN product_productvariant pv ON pv.id = pvc.variant_id
        JOIN product_productchannellisting pc
          ON pc.product_id = pv.product_id AND pc.channel_id = ch.id
        CROSS JOIN site_sitesettings site
        WHERE pvc.variant_id = ${numId} AND pvc.channel_id = ch.id
        LIMIT 1
      `,
    );
    const row = r.rows[0] as
      | {
        min_price?: string | number;
        base_price?: string | number;
        quantity_limit_per_customer?: string | number | null;
        is_published?: boolean;
        published_at?: Date | null;
        available_for_purchase_at?: Date | null;
      }
      | undefined;
    if (!row) {
      throw new ConflictError("Product is not available in this channel");
    }
    if (!row.is_published) {
      throw new ConflictError("Product is not available");
    }
    if (row.published_at && new Date(row.published_at) > new Date()) {
      throw new ConflictError("Product is not available yet");
    }
    if (
      row.available_for_purchase_at &&
      new Date(row.available_for_purchase_at) > new Date()
    ) {
      throw new ConflictError("Product is not available for purchase yet");
    }
    price = parseFloat(String(row.min_price)) || 0;
    basePrice = parseFloat(String(row.base_price)) || 0;
    if (row.quantity_limit_per_customer != null) {
      const parsedLimit = parseInt(String(row.quantity_limit_per_customer), 10);
      quantityLimit = parsedLimit > 0 ? parsedLimit : null;
    }
    if (price <= 0) {
      logger.warn(
        `[CartLocal] Price lookup returned 0 for variant ${variantId}`,
      );
    }
  } catch (err: any) {
    if (err instanceof ConflictError) throw err;
    logger.error(
      `[CartLocal] Price lookup failed for variant ${variantId}: ${err.message}`,
    );
  }

  // Lock cart only for the read-modify-write inside a transaction
  return await db.transaction(async (tx) => {
    const cart = await getOrCreateCart(owner, true, tx);
    const items: SchemaCartItem[] = Array.isArray(cart.items)
      ? (cart.items as SchemaCartItem[])
      : [];

    // Defence-in-depth: enforce integer quantities at the service layer.
    // Saleor's GraphQL rejects fractional quantities; a non-integer reaching
    // the checkout controller would cause a partial mutation failure that can
    // leave the cart metadata with a broken saleorCheckoutId ("cart lock").
    const safeQty = Math.round(Number(quantity));
    if (safeQty <= 0 || !Number.isFinite(safeQty)) {
      throw new ConflictError('quantity must be a positive whole number');
    }

    const idx = items.findIndex(
      (item) => String(item.variantId) === strVariantId,
    );

    // Enforce Saleor's per-checkout quantity limit (per variant) — never allow
    // the persisted cart to exceed it, even across repeated add-to-cart calls.
    const existingQty = idx >= 0 ? items[idx]!.quantity : 0;
    if (quantityLimit != null && existingQty + safeQty > quantityLimit) {
      throw new ConflictError(
        `Maximum quantity per checkout for this product is ${quantityLimit}`,
      );
    }

    // Use existing price if we couldn't fetch new one
    const finalPrice = price || items[idx]?.price || 0;
    // Only store basePrice when it genuinely differs from the selling price
    // (i.e. a Saleor sale/promotion is active). Zero means "no discount".
    const finalBasePrice = (basePrice > finalPrice) ? basePrice : 0;

    if (idx >= 0) {
      items[idx]!.quantity += safeQty;
      if (finalPrice) items[idx]!.price = finalPrice;
      if (finalBasePrice) (items[idx] as any).originalPrice = finalBasePrice;
    } else {
      items.push({
        variantId: strVariantId,
        quantity: safeQty,
        price: finalPrice,
        ...(finalBasePrice ? { originalPrice: finalBasePrice } : {}),
        addedAt: new Date().toISOString(),
      });
    }

    await tx
      .update(carts)
      .set({ items, updatedAt: new Date(), lastActivity: new Date() })
      .where(eq(carts.id, cart.id));

    logger.info(
      `[CartLocal] Added ${variantId} x${safeQty} for ${owner.type} ${owner.id}`,
    );
    return items;
  });
}

export async function updateItemQuantity(
  owner: CartOwner,
  variantId: string,
  quantity: number,
): Promise<SchemaCartItem[]> {
  return await db.transaction(async (tx) => {
    const cart = await getOrCreateCart(owner, true, tx);
    const items: SchemaCartItem[] = Array.isArray(cart.items)
      ? (cart.items as SchemaCartItem[])
      : [];

    const strVariantId = String(variantId);
    const idx = items.findIndex(
      (item) => String(item.variantId) === strVariantId,
    );
    if (idx >= 0 && quantity > 0) {
      // Defence-in-depth integer check (controller also validates, but guard
      // here so internal callers are also protected).
      const safeQty = Math.round(Number(quantity));
      if (safeQty <= 0 || !Number.isFinite(safeQty)) {
        throw new ConflictError('quantity must be a positive whole number');
      }
      // Enforce Saleor's per-checkout quantity limit (per variant). Removals
      // (quantity <= 0) never hit the limit.
      const limit = await getVariantQuantityLimit(strVariantId);
      if (limit != null && safeQty > limit) {
        throw new ConflictError(
          `Maximum quantity per checkout for this product is ${limit}`,
        );
      }
      items[idx]!.quantity = safeQty;
    } else if (idx >= 0) {
      items.splice(idx, 1);
    }

    await tx
      .update(carts)
      .set({ items, updatedAt: new Date(), lastActivity: new Date() })
      .where(eq(carts.id, cart.id));

    logger.info(
      `[CartLocal] Updated ${variantId} → qty ${quantity} for ${owner.type} ${owner.id}`,
    );
    return items;
  });
}

/**
 * Resolve Saleor's per-checkout quantity limit for a variant. Mirrors Saleor's
 * own resolution (warehouse/availability.py): the variant's
 * `quantity_limit_per_customer` first, falling back to the site-wide
 * `site_sitesettings.limit_quantity_per_checkout` setting.
 */
async function getVariantQuantityLimit(variantId: string): Promise<number | null> {
  try {
    const numId = Number(fromGlobalId(variantId) ?? variantId);
    const r = await saleorDb.execute(sql`
      SELECT COALESCE(
               pv.quantity_limit_per_customer,
               site.limit_quantity_per_checkout
             ) AS limit_quantity
      FROM product_productvariant pv
      CROSS JOIN site_sitesettings site
      WHERE pv.id = ${numId}
      LIMIT 1
    `);
    const row = r.rows[0] as { limit_quantity?: string | number | null } | undefined;
    if (!row || row.limit_quantity == null) return null;
    const limit = parseInt(String(row.limit_quantity), 10);
    return limit > 0 ? limit : null;
  } catch (err: any) {
    logger.error(
      `[CartLocal] Quantity limit lookup failed for variant ${variantId}: ${err.message}`,
    );
    return null;
  }
}

export async function removeItem(
  owner: CartOwner,
  variantId: string,
): Promise<SchemaCartItem[]> {
  return await db.transaction(async (tx) => {
    const cart = await getOrCreateCart(owner, true, tx);
    const items: SchemaCartItem[] = Array.isArray(cart.items)
      ? (cart.items as SchemaCartItem[])
      : [];
    const strVariantId = String(variantId);
    const filtered = items.filter(
      (item) => String(item.variantId) !== strVariantId,
    );

    await tx
      .update(carts)
      .set({ items: filtered, updatedAt: new Date(), lastActivity: new Date() })
      .where(eq(carts.id, cart.id));

    logger.info(`[CartLocal] Removed ${variantId} for ${owner.type} ${owner.id}`);
    return filtered;
  });
}

export async function clearCart(owner: CartOwner): Promise<void> {
  await db.transaction(async (tx) => {
    const cart = await getOrCreateCart(owner, true, tx);
    await tx
      .update(carts)
      .set({ items: [], updatedAt: new Date() })
      .where(eq(carts.id, cart.id));

    logger.info(`[CartLocal] Cleared cart for ${owner.type} ${owner.id}`);
  });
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
  await db.transaction(async (tx) => {
    const cart = await getOrCreateCart(owner, true, tx);
    const items = Array.isArray(cart.items) ? (cart.items as SchemaCartItem[]) : [];
    const set = new Set(variantIds.map((v) => String(v)));
    const filtered = items.filter((it) => !set.has(String(it.variantId)));

    if (filtered.length !== items.length) {
      await tx
        .update(carts)
        .set({ items: filtered, updatedAt: new Date() })
        .where(eq(carts.id, cart.id));
      logger.info(
        `[CartLocal] Removed ${items.length - filtered.length} paid line(s) from cart ${owner.type}:${owner.id}`,
      );
    }
  });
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
        ? (() => {
          const netPrice = parseFloat((product as any).min_price) || 0;
          // price_amount is the undiscounted channel price; min_price is the
          // discounted selling price. If they differ, a Saleor sale is active.
          const basePrice = parseFloat(String((product as any).price_amount)) || netPrice;
          const tax = {
            rate:
              (product as any).tax_rate != null
                ? parseFloat((product as any).tax_rate)
                : null,
            taxClass: (product as any).tax_class_name || null,
            chargeTaxes: !!(product as any).charge_taxes,
            displayGrossPrices: !!(product as any).display_gross_prices,
            pricesEnteredWithTax: !!(product as any).prices_entered_with_tax,
          };
          // Net/gross for the line — same Saleor tax math used by the product
          // page, so the cart shows the gross (tax-included) price when the
          // storefront toggle is ON instead of the raw entered (net) price.
          const selling = computeLinePricing(netPrice, tax);
          const compareAt = basePrice > netPrice
            ? computeLinePricing(basePrice, tax)
            : null;
          return {
            id: String((product as any).product_id),
            globalId: toGlobalId('Product', Number((product as any).product_id)),
            name: (product as any).product_name,
            slug: (product as any).product_slug,
            variantName: (product as any).variant_name || null,
            image: (product as any).thumbnail_url
              ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${(product as any).thumbnail_url}`
              : undefined,
            price: netPrice,
            // Net/gross pair (Saleor-tax-derived) for tax-mode-aware display
            netPrice: selling.net,
            grossPrice: selling.gross,
            taxAmount: selling.taxAmount,
            currency: (product as any).currency ?? null,
            // Compare-at: the undiscounted base price when it exceeds the
            // selling price (rendered strikethrough in the cart). Both tax
            // modes are exposed so the UI shows the one matching the toggle.
            originalPrice: basePrice > netPrice ? basePrice : 0,
            originalPriceGross: compareAt ? compareAt.gross : 0,
            // Saleor "Limit quantity per checkout" for this variant — the
            // cart UI caps the "+" stepper at this value (null = unlimited).
            maxQuantityPerCheckout:
              (product as any).quantity_limit_per_customer != null
                ? parseInt(String((product as any).quantity_limit_per_customer), 10)
                : null,
            tax,
          };
        })()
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

    // Merge metadata: user metadata wins, guest fills the gaps (email,
    // shippingAddress, deliveryMethod, saleorCheckoutId entered pre-login).
    const mergedMetadata = {
      ...((guestCart.metadata as Record<string, unknown>) || {}),
      ...((userCart?.metadata as Record<string, unknown>) || {}),
    };
    const mergedMetaJson = JSON.stringify(mergedMetadata);

    if (userCart) {
      await tx.execute(sql`
        UPDATE carts SET items = ${JSON.stringify(userItems)}, metadata = ${mergedMetaJson}::jsonb, updated_at = NOW()
        WHERE user_id = ${userId}
      `);
    } else {
      await tx.execute(sql`
        INSERT INTO carts (user_id, items, metadata, updated_at, shop_id)
        VALUES (${userId}::uuid, ${JSON.stringify(userItems)}, ${mergedMetaJson}::jsonb, NOW(), ${RequestContextStore.get().shopId || 'default'})
      `);
    }

    await tx.execute(sql`DELETE FROM carts WHERE guest_id = ${guestId}`);

    logger.info(
      `[CartLocal] Merged ${guestItems.length} guest items into user ${userId}`,
    );
    return guestItems.length;
  });
}
