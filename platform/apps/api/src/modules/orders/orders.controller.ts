import { Request, Response, NextFunction } from 'express';
import { ordersService } from './orders.service.js';
import { CreateOrderSchema } from './dto/create-order.dto.js';
import { UpdateOrderSchema, UpdateStatusSchema } from './dto/update-order.dto.js';
import { OrderQuerySchema } from './dto/order-query.dto.js';

export const listOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const query = OrderQuerySchema.parse(req.query);
    const result = await ordersService.listOrders(userId, query);
    res.status(200).json({ success: true, ...result, limit: query.limit, offset: query.offset });
  } catch (error) { next(error); }
};

export const getOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const data = await ordersService.getOrder(req.params.id, userId);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const createOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = CreateOrderSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.errors });
    const data = await ordersService.createOrder(userId, parsed.data);
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
};

export const updateOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = UpdateOrderSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.errors });
    const data = await ordersService.updateOrder(req.params.id, userId, parsed.data);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const cancelOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const { reason } = req.body;
    const data = await ordersService.cancelOrder(req.params.id, userId, reason);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const getOrderItems = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const data = await ordersService.getOrderItems(req.params.id, userId);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const updateStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = UpdateStatusSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.errors });
    const data = await ordersService.updateStatus(req.params.id, userId, parsed.data);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const getStatusHistory = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const data = await ordersService.getStatusHistory(req.params.id, userId);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};
