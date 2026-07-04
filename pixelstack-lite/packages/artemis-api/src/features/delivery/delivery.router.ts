import { Router, type Request, type Response } from 'express';
import { getComponentPayload } from './delivery.service.js';
import { logger } from '../../config/logger.js';

export const deliveryRouter: Router = Router();

deliveryRouter.get('/component/:componentId', async (req: Request, res: Response) => {
  const { componentId } = req.params;
  const { referenceId } = req.query;
  const refStr = referenceId as string | undefined;

  logger.info({ componentId, refStr }, 'Delivery request received');

  try {
    const payload = await getComponentPayload(componentId, refStr);
    
    if (!payload) {
      return res.status(404).json({ error: `Component not found: ${componentId}` });
    }

    return res.json(payload);
  } catch (error: any) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    logger.error({ componentId, errorMsg }, 'Error in delivery router');
    return res.status(500).json({ error: 'Internal server error', details: errorMsg });
  }
});
