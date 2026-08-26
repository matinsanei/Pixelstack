import { Router, Request, Response } from 'express';
import { pool } from '../../config/drizzle.js';
import { logger } from '../../utils/logger.js';

const router = Router();

// All monetary amounts in this database are Iranian Rials. Legacy rows may
// carry currency='USD' (stamped from a Saleor channel default) while the
// numeric value is still Rial — normalize for display everywhere.
const displayCurrency = (c: string | null | undefined): string => (!c || c === 'USD' ? 'IRR' : c);

/**
 * GET /admin/orders/stats — Order statistics
 */
router.get('/stats', async (_req: Request, res: Response) => {
  try {
    const totalsResult = await pool.query(`
      SELECT
        COUNT(*)::int as total_orders,
        COALESCE(SUM(total_amount)::numeric, 0) as total_revenue,
        COALESCE(SUM(paid_amount)::numeric, 0) as total_paid,
        COALESCE(AVG(total_amount)::numeric, 0) as avg_order_value,
        COUNT(CASE WHEN status = 'delivered' THEN 1 END)::int as delivered,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END)::int as cancelled,
        COUNT(CASE WHEN status = 'refunded' THEN 1 END)::int as refunded,
        COUNT(CASE WHEN payment_status = 'paid' THEN 1 END)::int as fully_paid,
        COUNT(CASE WHEN payment_status = 'unpaid' THEN 1 END)::int as unpaid
      FROM orders
    `);
    const totals = totalsResult.rows[0] || {};

    const byStatusResult = await pool.query(
      `SELECT status, COUNT(*)::int as count FROM orders GROUP BY status ORDER BY count DESC`
    );

    const byPaymentResult = await pool.query(
      `SELECT payment_status as "paymentStatus", COUNT(*)::int as count FROM orders GROUP BY payment_status ORDER BY count DESC`
    );

    res.json({
      success: true,
      data: {
        totalOrders: totals.total_orders || 0,
        totalRevenue: parseFloat(String(totals.total_revenue || '0')),
        totalPaid: parseFloat(String(totals.total_paid || '0')),
        avgOrderValue: parseFloat(String(totals.avg_order_value || '0')),
        delivered: totals.delivered || 0,
        cancelled: totals.cancelled || 0,
        refunded: totals.refunded || 0,
        fullyPaid: totals.fully_paid || 0,
        unpaid: totals.unpaid || 0,
        byStatus: byStatusResult.rows,
        byPaymentStatus: byPaymentResult.rows,
      },
    });
  } catch (error: any) {
    logger.error('[AdminOrders] Error fetching stats:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /admin/orders — List all orders with user info
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10)));
    const status = req.query.status as string | undefined;
    const paymentStatus = req.query.paymentStatus as string | undefined;
    const search = req.query.search as string | undefined;
    const sortBy = (req.query.sortBy as string) || 'created_at';
    const sortOrder = (req.query.sortOrder as string) === 'asc' ? 'ASC' : 'DESC';
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: any[] = [];
    let paramIdx = 1;

    if (status) {
      conditions.push(`o.status = $${paramIdx++}`);
      params.push(status);
    }
    if (paymentStatus) {
      conditions.push(`o.payment_status = $${paramIdx++}`);
      params.push(paymentStatus);
    }
    if (search) {
      conditions.push(`(o.order_number ILIKE $${paramIdx} OR u.email ILIKE $${paramIdx} OR u.first_name ILIKE $${paramIdx} OR u.last_name ILIKE $${paramIdx})`);
      params.push(`%${search}%`);
      paramIdx++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const allowedSort = ['created_at', 'total_amount', 'status', 'payment_status', 'order_number'];
    const safeSort = allowedSort.includes(sortBy) ? `o.${sortBy}` : 'o.created_at';

    const countResult = await pool.query(
      `SELECT COUNT(*)::int as total FROM orders o LEFT JOIN users u ON u.id = o.user_id ${whereClause}`,
      params
    );
    const total = countResult.rows[0]?.total || 0;

    const ordersResult = await pool.query(
      `SELECT
        o.id, o.order_number, o.client_reference_id, o.saleor_order_id, o.status, o.payment_status,
        o.subtotal, o.tax_amount, o.shipping_cost, o.discount_amount, o.total_amount, o.paid_amount,
        o.currency, o.tracking_number, o.estimated_delivery, o.delivered_at,
        o.cancelled_at, o.cancel_reason, o.notes, o.created_at, o.updated_at,
        u.id as user_id, u.email as user_email, u.first_name as user_first_name,
        u.last_name as user_last_name, u.phone as user_phone,
        (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) as item_count
      FROM orders o
      LEFT JOIN users u ON u.id = o.user_id
      ${whereClause}
      ORDER BY ${safeSort} ${sortOrder}
      LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    const enrichedOrders = ordersResult.rows.map((row: any) => ({
      id: String(row.id),
      orderNumber: row.order_number,
      clientReferenceId: row.client_reference_id,
      saleorOrderId: row.saleor_order_id,
      status: row.status,
      paymentStatus: row.payment_status,
      subtotal: parseFloat(String(row.subtotal || '0')),
      taxAmount: parseFloat(String(row.tax_amount || '0')),
      shippingCost: parseFloat(String(row.shipping_cost || '0')),
      discountAmount: parseFloat(String(row.discount_amount || '0')),
      totalAmount: parseFloat(String(row.total_amount || '0')),
      paidAmount: parseFloat(String(row.paid_amount || '0')),
      currency: displayCurrency(row.currency),
      trackingNumber: row.tracking_number,
      estimatedDelivery: row.estimated_delivery,
      deliveredAt: row.delivered_at,
      cancelledAt: row.cancelled_at,
      cancelReason: row.cancel_reason,
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      user: row.user_id ? {
        id: String(row.user_id),
        email: row.user_email,
        firstName: row.user_first_name,
        lastName: row.user_last_name,
        phone: row.user_phone,
      } : null,
      itemCount: row.item_count || 0,
    }));

    res.json({
      success: true,
      data: enrichedOrders,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    logger.error('[AdminOrders] Error listing orders:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /admin/orders/:id — Single order detail
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const orderId = req.params.id;

    const orderResult = await pool.query(
      `SELECT o.*,
        u.id as user_id, u.email as user_email, u.first_name as user_first_name,
        u.last_name as user_last_name, u.phone as user_phone, u.role as user_role,
        sa.full_name as ship_name, sa.phone as ship_phone,
        sa.country as ship_country, sa.province as ship_province,
        sa.city as ship_city, sa.district as ship_district,
        sa.postal_code as ship_postal_code,
        sa.address_line1 as ship_address1, sa.address_line2 as ship_address2,
        sa.notes as ship_notes
      FROM orders o
      LEFT JOIN users u ON u.id = o.user_id
      LEFT JOIN addresses sa ON sa.id = o.shipping_address_id
      WHERE o.id = $1`,
      [orderId]
    );

    if (orderResult.rows.length === 0) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    const row = orderResult.rows[0];

    const [itemsResult, historyResult, paymentsResult] = await Promise.all([
      pool.query(`SELECT * FROM order_items WHERE order_id = $1`, [orderId]),
      pool.query(`
        SELECT os.id, os.status, os.comment, os.changed_by, os.created_at,
          COALESCE(u.first_name || ' ' || u.last_name, u.email) as changed_by_name
        FROM order_status_history os
        LEFT JOIN users u ON u.id = os.changed_by
        WHERE os.order_id = $1
        ORDER BY os.created_at ASC
      `, [orderId]),
      pool.query(`
        SELECT pt.id, pt.gateway_tx_id, pt.amount, pt.currency, pt.status,
          pt.paid_at, pt.error_message, pt.created_at,
          pg.name as gateway_name, pg.slug as gateway_slug
        FROM payment_transactions pt
        LEFT JOIN payment_gateways pg ON pg.id = pt.gateway_id
        WHERE pt.order_id = $1
        ORDER BY pt.created_at ASC
      `, [orderId]),
    ]);

    res.json({
      success: true,
      data: {
        id: String(row.id),
        orderNumber: row.order_number,
        clientReferenceId: row.client_reference_id,
        status: row.status,
        paymentStatus: row.payment_status,
        saleorOrderId: row.saleor_order_id,
        subtotal: parseFloat(String(row.subtotal || '0')),
        taxAmount: parseFloat(String(row.tax_amount || '0')),
        shippingCost: parseFloat(String(row.shipping_cost || '0')),
        discountAmount: parseFloat(String(row.discount_amount || '0')),
        totalAmount: parseFloat(String(row.total_amount || '0')),
        paidAmount: parseFloat(String(row.paid_amount || '0')),
        currency: displayCurrency(row.currency),
        trackingNumber: row.tracking_number,
        estimatedDelivery: row.estimated_delivery,
        deliveredAt: row.delivered_at,
        cancelledAt: row.cancelled_at,
        cancelReason: row.cancel_reason,
        notes: row.notes,
        metadata: row.metadata,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        user: row.user_id ? {
          id: String(row.user_id),
          email: row.user_email,
          firstName: row.user_first_name,
          lastName: row.user_last_name,
          phone: row.user_phone,
          role: row.user_role,
        } : null,
        shippingAddress: row.ship_name ? {
          fullName: row.ship_name,
          phone: row.ship_phone,
          country: row.ship_country,
          province: row.ship_province,
          city: row.ship_city,
          district: row.ship_district,
          postalCode: row.ship_postal_code,
          addressLine1: row.ship_address1,
          addressLine2: row.ship_address2,
          notes: row.ship_notes,
        } : null,
        items: itemsResult.rows.map((item: any) => ({
          id: String(item.id),
          productId: item.product_id,
          variantId: item.variant_id,
          productName: item.product_name,
          variantName: item.variant_name,
          sku: item.sku,
          quantity: parseInt(String(item.quantity), 10),
          unitPrice: parseFloat(String(item.unit_price || '0')),
          totalPrice: parseFloat(String(item.total_price || '0')),
          taxRate: parseFloat(String(item.tax_rate || '0')),
          discountAmount: parseFloat(String(item.discount_amount || '0')),
        })),
        statusHistory: historyResult.rows.map((h: any) => ({
          id: String(h.id),
          status: h.status,
          comment: h.comment,
          changedBy: h.changed_by_name || 'System',
          createdAt: h.created_at,
        })),
        payments: paymentsResult.rows.map((p: any) => ({
          id: String(p.id),
          gatewayTxId: p.gateway_tx_id,
          amount: parseFloat(String(p.amount || '0')),
          currency: displayCurrency(p.currency),
          status: p.status,
          paidAt: p.paid_at,
          errorMessage: p.error_message,
          gatewayName: p.gateway_name,
          gatewaySlug: p.gateway_slug,
          createdAt: p.created_at,
        })),
      },
    });
  } catch (error: any) {
    logger.error('[AdminOrders] Error fetching order detail:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
