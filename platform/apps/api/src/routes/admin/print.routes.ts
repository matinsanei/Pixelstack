import { Router, Request, Response } from 'express';
import { sql } from 'drizzle-orm';
import { db } from '../../config/drizzle.js';
import { logger } from '../../utils/logger.js';
import { BadRequestError, NotFoundError } from '../../utils/ApiError.js';
import {
  computeAgentStatus,
  createAgent,
  getAgentById,
  listAgents,
  regenerateAgentToken,
  revokeAgent,
} from '../../services/print-agent.service.js';

const router = Router();

/**
 * GET /admin/print/agents — list printer agents with live health status
 */
router.get('/agents', async (_req: Request, res: Response) => {
  try {
    const agents = await listAgents(true);
    const data = agents.map((a) => ({
      id: String(a.id),
      name: a.name,
      printerName: a.printerName,
      status: computeAgentStatus(a),
      lastHealthAt: a.lastHealthAt,
      createdAt: a.createdAt,
      revokedAt: a.revokedAt,
    }));
    return res.json({ success: true, data });
  } catch (error: any) {
    logger.error('[AdminPrint] Error listing agents:', error);
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /admin/print/agents — create a printer agent and return its one-time token
 * Body: { name: string }
 */
router.post('/agents', async (req: Request, res: Response) => {
  try {
    const name = String(req.body?.name ?? '').trim().slice(0, 100);
    if (!name) throw new BadRequestError('Agent name is required.');

    const agent = await createAgent(name);
    return res.status(201).json({
      success: true,
      data: {
        id: String(agent.id),
        name: agent.name,
        token: agent.token,
        endpoint: `/api/admin/print-queue`,
      },
    });
  } catch (error: any) {
    logger.error('[AdminPrint] Error creating agent:', error);
    if (error instanceof BadRequestError) throw error;
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /admin/print/agents/:id/regenerate — rotate token (old one is invalidated)
 */
router.post('/agents/:id/regenerate', async (req: Request, res: Response) => {
  try {
    const token = await regenerateAgentToken(String(req.params.id));
    return res.json({ success: true, data: { id: String(req.params.id), token } });
  } catch (error: any) {
    logger.error('[AdminPrint] Error regenerating token:', error);
    if (error.message === 'Agent not found or revoked') {
      return res.status(404).json({ error: 'Agent not found or revoked.' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /admin/print/agents/:id — revoke an agent (token stops working)
 */
router.delete('/agents/:id', async (req: Request, res: Response) => {
  try {
    const ok = await revokeAgent(String(req.params.id));
    if (!ok) throw new NotFoundError('Agent not found or already revoked.');
    return res.json({ success: true, data: { id: String(req.params.id), revoked: true } });
  } catch (error: any) {
    logger.error('[AdminPrint] Error revoking agent:', error);
    if (error instanceof NotFoundError) throw error;
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /admin/print/stats — print queue + printing overview for the panel
 */
router.get('/stats', async (_req: Request, res: Response) => {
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
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /admin/print/agents/:id — single agent detail (for showing token on demand)
 */
router.get('/agents/:id', async (req: Request, res: Response) => {
  try {
    const agent = await getAgentById(String(req.params.id));
    if (!agent) throw new NotFoundError('Agent not found.');
    return res.json({
      success: true,
      data: {
        id: String(agent.id),
        name: agent.name,
        printerName: agent.printerName,
        status: computeAgentStatus(agent),
        lastHealthAt: agent.lastHealthAt,
        createdAt: agent.createdAt,
        revokedAt: agent.revokedAt,
      },
    });
  } catch (error: any) {
    logger.error('[AdminPrint] Error fetching agent:', error);
    if (error instanceof NotFoundError) throw error;
    return res.status(500).json({ error: error.message });
  }
});

export default router;