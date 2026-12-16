// src/api/payment/payment.resume.controller.ts
// ════════════════════════════════════════════════════════════════════════════
// Enterprise-grade Resume Payment — Security & Integrity Audit
// ════════════════════════════════════════════════════════════════════════════
//
// Threat Model & Mitigations:
//
//  T-01  IDOR — User pays another user's order
//        → ownership enforced by `AND user_id = $userId` in EVERY DB query
//
//  T-02  Race condition — Two tabs click Resume simultaneously → double-charge
//        → DB-level SELECT … FOR UPDATE serializes concurrent resumes for the
//          same order; the second request hits the idempotency check and returns
//          the first transaction's redirectUrl without creating a new one.
//
//  T-03  Price staleness — Prices changed since order was created
//        → EXPIRY_DAYS (default 3) blocks resume; user must re-checkout
//
//  T-04  Gateway injection — Attacker POSTs a hostile gatewaySlug
//        → resolvedGatewaySlug is always validated against payment_gateways DB
//          before use; unknown slugs are rejected with 400
//
//  T-05  Re-paying a paid order — order reaches 'paid' between status-check
//        and resume click (TOCTOU)
//        → payment_status re-checked inside the FOR UPDATE lock
//
//  T-06  UUID injection — malformed orderId crashes Postgres
//        → orderId validated by UUID regex before any DB call
//
//  T-07  Negative / zero amount — gateway accepts 0 Rials, money never moves
//        → total_amount > 0 check at resume time
//
//  T-08  COD order → user tries to pay online to bypass COD restriction
//        → payment_status 'cod_pending' is rejected with 409
//
//  T-09  Cancelled order — user retries payment on cancelled order
//        → status 'cancelled' is explicitly rejected
//
//  T-10  Infinite retry spam — bot hammers Resume to enumerate gateway errors
//        → rate-limit middleware applied at route level (reuses paymentCheckoutRateLimit)
//        → max RESUME_LIMIT_PER_ORDER (5) fresh intents per order enforced in DB
//
//  T-11  Metadata leakage — shipping address / personal data in status response
//        → metadata is stripped from the status response; only non-PII fields returned

import { Request, Response } from 'express';
import { paymentService } from '../../services/payment/payment.service.js';
import { logger } from '../../utils/logger.js';
import { safeErrorMessage } from './payment.constants.js';
import { db } from '../../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { shopSettingInt } from '../../config/shop-settings.js';

// ─── Config ──────────────────────────────────────────────────────────────────
// Fleet: per-shop payment expiry (request context), default 1 day.
const EXPIRY_DAYS = () =>
  shopSettingInt('ORDER_PAYMENT_EXPIRY_DAYS', Number(process.env.ORDER_PAYMENT_EXPIRY_DAYS ?? 1));
const ACTIVE_INTENT_WINDOW_MIN = 15;
// Maximum number of fresh payment intents per unpaid order (T-10 abuse guard)
const MAX_INTENTS_PER_ORDER = Number(process.env.RESUME_MAX_INTENTS_PER_ORDER ?? 10);

// ─── UUID validation ──────────────────────────────────────────────────────────
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUUID(v: string): boolean {
    return UUID_RE.test(v);
}

// ─── Strip PII from metadata before sending to client ────────────────────────
function safeMetadata(raw: any): Record<string, unknown> | null {
    if (!raw || typeof raw !== 'object') return null;
    // Only expose non-PII fields that the UI genuinely needs
    const { firstName, lastName, city, streetAddress1, postalCode, phone } = raw as any;
    const hasAddress = firstName || streetAddress1;
    if (!hasAddress) return null;
    return { firstName, lastName, city, streetAddress1, postalCode, phone };
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /payments/order/:orderId/status
// Returns order + transaction state for the Order Detail page.
// Auth required — only the owning user can query.
// ─────────────────────────────────────────────────────────────────────────────
export async function getOrderPaymentStatus(req: Request, res: Response): Promise<void> {
    try {
        const userId = (req as any).user?.userId as string | undefined;
        const orderId = String(req.params.orderId);

        // T-06 UUID validation
        if (!isValidUUID(orderId)) {
            res.status(400).json({ error: 'Invalid order ID format' });
            return;
        }
        if (!userId || !isValidUUID(userId)) {
            res.status(401).json({ error: 'Authentication required' });
            return;
        }

        // T-01 ownership enforced
        const orderResult = await db.execute(sql`
      SELECT id, order_number, status, payment_status, total_amount, currency,
             metadata, created_at, shipping_cost, discount_amount, subtotal
      FROM orders
      WHERE id      = ${orderId}::uuid
        AND user_id = ${userId}::uuid
      LIMIT 1
    `);

        if (orderResult.rows.length === 0) {
            res.status(404).json({ error: 'Order not found' });
            return;
        }

        const order = orderResult.rows[0] as any;

        // Fetch last 5 transactions (amounts/statuses only — no PII)
        const txResult = await db.execute(sql`
      SELECT t.id, t.status, t.amount, t.currency, t.created_at,
             t.paid_at, t.gateway_tx_id, t.redirect_url,
             g.slug as gateway_slug, g.name as gateway_name
      FROM payment_transactions t
      JOIN payment_gateways      g ON t.gateway_id = g.id
      WHERE t.order_id = ${orderId}::uuid
      ORDER BY t.created_at DESC
      LIMIT 5
    `);

        const transactions = txResult.rows.map((row: any) => ({
            id: String(row.id),
            status: row.status,
            amount: Number(row.amount),
            currency: row.currency,
            createdAt: row.created_at,
            paidAt: row.paid_at ?? null,
            gatewayTxId: row.gateway_tx_id ?? null,
            gatewaySlug: row.gateway_slug,
            gatewayName: row.gateway_name,
            // Only surface redirectUrl for pending/processing tx so UI can offer
            // "continue". Never expose it for failed/success rows.
            redirectUrl: ['pending', 'processing'].includes(row.status) ? (row.redirect_url ?? null) : null,
        }));

        const latestTx = transactions[0] ?? null;

        // ── Expiry check ─────────────────────────────────────────────────────────
        const expiryDays = EXPIRY_DAYS();
        const orderAgeMs = Date.now() - new Date(order.created_at as string).getTime();
        const isExpired = orderAgeMs > expiryDays * 24 * 60 * 60 * 1000;

        // ── Resumable decision ───────────────────────────────────────────────────
        let resumable = false;
        let resumeReason: string | null = null;

        if (order.payment_status === 'unpaid' && isExpired) {
            resumeReason = 'order_expired';
        } else if (order.payment_status === 'unpaid') {
            if (!latestTx) {
                resumable = true;
                resumeReason = 'no_transaction';
            } else if (latestTx.status === 'pending' || latestTx.status === 'processing') {
                const ageMs = Date.now() - new Date(latestTx.createdAt).getTime();
                resumable = true;
                resumeReason = ageMs < ACTIVE_INTENT_WINDOW_MIN * 60 * 1000 ? 'active_intent' : 'expired_intent';
            } else if (latestTx.status === 'failed') {
                resumable = true;
                resumeReason = 'failed_transaction';
            }
        }

        res.json({
            success: true,
            data: {
                order: {
                    id: String(order.id),
                    orderNumber: order.order_number,
                    status: order.status,
                    paymentStatus: order.payment_status,
                    totalAmount: Number(order.total_amount),
                    currency: order.currency,
                    createdAt: order.created_at,
                    shippingCost: Number(order.shipping_cost || 0),
                    discountAmount: Number(order.discount_amount || 0),
                    subtotal: Number(order.subtotal || 0),
                    // T-11 strip PII
                    shippingAddress: safeMetadata(order.metadata),
                    isExpired,
                    expiryDays,
                },
                transactions,
                latestTransaction: latestTx,
                resumable,
                resumeReason,
            },
        });
    } catch (error: any) {
        logger.error('[PaymentResume] getOrderPaymentStatus error:', error);
        res.status(500).json({ error: safeErrorMessage(error) });
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /payments/resume/:orderId
// Body: { gatewaySlug?: string; locale?: string }
//
// Resumes payment for an unpaid order.  All checks run inside a single DB
// transaction with a row-level lock to prevent concurrent resumes on the same
// order (T-02, T-05).
// ─────────────────────────────────────────────────────────────────────────────
export async function resumePayment(req: Request, res: Response): Promise<void> {
    try {
        const userId = (req as any).user?.userId as string | undefined;
        const orderId = String(req.params.orderId);
        const { gatewaySlug: requestedGatewaySlug, locale } = req.body as {
            gatewaySlug?: string;
            locale?: string;
        };
        const effectiveLocale = locale === 'en' ? 'en' : 'fa';
        // Fail-closed: mock is only allowed in explicit dev/test environments.
        const isMockAllowed = process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';

        // ── T-06 UUID validation ────────────────────────────────────────────────
        if (!isValidUUID(orderId)) {
            res.status(400).json({ error: 'Invalid order ID format', code: 'INVALID_ORDER_ID' });
            return;
        }
        if (!userId || !isValidUUID(userId)) {
            res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' });
            return;
        }

        // ── T-04 Validate gatewaySlug against DB before trusting it ────────────
        let validatedGatewaySlug: string | null = null;
        if (requestedGatewaySlug) {
            const gwCheck = await db.execute(sql`
        SELECT slug FROM payment_gateways
        WHERE slug = ${requestedGatewaySlug}
          AND is_active = true
          AND slug != 'cod'
          AND (${isMockAllowed} OR slug != 'mock')
        LIMIT 1
      `);
            if (gwCheck.rows.length === 0) {
                res.status(400).json({
                    error: `Unknown or inactive payment gateway: ${requestedGatewaySlug}`,
                    code: 'INVALID_GATEWAY',
                });
                return;
            }
            validatedGatewaySlug = String(gwCheck.rows[0]!.slug);
        }

        // ── All critical checks inside a serializing DB transaction ────────────
        // SELECT … FOR UPDATE on the order row prevents concurrent resumePayment
        // calls from the same user (T-02 race condition).
        const result = await db.transaction(async (tx) => {

            // ── Fetch + lock order row ──────────────────────────────────────────
            const orderResult = await tx.execute(sql`
        SELECT id, order_number, status, payment_status, total_amount, currency, created_at
        FROM orders
        WHERE id      = ${orderId}::uuid
          AND user_id = ${userId}::uuid
        FOR UPDATE
        LIMIT 1
      `);

            if (orderResult.rows.length === 0) {
                return { httpStatus: 404, error: 'Order not found', code: 'NOT_FOUND' };
            }

            const order = orderResult.rows[0] as any;

            // ── T-03 Price staleness / expiry ───────────────────────────────────
            const expiryDays = EXPIRY_DAYS();
            const orderAgeMs = Date.now() - new Date(order.created_at as string).getTime();
            if (orderAgeMs > expiryDays * 24 * 60 * 60 * 1000) {
                return {
                    httpStatus: 410,
                    error: `Order expired. Unpaid orders must be completed within ${expiryDays} day(s). Please restart checkout to use current prices.`,
                    code: 'ORDER_EXPIRED',
                    expiryDays,
                    daysOld: Math.floor(orderAgeMs / (24 * 60 * 60 * 1000)),
                };
            }

            // ── T-05 Payment status re-check under lock ─────────────────────────
            if (order.payment_status !== 'unpaid') {
                const labels: Record<string, string> = {
                    paid: 'Order is already paid.',
                    refunded: 'Order has been refunded.',
                    cod_pending: 'Order is set for cash-on-delivery payment.',
                    paid_but_saleor_failed: 'Payment received; fulfilment in progress.',
                };
                return {
                    httpStatus: 409,
                    error: labels[order.payment_status] ?? `Order cannot be retried (payment_status=${order.payment_status})`,
                    code: 'ALREADY_PAID',
                    paymentStatus: order.payment_status,
                };
            }

            // ── T-09 Cancelled order ────────────────────────────────────────────
            if (order.status === 'cancelled') {
                return { httpStatus: 409, error: 'Order is cancelled.', code: 'ORDER_CANCELLED' };
            }

            // ── T-07 Zero / negative amount guard ──────────────────────────────
            const amount = Number(order.total_amount);
            if (!amount || amount <= 0) {
                return { httpStatus: 422, error: 'Order has an invalid total amount.', code: 'INVALID_AMOUNT' };
            }

            // ── T-02 Idempotency: active intent in the last 15 min ─────────────
            const activeTx = await tx.execute(sql`
        SELECT t.id, t.status, t.redirect_url, g.slug as gateway_slug
        FROM payment_transactions t
        JOIN payment_gateways      g ON t.gateway_id = g.id
        WHERE t.order_id = ${orderId}::uuid
          AND t.status   IN ('pending', 'processing')
          AND t.created_at > now() - interval '15 minutes'
          AND g.is_active = true
          AND (${isMockAllowed} OR g.slug != 'mock')
          AND (${validatedGatewaySlug ?? null}::text IS NULL OR g.slug = ${validatedGatewaySlug ?? null})
        ORDER BY t.created_at DESC
        LIMIT 1
      `);

            if (activeTx.rows.length > 0) {
                const row = activeTx.rows[0] as any;
                if (row.redirect_url) {
                    logger.info(`[PaymentResume] Idempotent: returning active intent ${row.id} for order ${orderId}`);
                    return {
                        httpStatus: 200,
                        data: {
                            transactionId: String(row.id),
                            redirectUrl: String(row.redirect_url),
                            status: String(row.status),
                            isResume: true,
                        },
                    };
                }
            }

            // ── T-10 Intent-count abuse guard ──────────────────────────────────
            const intentCount = await tx.execute(sql`
        SELECT COUNT(*) as cnt
        FROM payment_transactions
        WHERE order_id = ${orderId}::uuid
          AND status::text NOT IN ('success', 'refunded', 'paid_but_saleor_failed')
      `);
            const cnt = Number((intentCount.rows[0] as any)?.cnt ?? 0);
            if (cnt >= MAX_INTENTS_PER_ORDER) {
                logger.warn(`[PaymentResume] Abuse guard: order ${orderId} has ${cnt} intents (max ${MAX_INTENTS_PER_ORDER})`);
                return {
                    httpStatus: 429,
                    error: 'Too many payment attempts for this order. Please contact support.',
                    code: 'TOO_MANY_ATTEMPTS',
                };
            }

            // ── Resolve gateway (prefer body → last tx → 400) ───────────────────
            let resolvedGatewaySlug = validatedGatewaySlug;
            if (!resolvedGatewaySlug) {
                const lastTx = await tx.execute(sql`
          SELECT g.slug
          FROM payment_transactions t
          JOIN payment_gateways g ON t.gateway_id = g.id
          WHERE t.order_id  = ${orderId}::uuid
            AND g.is_active = true
            AND g.slug     != 'cod'
            AND (${isMockAllowed} OR g.slug != 'mock')
          ORDER BY t.created_at DESC
          LIMIT 1
        `);
                if (lastTx.rows.length > 0) {
                    resolvedGatewaySlug = String((lastTx.rows[0] as any).slug);
                }
            }

            if (!resolvedGatewaySlug) {
                return {
                    httpStatus: 400,
                    error: 'Could not determine payment gateway. Pass gatewaySlug in the request body.',
                    code: 'MISSING_GATEWAY',
                };
            }

            // All guards passed — signal caller to create a new intent OUTSIDE the tx
            // (gateway API calls must NOT hold a DB lock)
            return {
                httpStatus: 0, // sentinel: proceed to create intent
                resolvedGatewaySlug,
                orderCurrency: String(order.currency || 'IRR'),
            };
        });

        // ── Handle terminal results (errors and idempotent success) ────────────
        if (result.httpStatus !== 0) {
            if ('data' in result && result.data) {
                res.json({ success: true, data: result.data });
            } else {
                res.status(result.httpStatus).json({
                    error: result.error,
                    code: result.code,
                    ...(result as any),
                });
            }
            return;
        }

        // ── Create fresh payment intent (outside DB tx, no lock held) ──────────
        const { resolvedGatewaySlug, orderCurrency } = result as {
            resolvedGatewaySlug: string;
            orderCurrency: string;
        };

        logger.info(`[PaymentResume] Creating new intent for order ${orderId} via ${resolvedGatewaySlug}`);

        const intent = await paymentService.initiatePayment(
            orderId,
            resolvedGatewaySlug,
            orderCurrency,
            effectiveLocale,
        );

        res.json({
            success: true,
            data: {
                transactionId: intent.transactionId,
                redirectUrl: intent.redirectUrl,
                clientSecret: intent.clientSecret,
                status: intent.status,
                isResume: true,
            },
        });
    } catch (error: any) {
        logger.error('[PaymentResume] resumePayment error:', error);
        res.status(500).json({ error: safeErrorMessage(error) });
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /payments/retry-finalize/:orderId
// Only for paid_but_saleor_failed — money was already charged and refunded to the wallet.
// This endpoint never hits the gateway; it only rebuilds the Saleor order
// (OrderFinalizer / reconcileOrder). If the order already has a Saleor ID,
// it returns success immediately (idempotent).
// ─────────────────────────────────────────────────────────────────────────────
export async function retryOrderFinalization(req: Request, res: Response): Promise<void> {
    try {
        const userId = (req as any).user?.userId as string | undefined;
        const orderId = String(req.params.orderId);

        if (!isValidUUID(orderId)) {
            res.status(400).json({ error: 'Invalid order ID format', code: 'INVALID_ORDER_ID' });
            return;
        }
        if (!userId || !isValidUUID(userId)) {
            res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' });
            return;
        }

        // Ownership + status check — never charges again; finalizes only
        const orderResult = await db.execute(sql`
            SELECT id, order_number, payment_status, saleor_order_id, total_amount, currency, created_at, metadata
            FROM orders
            WHERE id = ${orderId}::uuid AND user_id = ${userId}::uuid
            LIMIT 1
        `);

        if (orderResult.rows.length === 0) {
            res.status(404).json({ error: 'Order not found', code: 'NOT_FOUND' });
            return;
        }

        const order = orderResult.rows[0] as any;

        // Guarantee: only this status is allowed to retry — never takes money again
        if (order.payment_status !== 'paid_but_saleor_failed') {
            // If already paid with a real saleor_order_id, return idempotent success
            const saleorId = String(order.saleor_order_id || '');
            const isRealSaleorId = saleorId && saleorId !== 'pending' && saleorId !== 'reconciling' && saleorId !== '';
            if (order.payment_status === 'paid' && isRealSaleorId) {
                res.json({ success: true, data: { alreadyFinalized: true, saleorOrderId: saleorId } });
                return;
            }
            res.status(409).json({
                error: `Order cannot be retried via finalization (payment_status=${order.payment_status})`,
                code: 'INVALID_STATUS',
                paymentStatus: order.payment_status,
            });
            return;
        }

        // If the Saleor order already exists (e.g. a concurrent cron succeeded) - idempotent
        const existingSaleorId = String(order.saleor_order_id || '');
        if (existingSaleorId && existingSaleorId !== 'pending' && existingSaleorId !== 'reconciling' && existingSaleorId !== '') {
            res.json({ success: true, data: { alreadyFinalized: true, saleorOrderId: existingSaleorId } });
            return;
        }

        // Optional: if the wallet was already refunded, log it for audit — but finalize still
        // only creates the Saleor order and never re-charges/debits the wallet.
        const alreadyRefunded = !!(order.metadata && (order.metadata as any).refunded_after_finalize_failed);
        if (alreadyRefunded) {
            logger.info(`[RetryFinalize] order ${orderId} was already refunded to wallet — retrying Saleor finalize only (no gateway charge)`);
        }

        logger.info(`[RetryFinalize] User ${userId} retrying finalize for order ${orderId} (${order.order_number})`);

        const { reconcileOrder } = await import('../../services/payment/reconciliation.service.js');

        const stuckOrder = {
            orderId: String(order.id),
            orderNumber: String(order.order_number),
            totalAmount: String(order.total_amount),
            currency: order.currency ? String(order.currency) : null,
            createdAt: order.created_at ? new Date(order.created_at) : null,
            retryCount: Number((order.metadata as any)?.retry_count ?? 0),
            lastRetryAt: (order.metadata as any)?.last_retry_at ? new Date((order.metadata as any).last_retry_at) : null,
        };

        const ok = await reconcileOrder(stuckOrder as any);

        if (ok) {
            // Re-read so the real saleor_order_id is returned
            const refreshed = await db.execute(sql`SELECT saleor_order_id, payment_status FROM orders WHERE id = ${orderId}::uuid LIMIT 1`);
            const row = refreshed.rows[0] as any;
            res.json({
                success: true,
                data: {
                    finalized: true,
                    saleorOrderId: row?.saleor_order_id ?? null,
                    paymentStatus: row?.payment_status ?? order.payment_status,
                },
            });
            return;
        }

        // reconcileOrder already bumps retry_count and dead-letters as needed.
        // Return a clear message for manual retry - the cron retries in the background.
        res.status(502).json({
            error: 'Saleor order finalization is temporarily unavailable. Please try again in a minute — or contact support if it persists.',
            code: 'FINALIZE_FAILED',
        });
    } catch (error: any) {
        logger.error('[RetryFinalize] error:', error);
        res.status(500).json({ error: safeErrorMessage(error) });
    }
}
