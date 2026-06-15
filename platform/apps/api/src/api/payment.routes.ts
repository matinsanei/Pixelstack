import { Router, Request, Response } from 'express';
import { paymentService } from '../services/payment/payment.service.js';
import { logger } from '../utils/logger.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const router = Router();

/**
 * GET /payments/gateways — List available payment gateways
 */
router.get('/gateways', async (req: Request, res: Response) => {
  try {
    const currency = req.query.currency as string | undefined;
    const gateways = await paymentService.getAvailableGateways(currency);
    res.json({ success: true, data: gateways });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error listing gateways:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /payments/initiate — Start a payment for an order
 */
router.post('/initiate', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { orderId, gatewayId } = req.body as { orderId?: string; gatewayId?: string };
    if (!orderId || !gatewayId) {
      res.status(400).json({ error: 'orderId and gatewayId are required' });
      return;
    }

    const result = await paymentService.initiatePayment(orderId, gatewayId);
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error initiating payment:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * GET /payments/redirect/:txId — User redirect after gateway payment
 */
router.get('/redirect/:txId', async (req: Request, res: Response) => {
  try {
    const txId = String(req.params.txId);
    const gatewaySlug = String(req.query.gateway || '');
    const callbackData = req.query as Record<string, string>;

    if (!gatewaySlug) {
      const status = await paymentService.getTransactionStatus(txId);
      if (!status) {
        res.redirect('/payment/failed?reason=transaction_not_found');
        return;
      }
      const result = await paymentService.handleCallback(status.gatewaySlug, txId, callbackData);
      res.redirect(result.status === 'success' ? `/payment/success?txId=${txId}` : `/payment/failed?txId=${txId}`);
      return;
    }

    const result = await paymentService.handleCallback(gatewaySlug, txId, callbackData);
    res.redirect(result.status === 'success' ? `/payment/success?txId=${txId}` : `/payment/failed?txId=${txId}`);
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in redirect handler:', error);
    res.redirect('/payment/failed?reason=verification_error');
  }
});

/**
 * POST /payments/callback/:gatewaySlug — Gateway callback (server-side verification)
 */
router.post('/callback/:gatewaySlug', async (req: Request, res: Response) => {
  try {
    const gatewaySlug = String(req.params.gatewaySlug);
    const txId = String(req.body.txId || req.query.txId || '');

    if (!txId) {
      res.status(400).json({ error: 'txId is required' });
      return;
    }

    const result = await paymentService.handleCallback(gatewaySlug, txId, req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in callback handler:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * POST /payments/webhook/:gatewaySlug — Webhook from gateway
 */
router.post('/webhook/:gatewaySlug', async (req: Request, res: Response) => {
  try {
    const gatewaySlug = String(req.params.gatewaySlug);

    const result = await paymentService.handleWebhook(
      gatewaySlug,
      req.headers as Record<string, string>,
      req.body
    );
    res.json({ success: true, processed: result.processed });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in webhook handler:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * GET /payments/status/:txId — Check transaction status
 */
router.get('/status/:txId', authMiddleware, async (req: Request, res: Response) => {
  try {
    const txId = String(req.params.txId);
    const status = await paymentService.getTransactionStatus(txId);
    if (!status) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    res.json({ success: true, data: status });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error getting status:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
