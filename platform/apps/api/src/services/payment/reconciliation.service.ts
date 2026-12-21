import { db } from '../../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import { redisClient } from '../cache.service.js';
import { RequestContextStore } from '../../core/request-context.js';
import { runAcrossShopsParallel } from '../../core/tenant-scope.js';
import { DOMAIN } from '../../api/payment/payment.constants.js';
import { logFinancialEvent, safeAutoRefund } from './financial-audit.service.js';

const MAX_RETRY_ATTEMPTS = 5;
const RECONCILIATION_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const ALERT_THRESHOLD_MINUTES = 15;
const RECONCILIATION_LOCK_KEY = 'reconciliation:running';
const RECONCILIATION_LOCK_TTL = 300;
// Bounded parallelism for stuck-order reconciliation — paid customers must
// never wait behind a serial loop while others drain one-by-one.
const RECONCILE_CONCURRENCY = Math.max(1, Math.min(8, Number(process.env.RECONCILIATION_CONCURRENCY || 4)));
// Cap the ZarinPal unVerified sweep per cycle so it can never starve
// stuck-order reconciliation (customers who already paid come first).
const MAX_SWEEP_AUTHORITIES_PER_GATEWAY = 25;
// Exponential backoff between retries of the same order, so a repeatedly
// failing order does not re-enter the front of the queue every cycle.
const RETRY_BACKOFF_BASE_MS = 30 * 1000;
const RETRY_BACKOFF_MAX_MS = 10 * 60 * 1000;
// Bounded scan: the stuck set is filtered by backoff downstream, but the
// query itself must never return an unbounded 24h window into memory
// (multi-shop loop × no LIMIT = the backend-exploding query). Oldest-first
// keeps longest-waiting customers at the front.
const RECONCILE_SCAN_LIMIT = 100;

interface StuckOrder {
  orderId: string;
  orderNumber: string;
  totalAmount: string;
  currency: string | null;
  createdAt: Date | null;
  retryCount: number;
  lastRetryAt: Date | null;
}

// An order is only eligible for another attempt once its backoff window has
// elapsed: base * 2^retryCount, capped at RETRY_BACKOFF_MAX_MS.
export function isDueForRetry(order: StuckOrder): boolean {
  if (order.retryCount <= 0 || !order.lastRetryAt) return true;
  const backoffMs = Math.min(RETRY_BACKOFF_BASE_MS * Math.pow(2, order.retryCount), RETRY_BACKOFF_MAX_MS);
  return Date.now() - new Date(order.lastRetryAt).getTime() >= backoffMs;
}

// Minimal worker pool — bounded concurrency without external dependencies.
async function runWithConcurrency<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let index = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (index < items.length) {
      const item = items[index] as T;
      index++;
      await fn(item);
    }
  });
  await Promise.all(workers);
}

export async function findStuckOrders(): Promise<StuckOrder[]> {
  try {
    const result = await db.execute(sql`
      SELECT
        o.id as order_id,
        o.order_number,
        o.total_amount,
        o.currency,
        o.created_at,
        COALESCE((o.metadata->>'retry_count')::int, 0) as retry_count,
        (o.metadata->>'last_retry_at')::timestamptz as last_retry_at
      FROM orders o
      WHERE o.payment_status = 'paid'
        AND (o.saleor_order_id IS NULL OR o.saleor_order_id = '' OR o.saleor_order_id = 'pending')
        AND o.created_at > NOW() - INTERVAL '24 hours'
      ORDER BY o.created_at ASC
      LIMIT ${RECONCILE_SCAN_LIMIT}
    `);

    return result.rows.map((row: any) => ({
      orderId: String(row.order_id),
      orderNumber: row.order_number,
      totalAmount: row.total_amount,
      currency: row.currency ?? null,
      createdAt: row.created_at,
      retryCount: row.retry_count,
      lastRetryAt: row.last_retry_at ?? null,
    }));
  } catch (error: any) {
    if (error.code === '42P01' || error.code === '42703') {
      logger.warn(`[Reconciliation] Table or column missing — cron will skip until schema is applied. Detail: ${error.message}`);
      return [];
    }
    throw error;
  }
}

export async function reconcileOrder(order: StuckOrder): Promise<boolean> {
  try {
    const claimed = await db.transaction(async (tx) => {
      const claimResult = await tx.execute(sql`
        UPDATE orders SET saleor_order_id = 'reconciling'
        WHERE id = ${order.orderId}::uuid AND (saleor_order_id IS NULL OR saleor_order_id = '' OR saleor_order_id = 'pending')
        RETURNING id, user_id, total_amount, notes, shipping_cost
      `);
      if (claimResult.rows.length === 0) {
        const checkResult = await tx.execute(sql`SELECT saleor_order_id FROM orders WHERE id = ${order.orderId}::uuid`);
        const current = checkResult.rows[0] as any;
        if (current?.saleor_order_id && current.saleor_order_id !== 'reconciling') return null;
        return null;
      }
      return claimResult.rows[0] as any;
    });

    if (!claimed) return true;

    const orderData = claimed;
    const userId = orderData.user_id ? String(orderData.user_id) : undefined;

    const itemsResult = await db.execute(sql`SELECT variant_id, quantity FROM order_items WHERE order_id = ${order.orderId}::uuid`);
    const lines = (itemsResult.rows as any[]).filter(r => r.variant_id).map(r => ({ variantId: r.variant_id, quantity: r.quantity }));

    if (lines.length === 0) {
      logger.error(`[Reconciliation] Order ${order.orderNumber} has no items — moving to dead letter`);
      await moveToDeadLetter(order, 'No order items found');
      // Release back to 'pending' so the retry/backoff + auto-refund path
      // (incrementRetryCount) can decide the final disposition instead of
      // stranding the order or looping silently.
      await db.execute(sql`UPDATE orders SET saleor_order_id = 'pending' WHERE id = ${order.orderId}::uuid AND saleor_order_id = 'reconciling'`);
      await incrementRetryCount(order);
      return false;
    }

    const cartService = await import('../cart.service.js');
    const { ensureSaleorCustomer, attachCustomerToCheckout } = await import('../saleor-user.service.js');
    const { saleorGraphQLForShop } = await import('./saleor-client.js');
    const paymentExecuteGraphQL = async (query: string, variables: any): Promise<any> => {
      return saleorGraphQLForShop(query, variables);
    };

    const orderDataParsed = (() => {
      try { return JSON.parse(orderData.notes || '{}'); } catch { return {}; }
    })();

    // Prefer the persisted channel on order metadata/notes before falling back to request context.
    const { channelSlug: ctxChannel } = RequestContextStore.get();
    const reconcileChannel = orderDataParsed.channel || orderDataParsed.channelSlug || ctxChannel;

    // Reuse the existing checkout stored on the order when it still exists in Saleor,
    // instead of blindly recreating a brand-new checkout (which breaks expired/limited vouchers
    // and price locks). Fall back to recreation only if the checkout is gone.
    let existingCheckoutId: string | null = null;
    if (orderData.saleor_checkout_id && String(orderData.saleor_checkout_id).trim()) {
      const candidate = String(orderData.saleor_checkout_id).trim();
      try {
        const probe: any = await paymentExecuteGraphQL(
          `query ProbeCheckout($id: ID!) { checkout(id: $id) { id } }`,
          { id: candidate },
        );
        if (probe?.data?.checkout?.id) {
          existingCheckoutId = probe.data.checkout.id;
          logger.info(`[Reconciliation] Reusing existing checkout ${existingCheckoutId} for order ${order.orderNumber}`);
        }
      } catch (probeErr: any) {
        logger.warn(`[Reconciliation] Existing checkout probe failed for ${order.orderNumber}: ${probeErr.message}`);
      }
    }

    const saleorResult = existingCheckoutId
      ? { checkoutId: existingCheckoutId }
      : await cartService.createCheckoutWithLines(lines, reconcileChannel, userId);

    // ── Email (required by Saleor for checkoutComplete, esp. guest) ─────────
    let saleorEmail = orderDataParsed.email || `guest@${DOMAIN}`;
    if (userId) {
      const saleorUser2 = await ensureSaleorCustomer(userId);
      if (saleorUser2) {
        saleorEmail = saleorUser2.email;
        try {
          await attachCustomerToCheckout(saleorResult.checkoutId, saleorEmail);
        } catch (attachErr: any) {
          logger.warn(`[Reconciliation] attachCustomerToCheckout failed: ${attachErr.message}`);
        }
      }
    }
    try {
      await cartService.updateCartEmail(saleorResult.checkoutId, saleorEmail);
    } catch (emailErr: any) {
      logger.warn(`[Reconciliation] updateCartEmail failed for ${order.orderNumber}: ${emailErr.message}`);
    }

    // ── Shipping address ────────────────────────────────────────────────────
    const shippingAddress = orderDataParsed.shippingAddress || {
      firstName: orderDataParsed.firstName || 'Customer',
      lastName: orderDataParsed.lastName || '',
      streetAddress1: orderDataParsed.streetAddress1 || '',
      city: orderDataParsed.city || 'Tehran',
      postalCode: orderDataParsed.postalCode || '',
      phone: orderDataParsed.phone || '',
    };
    if (shippingAddress.firstName) {
      try {
        await cartService.updateCartAddresses(saleorResult.checkoutId, {
          firstName: shippingAddress.firstName || 'Customer',
          lastName: shippingAddress.lastName || '',
          streetAddress1: shippingAddress.streetAddress1 || 'N/A',
          streetAddress2: shippingAddress.streetAddress2 || '',
          city: shippingAddress.city || 'Tehran',
          postalCode: (shippingAddress.postalCode || '').replace(/\D/g, '').padEnd(10, '0').slice(0, 10),
          country: shippingAddress.country || 'IR',
          countryArea: shippingAddress.countryArea || '',
          phone: shippingAddress.phone || '',
        });
      } catch (addrErr: any) {
        logger.warn(`[Reconciliation] Failed to set addresses for ${order.orderNumber}: ${addrErr.message}`);
      }
    }

    // ── Voucher re-apply ───────────────────────────────────────────────────
    const voucherToReapply = orderDataParsed.voucherCode || orderDataParsed.voucher_code || null;
    if (voucherToReapply) {
      try {
        // Pre-condition: Saleor only applies SHIPPING vouchers when the (recreated)
        // checkout has a delivery method. Ensure one is set (idempotent, symbolic).
        const { ensureDeliveryMethodOnCheckout } = await import('../cart-service/ensure-delivery-method.service.js');
        await ensureDeliveryMethodOnCheckout(saleorResult.checkoutId).catch(() => { });
        const { CHECKOUT_ADD_PROMO_CODE_MUTATION } = await import('../cart-service/queries.js');
        const vRes: any = await paymentExecuteGraphQL(
          CHECKOUT_ADD_PROMO_CODE_MUTATION,
          { checkoutId: saleorResult.checkoutId, promoCode: voucherToReapply },
        );
        const vErrors = vRes?.data?.checkoutAddPromoCode?.errors;
        if (vErrors?.length) {
          logger.warn(`[Reconciliation] voucher re-apply errors for '${voucherToReapply}': ${JSON.stringify(vErrors)}`);
        }
      } catch (vErr: any) {
        logger.warn(`[Reconciliation] voucher re-apply non-critical: ${vErr.message}`);
      }
    }

    // DON'T store checkoutId here — wait for checkoutComplete to get the real Order ID

    const { TRANSACTION_CREATE_MUTATION, CHECKOUT_COMPLETE_MUTATION } = await import('../cart-service/queries.js');

    const checkoutQuery = await paymentExecuteGraphQL(`
      query GetCheckoutTotal($id: ID!) {
        checkout(id: $id) {
          totalPrice { gross { amount currency } }
          availableShippingMethods { id name }
        }
      }
    `, { id: saleorResult.checkoutId });

    // ── Delivery method ────────────────────────────────────────────────────
    const availableShippingMethods: Array<{ id: string; name: string }> =
      checkoutQuery.data?.checkout?.availableShippingMethods || [];
    if (availableShippingMethods.length > 0) {
      try {
        const deliverySlug = (orderDataParsed.deliveryMethodSlug || 'LOCAL_COURIER').toUpperCase();
        const SLUG_KEYWORDS: Record<string, string[]> = {
          LOCAL_COURIER: ['local', 'courier', 'express', 'پیک', 'وب'],
          NATIONAL_FREIGHT: ['national', 'freight', 'standard', 'postal', 'پست', 'باربری'],
          IN_PERSON: ['in-person', 'pickup', 'store', 'walk', 'حضوری'],
        };
        const keywords = SLUG_KEYWORDS[deliverySlug] ?? [];
        const selectedMethod =
          availableShippingMethods.find(m =>
            keywords.some(kw => (m.name || '').toLowerCase().includes(kw))
          ) ?? availableShippingMethods[0]!;

        const { CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION } = await import('../cart-service/queries.js');
        const dmRes: any = await paymentExecuteGraphQL(
          CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION,
          { checkoutId: saleorResult.checkoutId, deliveryMethodId: selectedMethod.id },
        );
        const dmErrors = dmRes.data?.checkoutDeliveryMethodUpdate?.errors;
        if (dmErrors?.length) {
          logger.warn(`[Reconciliation] delivery method update errors: ${JSON.stringify(dmErrors)}`);
        }
      } catch (dmErr: any) {
        logger.warn(`[Reconciliation] delivery method update non-critical: ${dmErr.message}`);
      }
    } else {
      logger.info(`[Reconciliation] No available shipping methods for ${order.orderNumber} — proceeding without delivery method`);
    }

    // ── Authoritative charged amount — from the gateway, not from Saleor checkout ──
    // CRITICAL: the amount registered with ZarinPal at createTransaction time is
    // stored verbatim in payment_transactions.amount. We MUST use this value for
    // transactionCreate so Saleor records the exact amount that moved at the bank.
    // Re-computing it from the freshly-built Saleor checkout would break if prices
    // changed between order creation and reconciliation (e.g. admin updated pricing).
    const gatewayTxRow = await db.execute(sql`
      SELECT t.amount, t.currency, g.name as gateway_name
      FROM payment_transactions t
      JOIN payment_gateways g ON t.gateway_id = g.id
      WHERE t.order_id = ${order.orderId}::uuid
        AND t.status = 'success'
      ORDER BY t.paid_at DESC NULLS LAST, t.created_at DESC
      LIMIT 1
    `);

    const shippingForSaleor = Number(orderData.shipping_cost || 0);

    let saleorTotal: number;
    let saleorCurrency: string;
    let reconcileGatewayName: string;

    if (gatewayTxRow.rows.length > 0) {
      const gtx = gatewayTxRow.rows[0] as any;
      // The Saleor transaction records what was CHARGED. Node adds shipping on
      // top of Saleor's subtotal, so we subtract it so Saleor's numbers balance.
      saleorTotal = Math.round(Number(gtx.amount) - shippingForSaleor);
      saleorCurrency = String(gtx.currency || order.currency || 'IRR');
      reconcileGatewayName = String(gtx.gateway_name || 'Payment');

      // Warn if the new Saleor checkout total differs from what was charged —
      // expected when prices changed. We log it but proceed with the gateway
      // amount (the only authoritative figure).
      const checkoutNewTotal = Number(checkoutQuery.data?.checkout?.totalPrice?.gross?.amount || 0);
      if (checkoutNewTotal > 0 && Math.abs((checkoutNewTotal - shippingForSaleor) - saleorTotal) > 1) {
        logger.warn(
          `[Reconciliation] Price drift detected for ${order.orderNumber}: ` +
          `gateway charged ${saleorTotal} but new Saleor checkout shows ${Math.round(checkoutNewTotal - shippingForSaleor)}. ` +
          `Using gateway amount (authoritative).`
        );
      }
    } else {
      // Fallback: no success tx found — use order.total_amount. This path should
      // never be hit in normal flow (reconcile only runs after payment is 'paid').
      const rawTotal = Number(order.totalAmount);
      saleorTotal = Math.round(rawTotal - shippingForSaleor);
      saleorCurrency = checkoutQuery.data?.checkout?.totalPrice?.gross?.currency || order.currency || 'IRR';
      reconcileGatewayName = 'Payment';
      logger.warn(`[Reconciliation] No success tx found for ${order.orderNumber} — falling back to order.total_amount=${rawTotal}`);
    }

    logger.info(`[Reconciliation] transactionCreate amount=${saleorTotal} ${saleorCurrency} for ${order.orderNumber} (shipping deducted: ${shippingForSaleor})`);

    const txResult: any = await paymentExecuteGraphQL(TRANSACTION_CREATE_MUTATION, {
      id: saleorResult.checkoutId,
      transaction: {
        name: reconcileGatewayName,
        message: `Payment completed via ${reconcileGatewayName} (reconciliation).`,
        pspReference: `recon-${order.orderId}`,
        amountCharged: { currency: saleorCurrency, amount: saleorTotal },
      },
    });

    const tx = txResult.data?.transactionCreate?.transaction;
    if (!tx?.id) {
      logger.error(`[Reconciliation] transactionCreate failed for ${order.orderNumber}`);
      await incrementRetryCount(order);
      return false;
    }

    const completeResult = await paymentExecuteGraphQL(CHECKOUT_COMPLETE_MUTATION, {
      checkoutId: saleorResult.checkoutId,
    });

    const saleorOrder = completeResult.data?.checkoutComplete?.order;
    if (!saleorOrder) {
      const errs = completeResult.data?.checkoutComplete?.errors;
      logger.error(`[Reconciliation] checkoutComplete failed for ${order.orderNumber}: ${JSON.stringify(errs)}`);
      await incrementRetryCount(order);
      return false;
    }

    // Store the REAL Saleor Order ID (not checkout ID)
    await db.execute(sql`
      UPDATE orders SET saleor_order_id = ${saleorOrder.id}
      WHERE id = ${order.orderId}::uuid
    `);

    // ── Clear purchased items from the customer's cart ─────────────────────
    // The async finalizer builds the Saleor order in the background, so this
    // cart cleanup (previously done in the synchronous callback after
    // checkoutComplete) must happen here — otherwise paid items linger in the
    // user's cart after a successful purchase.
    if (userId) {
      try {
        const paidVariantIds = lines.map((l) => String(l.variantId)).filter(Boolean);
        if (paidVariantIds.length > 0) {
          const cartLocalService = await import('../cartLocal.service.js');
          await cartLocalService.removeCartVariantIds(
            { type: 'user', id: userId },
            paidVariantIds,
          );
        }
      } catch (cartErr: any) {
        logger.warn(`[Reconciliation] Failed to clear paid items from cart for ${order.orderNumber}: ${cartErr.message}`);
      }
    }

    // ── Re-inject custom metadata onto the Saleor order ────────────────────
    // Preserve the same private metadata backing the old synchronous path so the
    // Saleor order carries payment/localized context for downstream consumers.
    let customMeta: Record<string, unknown> = {};
    if (orderDataParsed.customMetadata) {
      try {
        customMeta =
          typeof orderDataParsed.customMetadata === 'string'
            ? JSON.parse(orderDataParsed.customMetadata)
            : orderDataParsed.customMetadata;
      } catch { customMeta = {}; }
    }
    if (Object.keys(customMeta).length > 0) {
      try {
        const serializedMeta = JSON.stringify(customMeta);
        await paymentExecuteGraphQL(`
          mutation OrderUpdatePrivateMetadata($id: ID!, $metaValue: String!) {
            updatePrivateMetadata(id: $id, input: [
              { key: "pixelstack_context", value: $metaValue }
            ]) {
            errors { field message }
            }
          }
        `, { id: saleorOrder.id, metaValue: serializedMeta });
      } catch (metaErr: any) {
        logger.warn(`[Reconciliation] metadata injection non-critical: ${metaErr.message}`);
      }
    }

    logger.info(`[Reconciliation] SUCCESS: Order ${order.orderNumber} reconciled → Saleor order #${saleorOrder.number}`);

    // Audit: finalization succeeded
    await logFinancialEvent({
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      userId: userId ?? null,
      eventType: 'saleor_order_created',
      amount: Number(order.totalAmount),
      currency: order.currency ?? 'IRR',
      detail: { saleorOrderId: saleorOrder.id, saleorOrderNumber: saleorOrder.number },
    });

    return true;
  } catch (error: any) {
    logger.error(`[Reconciliation] Failed for ${order.orderNumber}: ${error.message}`);

    await logFinancialEvent({
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      eventType: 'saleor_finalization_failed',
      amount: Number(order.totalAmount),
      currency: order.currency ?? 'IRR',
      detail: { error: error.message, retryCount: order.retryCount },
    });

    // Release the claim back to 'pending' so a transient failure never strands
    // the order in 'reconciling' (which neither the finalizer nor reconciliation
    // would ever pick up again). Backoff in incrementRetryCount paces retries.
    try {
      await db.execute(sql`
        UPDATE orders SET saleor_order_id = 'pending'
        WHERE id = ${order.orderId}::uuid AND saleor_order_id = 'reconciling'
      `);
    } catch (releaseErr: any) {
      logger.error(`[Reconciliation] Failed to release claim for ${order.orderNumber}: ${releaseErr.message}`);
    }
    await incrementRetryCount(order);
    return false;
  }
}

async function incrementRetryCount(order: StuckOrder): Promise<void> {
  try {
    const result = await db.execute(sql`
      UPDATE orders
      SET metadata = jsonb_set(
        jsonb_set(
          COALESCE(metadata, '{}'),
          '{retry_count}',
          to_jsonb(COALESCE((metadata->>'retry_count')::int, 0) + 1)
        ),
        '{last_retry_at}',
        to_jsonb(NOW()::text)
      )
      WHERE id = ${order.orderId}::uuid
      RETURNING (metadata->>'retry_count')::int as new_count
    `);

    const newCount = Number((result.rows[0] as any)?.new_count || 0);

    if (newCount >= MAX_RETRY_ATTEMPTS) {
      logger.error(`[Reconciliation] Order ${order.orderNumber} exceeded max retries (${MAX_RETRY_ATTEMPTS}) — moving to dead letter`);
      await moveToDeadLetter(order, `Exceeded ${MAX_RETRY_ATTEMPTS} retry attempts`);
      // Financial integrity: the customer has PAID but the Saleor order could
      // not be built even after all retries. Refund to wallet so money never
      // disappears without either an order OR a credit. This mirrors the old
      // synchronous callback behaviour ("paid_but_saleor_failed" → credit).
      await autoRefundFailedOrder(order);
    } else {
      logger.warn(`[Reconciliation] Order ${order.orderNumber} retry ${newCount}/${MAX_RETRY_ATTEMPTS}`);
    }
  } catch (err: any) {
    if (err.code === '42703') {
      logger.warn(`[Reconciliation] metadata column missing — cannot update retry count for ${order.orderNumber}`);
    } else {
      logger.error(`[Reconciliation] Failed to update retry count for ${order.orderNumber}: ${err.message}`);
    }
  }
}

async function moveToDeadLetter(order: StuckOrder, reason: string): Promise<void> {
  try {
    await db.execute(sql`
      INSERT INTO failed_reconciliations (order_id, order_number, total_amount, error_reason, retry_count, created_at)
      VALUES (
        ${order.orderId}::uuid,
        ${order.orderNumber},
        ${order.totalAmount},
        ${reason},
        ${order.retryCount},
        NOW()
      )
      ON CONFLICT (order_id) DO UPDATE SET
        error_reason = ${reason},
        retry_count = ${order.retryCount},
        updated_at = NOW()
    `);
    logger.error(`[Reconciliation] DEAD LETTER: ${order.orderNumber} — ${reason}`);
  } catch (err: any) {
    if (err.code === '42P01') {
      logger.warn(`[Reconciliation] failed_reconciliations table missing — dead letter skipped`);
    } else {
      logger.error(`[Reconciliation] Failed to write dead letter for ${order.orderNumber}: ${err.message}`);
    }
  }
}

// If finalization permanently failed, delegate to FinancialAuditService which
// adds retry logic, handles guest orders, and writes an immutable audit record.
// Financial integrity: money must never vanish without either a Saleor order
// OR a refund trail that admin can see and act on.
async function autoRefundFailedOrder(order: StuckOrder): Promise<void> {
  const userId = order.orderId ? await getUserIdForOrder(order.orderId) : undefined;
  await safeAutoRefund(
    order.orderId,
    order.orderNumber,
    userId ?? null,
    Number(order.totalAmount),
    order.currency ?? 'IRR',
  );
}

// Helper: look up user_id for an order (needed since StuckOrder doesn't carry it)
async function getUserIdForOrder(orderId: string): Promise<string | null> {
  try {
    const r = await db.execute(sql`SELECT user_id FROM orders WHERE id = ${orderId}::uuid LIMIT 1`);
    return r.rows[0] ? String((r.rows[0] as any).user_id ?? '') || null : null;
  } catch {
    return null;
  }
}

export async function getReconciliationReport(): Promise<{
  stuckCount: number;
  deadLetterCount: number;
  stuckOrders: StuckOrder[];
}> {
  const stuck = await findStuckOrders();
  const dlResult = await db.execute(sql`
    SELECT COUNT(*) as count FROM failed_reconciliations
  `);

  return {
    stuckCount: stuck.length,
    deadLetterCount: Number(dlResult.rows[0]?.count || 0),
    stuckOrders: stuck,
  };
}

let reconciliationTimer: NodeJS.Timeout | null = null;

export function startReconciliationCron(): void {
  if (reconciliationTimer) return;

  logger.info(`[Reconciliation] Starting cron — checking every ${RECONCILIATION_INTERVAL_MS / 1000}s`);

  reconciliationTimer = setInterval(async () => {
    const acquired = await redisClient.set(RECONCILIATION_LOCK_KEY, '1', 'EX', RECONCILIATION_LOCK_TTL, 'NX');
    if (!acquired) {
      logger.warn('[Reconciliation] Another worker is running — skipping this cycle');
      return;
    }

    try {
      // Phase-1 multi-tenancy: the whole cycle runs once PER SHOP under an
      // explicit tenant context (shop + channel). Without this, RLS as
      // app_user hides every non-default shop's rows and multi-shop
      // reconciliation silently stops working. Shops drain side-by-side
      // (cap 3) — the global cron lock above still forbids overlapping
      // CYCLES, so a slow shop can no longer starve the rest.
      await runAcrossShopsParallel(async (shopId) => {
        logger.debug(`[Reconciliation] Cycle for shop '${shopId}'`);
      // ── Pass 1: Local stuck-order reconciliation ────────────────────────
      // Customers who PAID and are waiting for their order always come
      // first. The unVerified sweep below must never delay them.
      const stuck = await findStuckOrders();
      if (stuck.length > 0) {
        // Oldest order = longest-waiting customer = highest priority.
        // Orders in their exponential-backoff window are deferred so one
        // repeatedly failing order cannot consume queue slots every cycle.
        const due = stuck
          .filter(o => o.retryCount < MAX_RETRY_ATTEMPTS)
          .filter(isDueForRetry);

        if (due.length > 0) {
          logger.info(`[Reconciliation] Found ${stuck.length} stuck orders — processing ${due.length} (concurrency=${RECONCILE_CONCURRENCY})...`);

          await runWithConcurrency(due, RECONCILE_CONCURRENCY, async (order) => {
            const ageMinutes = order.createdAt
              ? (Date.now() - new Date(order.createdAt).getTime()) / 60000
              : ALERT_THRESHOLD_MINUTES + 1;

            if (ageMinutes > ALERT_THRESHOLD_MINUTES) {
              logger.error(`[Reconciliation] ALERT: Order ${order.orderNumber} stuck for ${Math.round(ageMinutes)} minutes`);
            }

            await reconcileOrder(order);
          });
        }
      }

      // ── Pass 2: ZarinPal unVerified sweep ──────────────────────────────
      // Fetch PAID-but-unverified authorities from ZarinPal and run verify
      // on any that match a local pending transaction. This catches payments
      // where the user closed the browser before the callback URL was hit,
      // leaving us with a pending tx. Capped per gateway so this pass can
      // never starve Pass 1 in the next cycle.
      try {
        const { getAllGateways } = await import('./gateway-registry.js');
        const gateways = await getAllGateways();

        for (const gw of gateways) {
          if (!gw.adapter.fetchUnverified) continue;

          const unverified = (await gw.adapter.fetchUnverified(gw.config)).slice(0, MAX_SWEEP_AUTHORITIES_PER_GATEWAY);
          if (unverified.length === 0) continue;

          logger.info(`[Reconciliation] ZarinPal unVerified sweep: ${unverified.length} pending on gateway ${gw.slug}`);

          for (const zpTx of unverified) {
            // Check if we have a local pending transaction for this authority
            const localTx = await db.execute(sql`
              SELECT id, order_id, status FROM payment_transactions
              WHERE gateway_tx_id = ${zpTx.authority} AND status IN ('pending', 'failed')
              LIMIT 1
            `);

            if (localTx.rows.length === 0) continue;

            const tx = localTx.rows[0] as any;
            logger.info(`[Reconciliation] Sweeping unverified authority=${zpTx.authority} (local tx=${tx.id})`);

            try {
              const verifyResult = await gw.adapter.verifyTransaction(
                { gatewayTxId: zpTx.authority, callbackData: { Authority: zpTx.authority } },
                gw.config,
              );

              if (verifyResult.status === 'success') {
                await db.transaction(async (vtx) => {
                  await vtx.execute(sql`
                    UPDATE payment_transactions
                    SET status = 'success', paid_at = NOW(),
                        gateway_response = ${JSON.stringify(verifyResult.raw || {})}
                    WHERE id = ${tx.id}::uuid
                  `);
                  await vtx.execute(sql`
                    UPDATE orders SET payment_status = 'paid', paid_amount = ${zpTx.amount},
                      status = CASE WHEN status = 'pending' THEN 'processing' ELSE status END
                    WHERE id = ${tx.order_id}::uuid
                  `);
                });
                logger.info(`[Reconciliation] Sweep-verified authority=${zpTx.authority} → order ${tx.order_id}`);
              }
            } catch (verifyErr: any) {
              logger.warn(`[Reconciliation] Sweep verify failed for ${zpTx.authority}: ${verifyErr.message}`);
            }
          }
        }
      } catch (sweepErr: any) {
        logger.warn(`[Reconciliation] unVerified sweep error (non-critical): ${sweepErr.message}`);
      }

      // ── Pass 3: Extended Safety Sweep (Financial Audit) ────────────────
      // Catches any paid orders >24h old that slipped through, alerting admins
      // and triggering auto-refund retry logic so money never vanishes.
      try {
        const { runExtendedStuckOrderSweep } = await import('./financial-audit.service.js');
        await runExtendedStuckOrderSweep();
      } catch (auditErr: any) {
        logger.warn(`[Reconciliation] Extended sweep error: ${auditErr.message}`);
      }
      }, 3); // end runAcrossShopsParallel per-shop cycle

    } catch (error: any) {
      logger.error(`[Reconciliation] Cron error: ${error.message || error}`, {
        code: error.code,
        detail: error.detail,
        hint: error.hint,
      });
    } finally {
      await redisClient.del(RECONCILIATION_LOCK_KEY).catch(() => { });
    }
  }, RECONCILIATION_INTERVAL_MS);
}

export function stopReconciliationCron(): void {
  if (reconciliationTimer) {
    clearInterval(reconciliationTimer);
    reconciliationTimer = null;
    logger.info('[Reconciliation] Cron stopped');
  }
}
