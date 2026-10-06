// src/features/delivery/delivery.router.ts
import { Router, type Request, type Response } from 'express';
import { getComponentPayload, sanitizeShopId } from './delivery.service.js';
import { logger } from '../../config/logger.js';
import { componentVaultService } from '../installation/component-vault.service.js';

export const deliveryRouter: Router = Router();

/** Tenant hint: ?shop= wins, x-pixelstack-shop header second. Never required. */
function requestShop(req: Request): string | undefined {
  const q = req.query.shop;
  if (typeof q === 'string' && q.trim()) return q;
  const h = req.headers['x-pixelstack-shop'];
  if (typeof h === 'string' && h.trim()) return h;
  return undefined;
}

deliveryRouter.get('/component/:componentId', async (req: Request, res: Response): Promise<Response> => {
  const { componentId } = req.params;
  const { referenceId } = req.query;
  const refStr = referenceId as string | undefined;
  const shopId = requestShop(req);

  logger.info({ componentId, refStr, shopId }, '📥 Delivery request received');

  try {
    // مستقیماً payload را بگیر (بدون کش برای دیباگ)
    const payload = await getComponentPayload(componentId, refStr, shopId);
    
    if (!payload) {
      logger.warn({ componentId }, '❌ No payload returned (component not found in vault)');
      return res.status(404).json({ error: `Component not found: ${componentId}` });
    }

    logger.info({ componentId, codeLength: payload.code.length, hasProps: !!payload.props }, '✅ Payload retrieved successfully');
    return res.json(payload);
  } catch (error: any) {
    // لاگ دقیق خطا
    const errorMsg = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;
    logger.error({ componentId, errorMsg, errorStack }, '❌ Unexpected error in delivery router');
    return res.status(500).json({ error: 'Internal server error', details: errorMsg });
  }
});

/**
 * Endpoint for fetching ONLY the component manifest.
 * Used by ArtemisComponentHost for dependency preloading.
 */
deliveryRouter.get('/component/:componentId/manifest', async (req: Request, res: Response) => {
  const { componentId } = req.params;
  try {
     // Namespaced manifest first, global fallback (mirrors payload lookup).
     const shop = sanitizeShopId(requestShop(req));
     let vaultData = shop
       ? await componentVaultService.retrieve(`${shop}--${componentId}`)
       : null;
     vaultData = vaultData || await componentVaultService.retrieve(componentId);
     if (!vaultData || !vaultData.manifest) {
        return res.status(404).json({ error: 'Manifest not found' });
     }
     return res.json(vaultData.manifest);
  } catch (err) {
     return res.status(500).json({ error: 'Internal server error' });
  }
});