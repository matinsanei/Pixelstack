import express from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import {
  listOrders, getOrder, createOrder, updateOrder,
  cancelOrder, getOrderItems, updateStatus, getStatusHistory,
} from './orders.controller.js';

const router = express.Router();

const limiter = rateLimit({ windowMs: 60_000, limit: 100 });

// Health check (no auth required)
router.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date() }));

router.use(authMiddleware);
router.use(limiter);

router.get('/', listOrders);
router.post('/', createOrder);
router.get('/:id', getOrder);
router.patch('/:id', updateOrder);
router.delete('/:id', cancelOrder);
router.get('/:id/items', getOrderItems);
router.patch('/:id/status', updateStatus);
router.get('/:id/history', getStatusHistory);

export default router;
