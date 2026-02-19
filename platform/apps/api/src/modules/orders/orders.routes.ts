import express from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import {
  listOrders, getOrder, createOrder, updateOrder,
  cancelOrder, getOrderItems, updateStatus, getStatusHistory,
} from './orders.controller.js';

const router = express.Router();

router.use(authMiddleware);

router.get('/', listOrders);
router.post('/', createOrder);
router.get('/:id', getOrder);
router.patch('/:id', updateOrder);
router.delete('/:id', cancelOrder);
router.get('/:id/items', getOrderItems);
router.patch('/:id/status', updateStatus);
router.get('/:id/history', getStatusHistory);

export default router;
