import { db } from '../../config/drizzle.js';
import { orders, orderItems, orderStatusHistory } from '../../db/schema.js';
import { eq, and, desc, sql } from 'drizzle-orm';
import type { CreateOrderDto } from './dto/create-order.dto.js';
import type { UpdateOrderDto, UpdateStatusDto } from './dto/update-order.dto.js';
import type { OrderQueryDto } from './dto/order-query.dto.js';

export interface AdminUpdateOrderFields {
  status?: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';
  paymentStatus?: 'unpaid' | 'paid' | 'partially_paid' | 'refunded';
  trackingNumber?: string;
  estimatedDelivery?: string;
  notes?: string;
  cancelReason?: string;
  metadata?: Record<string, unknown>;
}

export class OrdersRepository {
  async findAll(userId: string, query: OrderQueryDto) {
    const conditions = [eq(orders.userId, userId)];
    if (query.status) conditions.push(eq(orders.status, query.status));
    if (query.paymentStatus) conditions.push(eq(orders.paymentStatus, query.paymentStatus));

    const data = await db.select().from(orders)
      .where(and(...conditions))
      .orderBy(desc(orders.createdAt))
      .limit(query.limit)
      .offset(query.offset);

    const countQuery = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(orders)
      .where(and(...conditions));

    const total = countQuery[0]?.count ?? 0;

    return { data, total };

  }

  async findById(id: string) {
    const result = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    return result[0] ?? null;
  }

  async findByIdAndUserId(id: string, userId: string) {
    const result = await db.select().from(orders)
      .where(and(eq(orders.id, id), eq(orders.userId, userId)))
      .limit(1);
    return result[0] ?? null;
  }

  async create(userId: string, data: Omit<CreateOrderDto, 'items'> & { orderNumber: string; subtotal: number; taxAmount: number; totalAmount: number }) {
    const { RequestContextStore } = await import('../../core/request-context.js');
    const result = await db.insert(orders).values({
      userId,
      orderNumber: data.orderNumber,
      shopId: RequestContextStore.get().shopId || 'default',
      saleorOrderId: data.saleorOrderId ?? null,
      shippingAddressId: data.shippingAddressId ?? null,
      billingAddressId: data.billingAddressId ?? null,
      currency: data.currency,
      notes: data.notes ?? null,
      shippingCost: data.shippingCost?.toString() ?? '0',
      discountAmount: data.discountAmount?.toString() ?? '0',
      subtotal: data.subtotal.toString(),
      taxAmount: data.taxAmount.toString(),
      totalAmount: data.totalAmount.toString(),
      metadata: data.metadata ?? {},
    }).returning();
    return result[0];
  }

  async createItems(orderId: string, items: CreateOrderDto['items']) {
    const rows = items.map(item => ({
      orderId,
      productId: item.productId ?? null,
      variantId: item.variantId ?? null,
      productName: item.productName ?? null,
      variantName: item.variantName ?? null,
      sku: item.sku ?? null,
      quantity: item.quantity,
      unitPrice: item.unitPrice.toString(),
      totalPrice: (item.unitPrice * item.quantity).toString(),
      taxRate: item.taxRate?.toString() ?? '0',
      discountAmount: item.discountAmount?.toString() ?? '0',
      metadata: item.metadata ?? {},
    }));
    return db.insert(orderItems).values(rows).returning();
  }

  async update(id: string, data: UpdateOrderDto | AdminUpdateOrderFields) {
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (data.notes !== undefined) updateData.notes = data.notes;
    if (data.metadata !== undefined) updateData.metadata = data.metadata;
    if ('status' in data && data.status !== undefined) {
      updateData.status = data.status;
      if (data.status === 'cancelled') updateData.cancelledAt = new Date();
      if (data.status === 'delivered') updateData.deliveredAt = new Date();
    }
    if ('paymentStatus' in data && data.paymentStatus !== undefined) {
      updateData.paymentStatus = data.paymentStatus;
    }
    if ('trackingNumber' in data && data.trackingNumber !== undefined) {
      updateData.trackingNumber = data.trackingNumber;
    }
    if ('estimatedDelivery' in data && data.estimatedDelivery !== undefined) {
      updateData.estimatedDelivery = new Date(data.estimatedDelivery);
    }
    if ('cancelReason' in data && data.cancelReason !== undefined) {
      updateData.cancelReason = data.cancelReason;
    }
    const result = await db.update(orders).set(updateData).where(eq(orders.id, id)).returning();
    return result[0] ?? null;
  }

  async findItemsByOrderId(orderId: string) {
    return db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  }

  async addStatusHistory(orderId: string, status: string, changedBy: string, comment?: string) {
    const result = await db.insert(orderStatusHistory).values({ orderId, status, changedBy, comment: comment ?? null }).returning();
    return result[0];
  }

  async updateStatusWithHistory(
    id: string,
    status: UpdateStatusDto['status'],
    changedBy: string,
    comment?: string,
    expectedStatus?: string,
  ) {
    return db.transaction(async (tx) => {
      const updateData: any = { status, updatedAt: new Date() };
      if (status === 'cancelled') updateData.cancelledAt = new Date();
      if (status === 'delivered') updateData.deliveredAt = new Date();
      const predicate = expectedStatus
        ? and(eq(orders.id, id), sql`${orders.status} = ${expectedStatus}`)
        : eq(orders.id, id);
      const [updated] = await tx.update(orders).set(updateData).where(predicate).returning();
      if (!updated) return null;
      await tx.insert(orderStatusHistory).values({ orderId: id, shopId: updated.shopId, status, changedBy, comment: comment ?? null });
      return updated;
    });
  }

  async findStatusHistory(orderId: string) {
    return db.select().from(orderStatusHistory)
      .where(eq(orderStatusHistory.orderId, orderId))
      .orderBy(desc(orderStatusHistory.createdAt));
  }
}

export const ordersRepository = new OrdersRepository();
