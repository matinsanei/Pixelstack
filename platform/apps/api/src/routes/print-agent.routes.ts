import { Router, Request, Response } from 'express';
import {
  ackAgentTest,
  assertValidToken,
  claimUnprintedOrders,
  extractPrintToken,
  getInvoiceData,
  pendingAgentTest,
  recordAgentHealth,
} from '../services/print-agent.service.js';
import { logger } from '../utils/logger.js';

declare global {
  namespace Express {
    interface Request {
      printAgent?: {
        id: string;
        name: string;
      };
    }
  }
}

const router = Router();

/**
 * Resolve + validate the printer token for every agent request.
 */
async function resolveAgent(req: Request, _res: Response, next: any) {
  try {
    const raw = extractPrintToken(req.header('x-print-token'), req.query.token);
    const agent = await assertValidToken(raw);
    req.printAgent = agent;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/admin/print-queue
 * Protected by PRINT_TOKEN / printer-agent token.
 * Claims paid orders whose invoice is not yet printed, marks them PRINTED
 * atomically, and returns full invoice data (order + items + customer + addresses).
 */
router.get('/print-queue', resolveAgent, async (req: Request, res: Response) => {
  try {
    const limit = Math.min(
      50,
      Math.max(1, parseInt(String(req.query.limit || '10'), 10)),
    );

    // If the admin requested a test print for this agent, deliver that instead
    // of claiming real orders — the agent prints a sample page and acks via health.
    if (req.printAgent && req.printAgent.id !== 'master') {
      const pendingTest = await pendingAgentTest(req.printAgent.id);
      if (pendingTest) {
        logger.info(
          `[PrintAgent] Agent "${req.printAgent.name}" has a pending test print — delivering test job`,
        );
        return res.json({
          success: true,
          count: 0,
          testPrint: true,
          data: [],
        });
      }
    }

    const claimedIds = await claimUnprintedOrders(limit);
    const invoices: any[] = [];
    for (const orderId of claimedIds) {
      const data = await getInvoiceData(orderId);
      if (data) invoices.push(data);
    }

    logger.info(
      `[PrintAgent] Agent "${req.printAgent?.name}" claimed ${invoices.length} invoice(s) for printing`,
    );

    res.json({
      success: true,
      count: invoices.length,
      testPrint: false,
      data: invoices,
    });
    return;
  } catch (error: any) {
    logger.error('[PrintAgent] Error fetching print queue:', error);
    res.status(500).json({ error: error.message });
    return;
  }
});

/**
 * GET /api/admin/print-queue/verify
 * Lets the CLI validate its token + endpoint before entering the run loop.
 */
router.get('/print-queue/verify', resolveAgent, async (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      valid: true,
      serverTime: new Date().toISOString(),
      agentName: _req.printAgent?.name ?? null,
    },
  });
});

/**
 * POST /api/admin/print-queue/health
 * Agent heartbeat — reported by the CLI every 60s. Also carries the selected
 * printer name and reports the printer's print job state.
 * Body: { printerName?: string, printerStatus?: 'ready' | 'error' | string, message?: string }
 */
router.post('/print-queue/health', resolveAgent, async (req: Request, res: Response) => {
  try {
    const printerName =
      typeof req.body?.printerName === 'string'
        ? req.body.printerName.slice(0, 200)
        : null;
    const printerStatus =
      typeof req.body?.printerStatus === 'string'
        ? req.body.printerStatus.slice(0, 50)
        : null;
    const rawPrinterNames = Array.isArray(req.body?.printerNames)
      ? req.body.printerNames
          .filter((n: unknown): n is string => typeof n === 'string')
          .map((n: string) => n.slice(0, 200))
          .slice(0, 20)
      : null;
    const testAck = req.body?.testAck === true;
    const agent = req.printAgent!;

    if (agent.id !== 'master') {
      await recordAgentHealth(agent.id, printerName, rawPrinterNames, req.ip ?? null);
      if (testAck) {
        const acked = await ackAgentTest(agent.id);
        if (acked) {
          logger.info(`[PrintAgent] Agent "${agent.name}" acknowledged test print`);
        }
      }
    }

    if (printerStatus && printerStatus !== 'ready') {
      logger.warn(
        `[PrintAgent] Agent "${agent.name}" reports printer issue: ${printerStatus}${req.body?.message ? ` — ${String(req.body.message).slice(0, 200)}` : ''}`,
      );
    }

    res.json({
      success: true,
      data: { receivedAt: new Date().toISOString() },
    });
  } catch (error: any) {
    logger.error('[PrintAgent] Health update failed:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;