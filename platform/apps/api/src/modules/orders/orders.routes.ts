import express from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { shopAdminMiddleware } from '../../middlewares/shopAdmin.middleware.js';
import { RateLimiter } from '../../middleware/rate-limiter.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { UpdateOrderSchema, UpdateStatusSchema } from './dto/update-order.dto.js';
import {
  listOrders, getOrder, createOrder, updateOrder,
  cancelOrder, getOrderItems, updateStatus, getStatusHistory,
} from './orders.controller.js';

const router = express.Router();
const limiter = new RateLimiter({ windowMs: 60_000, max: 100 });

router.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date() }));

router.use(authMiddleware);
router.use(limiter.middleware());

router.get('/', listOrders);
router.post('/', createOrder);
router.get('/:id', getOrder);
router.patch('/:id', validateBody(UpdateOrderSchema), updateOrder);
router.delete('/:id', cancelOrder);
router.get('/:id/items', getOrderItems);
router.patch('/:id/status', shopAdminMiddleware, validateBody(UpdateStatusSchema), updateStatus);
router.get('/:id/history', getStatusHistory);

export default router;
