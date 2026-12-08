import { Router, Request, Response, NextFunction } from 'express';
import { sql } from 'drizzle-orm';
import { db } from '../../config/drizzle.js';
import { logger } from '../../utils/logger.js';
import { BadRequestError, NotFoundError } from '../../utils/ApiError.js';
import {
  computeAgentStatus,
  createAgent,
  deleteAgent,
  getAgentById,
  listAgents,
  regenerateAgentToken,
  requestAgentTest,
  revokeAgent,
} from '../../services/print-agent.service.js';

const router = Router();

const toAgentJson = (a: any) => ({
  id: String(a.id),
  name: a.name,
  printerName: a.printerName,
  printers: Array.isArray(a.printers) ? a.printers : [],
  status: computeAgentStatus(a),
  lastHealthAt: a.lastHealthAt,
  lastSeenIp: a.lastSeenIp,
  createdAt: a.createdAt,
  revokedAt: a.revokedAt,
  testRequestedAt: a.testRequestedAt,
  testAckAt: a.testAckAt,
});

/**
 * GET /admin/print/agents — list printer agents with live health status
 */
router.get('/agents', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const agents = await listAgents(true);
    return res.json({ success: true, data: agents.map(toAgentJson) });
  } catch (error: any) {
    logger.error('[AdminPrint] Error listing agents:', error);
    return next(error);
  }
});

/**
 * POST /admin/print/agents — create a printer agent and return its one-time token
 * Body: { name: string }
 */
router.post('/agents', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const name = String(req.body?.name ?? '').trim().slice(0, 100);
    if (!name) throw new BadRequestError('Agent name is required.');

    const agent = await createAgent(name);
    return res.status(201).json({
      success: true,
      data: {
        ...toAgentJson(agent),
        token: agent.token,
        endpoint: `/api/admin/print-queue`,
      },
    });
  } catch (error: any) {
    logger.error('[AdminPrint] Error creating agent:', error);
    return next(error);
  }
});

/**
 * POST /admin/print/agents/:id/regenerate — rotate token (old one is invalidated).
 * Also re-enables a previously revoked agent by issuing a fresh token.
 */
router.post(
  '/agents/:id/regenerate',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const token = await regenerateAgentToken(id);
      return res.json({ success: true, data: { id, token } });
    } catch (error: any) {
      logger.error('[AdminPrint] Error regenerating token:', error);
      return next(error);
    }
  },
);

/**
 * POST /admin/print/agents/:id/revoke — soft-revoke: the token stops working
 * immediately but the record is kept (shown as "Revoked") so the admin can
 * re-enable it later via /regenerate or delete it permanently.
 */
router.post('/agents/:id/revoke', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const ok = await revokeAgent(id);
    if (!ok) throw new NotFoundError('Agent not found or already revoked.');
    return res.json({ success: true, data: { id, revoked: true } });
  } catch (error: any) {
    logger.error('[AdminPrint] Error revoking agent:', error);
    return next(error);
  }
});

/**
 * POST /admin/print/agents/:id/test — ask an online agent to print a test page.
 * The agent picks it up on its next poll and acks via health.
 */
router.post('/agents/:id/test', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const ok = await requestAgentTest(id);
    if (!ok) throw new NotFoundError('Agent not found, already revoked, or a test is already pending.');
    return res.json({ success: true, data: { id, testRequested: true } });
  } catch (error: any) {
    logger.error('[AdminPrint] Error requesting test print:', error);
    return next(error);
  }
});

/**
 * DELETE /admin/print/agents/:id — permanently delete the agent record.
 */
router.delete('/agents/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const ok = await deleteAgent(id);
    if (!ok) throw new NotFoundError('Agent not found.');
    return res.json({ success: true, data: { id, deleted: true } });
  } catch (error: any) {
    logger.error('[AdminPrint] Error deleting agent:', error);
    return next(error);
  }
});

/**
 * GET /admin/print/stats — print queue + printing overview for the panel
 */
router.get('/stats', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const pendingResult = await db.execute(
      sql`SELECT COUNT(*)::int AS count
          FROM orders
          WHERE payment_status = 'paid' AND print_status = 'pending'`,
    );
    const printedTodayResult = await db.execute(
      sql`SELECT COUNT(*)::int AS count
          FROM orders
          WHERE print_status = 'printed' AND printed_at >= NOW() - INTERVAL '24 hours'`,
    );
    const lastPrintedResult = await db.execute(
      sql`SELECT order_number, printed_at FROM orders
          WHERE print_status = 'printed'
          ORDER BY printed_at DESC NULLS LAST
          LIMIT 1`,
    );

    return res.json({
      success: true,
      data: {
        pendingPrintCount: pendingResult.rows[0]?.count ?? 0,
        printedLast24h: printedTodayResult.rows[0]?.count ?? 0,
        lastPrinted: lastPrintedResult.rows[0] ?? null,
      },
    });
  } catch (error: any) {
    logger.error('[AdminPrint] Error fetching stats:', error);
    return next(error);
  }
});

/**
 * GET /admin/print/agents/:id — single agent detail
 */
router.get('/agents/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const agent = await getAgentById(String(req.params.id));
    if (!agent) throw new NotFoundError('Agent not found.');
    return res.json({ success: true, data: toAgentJson(agent) });
  } catch (error: any) {
    logger.error('[AdminPrint] Error fetching agent:', error);
    return next(error);
  }
});

export default router;