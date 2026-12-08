import { Request, Response, NextFunction } from 'express';
import { ordersService } from './orders.service.js';
import { CreateOrderSchema, type OrderItemDto } from './dto/create-order.dto.js';
import { UpdateOrderSchema, UpdateStatusSchema } from './dto/update-order.dto.js';
import { OrderQuerySchema } from './dto/order-query.dto.js';
import { z } from 'zod';

void (0 as unknown as OrderItemDto); // type-reference to keep OrderItemDto in scope

// Define schema for cancel order
const CancelOrderSchema = z.object({
  reason: z.string().optional(),
});

//  All handlers now explicitly return Promise<void>
export const listOrders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const query = OrderQuerySchema.parse(req.query);
    const result = await ordersService.listOrders(userId, query);
    res.status(200).json({
      success: true,
      ...result,
      limit: query.limit,
      offset: query.offset,
    });
  } catch (error) {
    next(error);
  }
};

export const getOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const data = await ordersService.getOrder(req.params.id as string, userId);
    let items: any[] = [];
    try {
      items = await ordersService.getOrderItems(req.params.id as string, userId);
    } catch {}
    res.status(200).json({ success: true, data: { ...data, items } });
  } catch (error) {
    next(error);
  }
};

export const createOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = CreateOrderSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues,
      });
      return;
    }

    const data = await ordersService.createOrder(userId, parsed.data);
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const updateOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = UpdateOrderSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues,
      });
      return;
    }

    const data = await ordersService.updateOrder(req.params.id as string, userId, parsed.data);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const cancelOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = CancelOrderSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues,
      });
      return;
    }

    const data = await ordersService.cancelOrder(req.params.id as string, userId, parsed.data.reason);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getOrderItems = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const data = await ordersService.getOrderItems(req.params.id as string, userId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const updateStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = UpdateStatusSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues,
      });
      return;
    }

    const data = await ordersService.updateStatus(req.params.id as string, userId, parsed.data);
    res.status(200).json({ success: true, data });
  } catch (error) {    next(error);
  }
};

export const getStatusHistory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const data = await ordersService.getStatusHistory(req.params.id as string, userId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};
