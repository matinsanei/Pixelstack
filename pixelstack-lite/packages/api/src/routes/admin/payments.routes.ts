import { Router, Request, Response } from 'express';
import { db } from '../../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import { getRegisteredSlugs, invalidateCache } from '../../services/payment/gateway-registry.js';
import { paymentService } from '../../services/payment/payment.service.js';

const router = Router();

/**
 * GET /admin/payments/gateways — List all gateways
 */
router.get('/gateways', async (_req: Request, res: Response) => {
  try {
    const result = await db.execute(sql`
      SELECT id, slug, name, description, icon, is_active, config,
             supported_currencies, supports, sort_order, created_at, updated_at
      FROM payment_gateways
      ORDER BY sort_order ASC, name ASC
    `);

    const gateways = result.rows.map((row: any) => ({
      id: String(row.id),
      slug: row.slug,
      name: row.name,
      description: row.description,
      icon: row.icon,
      isActive: row.is_active,
      config: row.config,
      supportedCurrencies: row.supported_currencies,
      supports: row.supports,
      sortOrder: row.sort_order,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    res.json({ success: true, data: gateways });
  } catch (error: any) {
    logger.error('[AdminPayments] Error listing gateways:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /admin/payments/gateways — Create a new gateway
 */
router.post('/gateways', async (req: Request, res: Response) => {
  try {
    const { slug, name, description, icon, config, supportedCurrencies, supports, sortOrder } = req.body;

    if (!slug || !name) {
      res.status(400).json({ error: 'slug and name are required' });
      return;
    }

    // Validate that an adapter exists for this slug
    const registered = getRegisteredSlugs();
    if (!registered.includes(slug)) {
      res.status(400).json({
        error: `No adapter registered for slug "${slug}". Available: ${registered.join(', ')}`,
      });
      return;
    }

    const result = await db.execute(sql`
      INSERT INTO payment_gateways (slug, name, description, icon, config, supported_currencies, supports, sort_order)
      VALUES (${slug}, ${name}, ${description || null}, ${icon || null},
              ${JSON.stringify(config || {})}, ${JSON.stringify(supportedCurrencies || ['USD'])},
              ${JSON.stringify(supports || {})}, ${sortOrder || 0})
      RETURNING id
    `);

    invalidateCache();

    res.status(201).json({
      success: true,
      data: { id: String(result.rows[0]!.id), slug, name },
    });
  } catch (error: any) {
    logger.error('[AdminPayments] Error creating gateway:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * PUT /admin/payments/gateways/:id — Update gateway config
 */
router.put('/gateways/:id', async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name, description, icon, config, supportedCurrencies, supports, sortOrder } = req.body;

    await db.execute(sql`
      UPDATE payment_gateways
      SET name = COALESCE(${name}, name),
          description = COALESCE(${description}, description),
          icon = COALESCE(${icon}, icon),
          config = COALESCE(${config ? JSON.stringify(config) : null}, config),
          supported_currencies = COALESCE(${supportedCurrencies ? JSON.stringify(supportedCurrencies) : null}, supported_currencies),
          supports = COALESCE(${supports ? JSON.stringify(supports) : null}, supports),
          sort_order = COALESCE(${sortOrder}, sort_order),
          updated_at = NOW()
      WHERE id = ${id}
    `);

    invalidateCache();

    res.json({ success: true, message: 'Gateway updated' });
  } catch (error: any) {
    logger.error('[AdminPayments] Error updating gateway:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * PATCH /admin/payments/gateways/:id/toggle — Enable/disable gateway
 */
router.patch('/gateways/:id/toggle', async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);

    await db.execute(sql`
      UPDATE payment_gateways
      SET is_active = NOT is_active, updated_at = NOW()
      WHERE id = ${id}
    `);

    invalidateCache();

    res.json({ success: true, message: 'Gateway toggled' });
  } catch (error: any) {
    logger.error('[AdminPayments] Error toggling gateway:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /admin/payments/gateways/:id — Soft-delete gateway
 */
router.delete('/gateways/:id', async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);

    await db.execute(sql`
      UPDATE payment_gateways SET is_active = false, updated_at = NOW() WHERE id = ${id}
    `);

    invalidateCache();

    res.json({ success: true, message: 'Gateway deactivated' });
  } catch (error: any) {
    logger.error('[AdminPayments] Error deleting gateway:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /admin/payments/transactions — List all transactions
 */
router.get('/transactions', async (req: Request, res: Response) => {
  try {
    const page = parseInt(String(req.query.page) || '1', 10);
    const limit = parseInt(String(req.query.limit) || '20', 10);
    const status = req.query.status as string | undefined;

    const result = await paymentService.listTransactions(page, limit, status);
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('[AdminPayments] Error listing transactions:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /admin/payments/refund/:txId — Refund a transaction
 */
router.post('/refund/:txId', async (req: Request, res: Response) => {
  try {
    const txId = String(req.params.txId);
    const { amount, reason } = req.body;

    const result = await paymentService.refundPayment(txId, amount, reason);
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('[AdminPayments] Error refunding:', error);
    res.status(400).json({ error: error.message });
  }
});

export default router;
