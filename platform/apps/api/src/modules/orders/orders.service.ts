import { ordersRepository } from './orders.repository.js';
import { logger } from '../../utils/logger.js';
import type { CreateOrderDto } from './dto/create-order.dto.js';
import type { UpdateOrderDto, UpdateStatusDto } from './dto/update-order.dto.js';
import type { OrderQueryDto } from './dto/order-query.dto.js';

function generateOrderNumber(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `ORD-${timestamp}-${random}`;
}

export class OrdersService {
  async listOrders(userId: string, query: OrderQueryDto) {
    return ordersRepository.findAll(userId, query);
  }

  async getOrder(id: string, userId: string) {
    const order = await ordersRepository.findByIdAndUserId(id, userId);
    if (!order) {
      const err: any = new Error('Order not found');
      err.statusCode = 404;
      throw err;
    }
    return order;
  }

  async createOrder(userId: string, dto: CreateOrderDto) {
    const { subtotal, taxAmount } = dto.items.reduce(
      (acc, item) => {
        const lineTotal = item.unitPrice * item.quantity;
        return {
          subtotal: acc.subtotal + lineTotal,
          taxAmount: acc.taxAmount + lineTotal * (item.taxRate ?? 0) / 100,
        };
      },
      { subtotal: 0, taxAmount: 0 },
    );
    const totalAmount = subtotal + taxAmount + (dto.shippingCost ?? 0) - (dto.discountAmount ?? 0);
    const orderNumber = generateOrderNumber();

    const order = await ordersRepository.create(userId, {
      ...dto,
      orderNumber,
      subtotal,
      taxAmount,
      totalAmount,
    });

    await ordersRepository.createItems(order.id, dto.items);
    await ordersRepository.addStatusHistory(order.id, 'pending', userId, 'Order created');
    logger.info(`[Orders] Created order ${orderNumber} for user ${userId}`);
    return order;
  }

  async updateOrder(id: string, userId: string, dto: UpdateOrderDto) {
    const order = await ordersRepository.findByIdAndUserId(id, userId);
    if (!order) {
      const err: any = new Error('Order not found');
      err.statusCode = 404;
      throw err;
    }
    return ordersRepository.update(id, dto);
  }

  async cancelOrder(id: string, userId: string, reason?: string) {
    const order = await ordersRepository.findByIdAndUserId(id, userId);
    if (!order) {
      const err: any = new Error('Order not found');
      err.statusCode = 404;
      throw err;
    }
    if (['delivered', 'refunded'].includes(order.status ?? '')) {
      const err: any = new Error('Cannot cancel order in current status');
      err.statusCode = 400;
      throw err;
    }
    const updated = await ordersRepository.update(id, { status: 'cancelled', cancelReason: reason });
    await ordersRepository.addStatusHistory(id, 'cancelled', userId, reason);
    return updated;
  }

  async getOrderItems(id: string, userId: string) {
    await this.getOrder(id, userId);
    return ordersRepository.findItemsByOrderId(id);
  }

  async updateStatus(id: string, userId: string, dto: UpdateStatusDto) {
    const order = await ordersRepository.findByIdAndUserId(id, userId);
    if (!order) {
      const err: any = new Error('Order not found');
      err.statusCode = 404;
      throw err;
    }
    const updated = await ordersRepository.update(id, { status: dto.status });
    await ordersRepository.addStatusHistory(id, dto.status, userId, dto.comment);
    return updated;
  }

  async getStatusHistory(id: string, userId: string) {
    await this.getOrder(id, userId);
    return ordersRepository.findStatusHistory(id);
  }
}

export const ordersService = new OrdersService();
