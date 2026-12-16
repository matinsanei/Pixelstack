import { ordersRepository } from './orders.repository.js';
// @ts-ignore
import type { IOrder } from './interfaces/order.interface.js';
import { db } from '../../config/drizzle.js';
import { orders, orderItems, orderStatusHistory } from '../../db/schema.js';
import { sql } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import { randomUUID } from 'crypto';
import { trackOrder, trackOrderCreated, trackRevenue } from '../../services/metrics.service.js';
import type { CreateOrderDto } from './dto/create-order.dto.js';
import type { UpdateOrderDto, UpdateStatusDto } from './dto/update-order.dto.js';
import type { OrderQueryDto } from './dto/order-query.dto.js';

function generateOrderNumber(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = randomUUID().replace(/-/g, '').substring(0, 8).toUpperCase();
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

  /** @deprecated Direct order creation is deprecated in favor of POST /api/payments/checkout (Saleor SSOT). */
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
    if (!Number.isFinite(totalAmount) || totalAmount < 0) {
      const err: any = new Error('Order total cannot be negative');
      err.statusCode = 400;
      throw err;
    }
    const orderNumber = generateOrderNumber();

const order = await db.transaction(async (tx) => {
  const { RequestContextStore } = await import('../../core/request-context.js');
  const inserted = await tx.insert(orders).values({
    userId,
    orderNumber,
    shopId: RequestContextStore.get().shopId || 'default',
    saleorOrderId: dto.saleorOrderId ?? null,
    shippingAddressId: dto.shippingAddressId ?? null,
    billingAddressId: dto.billingAddressId ?? null,
    currency: dto.currency,
    notes: dto.notes ?? null,
    shippingCost: (dto.shippingCost ?? 0).toString(),
    discountAmount: (dto.discountAmount ?? 0).toString(),
    subtotal: subtotal.toString(),
    taxAmount: taxAmount.toString(),
    totalAmount: totalAmount.toString(),
    metadata: dto.metadata ?? {},
  }).returning();

  const newOrder = inserted[0];
  if (!newOrder) {
    throw new Error("Failed to insert order");
  }

  const itemRows = dto.items.map(item => ({
    orderId: newOrder.id,
    productId: item.productId ?? null,
    variantId: item.variantId ?? null,
    productName: item.productName ?? null,
    variantName: item.variantName ?? null,
    sku: item.sku ?? null,
    quantity: item.quantity,
    unitPrice: item.unitPrice.toString(),
    totalPrice: (item.unitPrice * item.quantity).toString(),
    taxRate: (item.taxRate ?? 0).toString(),
    discountAmount: (item.discountAmount ?? 0).toString(),
    metadata: item.metadata ?? {},
  }));

  await tx.insert(orderItems).values(itemRows);

  await tx.insert(orderStatusHistory).values({
    orderId: newOrder.id,
    status: 'pending',
    changedBy: userId,
    comment: 'Order created'
  });

  return newOrder;
});


    logger.info(`[Orders] Created order ${orderNumber} for user ${userId}`);

    // Emit business metrics
    trackOrder('pending');
    trackOrderCreated();
    trackRevenue(Math.round(totalAmount * 100), dto.currency ?? 'IRR');

    return order;
  }

  async updateOrder(id: string, userId: string, dto: UpdateOrderDto) {
    const order = await ordersRepository.findByIdAndUserId(id, userId);
    if (!order) {
      const err: any = new Error('Order not found');
      err.statusCode = 404;
      throw err;
    }
    // Defense-in-depth: only forward non-authoritative customer fields
    const safeUpdate: UpdateOrderDto = {};
    if (dto.notes !== undefined) safeUpdate.notes = dto.notes;
    if (dto.metadata !== undefined) safeUpdate.metadata = dto.metadata;
    return ordersRepository.update(id, safeUpdate);
  }

  async cancelOrder(id: string, userId: string, reason?: string) {
    return await db.transaction(async (tx) => {
      // Lock order row to prevent concurrent cancel
      const lockResult = await tx.execute(
        sql`SELECT * FROM orders WHERE id = ${id}::uuid AND user_id = ${userId}::uuid FOR UPDATE`
      );
      const order = lockResult.rows[0] as any;

      if (!order) {
        const err: any = new Error('Order not found');
        err.statusCode = 404;
        throw err;
      }
      if (['delivered', 'refunded', 'cancelled'].includes(order.status ?? '')) {
        const err: any = new Error(`Cannot cancel order in status: ${order.status}`);
        err.statusCode = 400;
        throw err;
      }

      await tx.execute(sql`UPDATE orders SET status = 'cancelled', cancel_reason = ${reason || null}, updated_at = NOW() WHERE id = ${id}::uuid`);
      await tx.execute(sql`INSERT INTO order_status_history (order_id, status, changed_by, comment) VALUES (${id}::uuid, 'cancelled', ${userId}::uuid, ${reason || 'Cancelled by user'})`);

      logger.info(`[Orders] Cancelled order ${id} by user ${userId}`);
      return { ...order, status: 'cancelled' };
    });
  }

  async getOrderItems(id: string, userId: string) {
    await this.getOrder(id, userId);
    return ordersRepository.findItemsByOrderId(id);
  }

  async updateStatus(
    id: string,
    userId: string,
    dto: UpdateStatusDto,
    options?: { isPlatformAdmin?: boolean },
  ) {
    const order = await ordersRepository.findById(id);
    if (!order) {
      const err: any = new Error('Order not found');
      err.statusCode = 404;
      throw err;
    }

    if (!options?.isPlatformAdmin) {
      const { RequestContextStore } = await import('../../core/request-context.js');
      const currentShopId = RequestContextStore.get().shopId || 'default';
      if ((order.shopId || 'default') !== currentShopId) {
        const err: any = new Error('Order not found');
        err.statusCode = 404;
        throw err;
      }
    }

    // State machine: only allow valid transitions
    const VALID_TRANSITIONS: Record<string, string[]> = {
      pending: ['confirmed', 'cancelled'],
      confirmed: ['processing', 'cancelled'],
      processing: ['shipped', 'cancelled'],
      shipped: ['delivered', 'returned'],
      delivered: ['returned'],
      cancelled: [],
      returned: [],
    };

    const currentStatus = String(order.status || 'pending');
    const allowed = VALID_TRANSITIONS[currentStatus] || [];
    if (!allowed.includes(dto.status)) {
      const err: any = new Error(`Cannot transition from '${currentStatus}' to '${dto.status}'. Allowed: ${allowed.join(', ') || 'none'}`);
      err.statusCode = 400;
      throw err;
    }

    const updated = await ordersRepository.updateStatusWithHistory(
      id,
      dto.status,
      userId,
      dto.comment,
      currentStatus,
    );
    if (!updated) {
      const err: any = new Error(
        `Order status changed concurrently; cannot transition from '${currentStatus}' to '${dto.status}'.`,
      );
      err.statusCode = 409;
      throw err;
    }
    if (dto.status === 'delivered') {
      trackOrder('delivered');
    }
    return updated;
  }

  async getStatusHistory(id: string, userId: string) {
    await this.getOrder(id, userId);
    return ordersRepository.findStatusHistory(id);
  }
}

export const ordersService = new OrdersService();
