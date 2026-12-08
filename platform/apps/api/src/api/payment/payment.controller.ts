// src/api/payment/payment.controller.ts
// Thin controllers for the small payment endpoints.
// The heavy checkout / callback flows live in their own modules.

import { Request, Response } from 'express';
import { paymentService } from '../../services/payment/payment.service.js';
import { logger } from '../../utils/logger.js';
import { safeErrorMessage } from './payment.constants.js';

export async function listGateways(req: Request, res: Response): Promise<void> {
  try {
    const currency = req.query.currency as string | undefined;
    const gateways = await paymentService.getAvailableGateways(currency);
    res.json({ success: true, data: gateways });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error listing gateways:', error);
    res.status(500).json({ error: safeErrorMessage(error) });
  }
}

export async function initiatePaymentHandler(req: Request, res: Response): Promise<void> {
  try {
    const { orderId, gatewayId } = req.body as { orderId?: string; gatewayId?: string };
    if (!orderId || !gatewayId) {
      res.status(400).json({ error: 'orderId and gatewayId are required' });
      return;
    }
    const userId = (req as any).user?.userId as string | undefined;
    if (!userId) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    // T-01 IDOR guard — ensure the order belongs to the caller before creating a gateway intent
    const { db } = await import('../../config/drizzle.js');
    const { sql } = await import('drizzle-orm');
    const ownerCheck = await db.execute(sql`
      SELECT id FROM orders WHERE id = ${orderId}::uuid AND user_id = ${userId}::uuid LIMIT 1
    `);
    if (ownerCheck.rows.length === 0) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const result = await paymentService.initiatePayment(orderId, gatewayId);
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error initiating payment:', error);
    res.status(400).json({ error: safeErrorMessage(error) });
  }
}

export async function handleRedirect(req: Request, res: Response): Promise<void> {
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
}

export async function getStatus(req: Request, res: Response): Promise<void> {
  try {
    const txId = String(req.params.txId);
    const { paymentService: ps } = await import('../../services/payment/payment.service.js');
    const status = await ps.getTransactionStatus(txId);
    if (!status) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    res.json({ success: true, data: status });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error getting status:', error);
    res.status(500).json({ error: safeErrorMessage(error) });
  }
}
