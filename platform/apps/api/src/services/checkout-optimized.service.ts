/**
 * Optimized Checkout Service
 * Purpose: Keep external calls outside transaction locks
 */

import { db } from '../config/drizzle.js';
import { carts } from '../db/schema.js';
import { eq, sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { getVariantPrice } from './saleor-wrapper.service.js';
import type { CartOwner } from '../types/cart.types.js';

interface CheckoutItem {
  variantId: string;
  quantity: number;
  price?: number;
}

interface CheckoutResult {
  success: boolean;
  orderId?: string;
  error?: string;
  items: CheckoutItem[];
  total: number;
}

/**
 * Pre-fetch all prices BEFORE acquiring transaction lock
 * This prevents holding DB locks while waiting for external API
 */
async function preFetchPrices(items: CheckoutItem[]): Promise<Map<string, number>> {
  const priceMap = new Map<string, number>();
  
  const pricePromises = items.map(async (item) => {
    try {
      const variantId = parseInt(item.variantId);
      if (isNaN(variantId)) return;
      
      const price = await getVariantPrice(variantId);
      priceMap.set(item.variantId, price);
    } catch (error) {
      logger.error(`Failed to fetch price for variant ${item.variantId}:`, error);
      // Don't fail entire checkout for one price lookup
      priceMap.set(item.variantId, 0);
    }
  });

  await Promise.all(pricePromises);
  
  return priceMap;
}

/**
 * Optimized checkout flow:
 * 1. Pre-fetch all external data (prices, inventory)
 * 2. Begin transaction
 * 3. Lock cart row
 * 4. Validate and complete
 * 5. Commit (fast)
 */
export async function processCheckout(
  owner: CartOwner
): Promise<CheckoutResult> {
  const startTime = Date.now();

  try {
    // ✅ STEP 1: Get cart items WITHOUT lock
    const ownerClause = owner.type === 'user' 
      ? eq(carts.userId, owner.id)
      : eq(carts.guestId, owner.id);
    
    const [cart] = await db.select().from(carts).where(ownerClause).limit(1);
    
    if (!cart) {
      return {
        success: false,
        error: 'Cart not found',
        items: [],
        total: 0,
      };
    }

    const items = (cart.items || []) as CheckoutItem[];
    
    if (items.length === 0) {
      return {
        success: false,
        error: 'Cart is empty',
        items: [],
        total: 0,
      };
    }

    // ✅ STEP 2: Pre-fetch ALL prices (outside transaction)
    logger.info(`[Checkout] Pre-fetching prices for ${items.length} items...`);
    const priceMap = await preFetchPrices(items);
    const preFetchTime = Date.now() - startTime;
    logger.info(`[Checkout] Pre-fetch completed in ${preFetchTime}ms`);

    // Calculate total
    let total = 0;
    const itemsWithPrices = items.map(item => {
      const price = priceMap.get(item.variantId) || 0;
      total += price * item.quantity;
      return { ...item, price };
    });

    // ✅ STEP 3: Begin transaction with lock (now it's fast)
    const txStartTime = Date.now();
    
    const result = await db.transaction(async (tx) => {
      // Lock cart row
      const lockedCartResult = await tx.execute(sql`
        SELECT * FROM carts 
        WHERE ${owner.type === 'user' ? 'user_id' : 'guest_id'} = ${owner.id}
        FOR UPDATE
      `);
      
      const lockedCart = lockedCartResult.rows[0];

      if (!lockedCart) {
        throw new Error('Cart disappeared during checkout');
      }

      // TODO: Validate inventory (should also be pre-fetched)
      // TODO: Create order record
      // TODO: Clear cart

      // For now, just update cart status
      await tx.update(carts)
        .set({ 
          items: [],
          lastActivity: new Date(),
        })
        .where(eq(carts.id, cart.id));

      return {
        orderId: `ORDER-${Date.now()}`,
        items: itemsWithPrices,
        total,
      };
    });

    const txTime = Date.now() - txStartTime;
    const totalTime = Date.now() - startTime;
    
    logger.info(`[Checkout] Transaction completed in ${txTime}ms (total: ${totalTime}ms)`);

    return {
      success: true,
      orderId: result.orderId,
      items: result.items,
      total: result.total,
    };

  } catch (error: any) {
    logger.error('[Checkout] Failed:', error);
    return {
      success: false,
      error: error.message || 'Checkout failed',
      items: [],
      total: 0,
    };
  }
}

/**
 * Validate checkout eligibility (without locking)
 */
export async function validateCheckout(owner: CartOwner): Promise<{
  valid: boolean;
  errors: string[];
}> {
  const errors: string[] = [];

  try {
    const ownerClause = owner.type === 'user'
      ? eq(carts.userId, owner.id)
      : eq(carts.guestId, owner.id);

    const [cart] = await db.select().from(carts).where(ownerClause).limit(1);

    if (!cart) {
      errors.push('Cart not found');
      return { valid: false, errors };
    }

    const items = (cart.items || []) as CheckoutItem[];

    if (items.length === 0) {
      errors.push('Cart is empty');
    }

    // TODO: Add more validation
    // - Check inventory
    // - Check price changes
    // - Check user payment methods

    return {
      valid: errors.length === 0,
      errors,
    };
  } catch (error: any) {
    logger.error('[Checkout] Validation failed:', error);
    return {
      valid: false,
      errors: ['Validation failed: ' + error.message],
    };
  }
}

/**
 * Get checkout metrics
 */
export function getCheckoutMetrics() {
  // TODO: Implement real metrics tracking
  return {
    avgCheckoutTime: 0,
    avgTransactionTime: 0,
    successRate: 0,
  };
}
