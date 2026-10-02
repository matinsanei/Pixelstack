import { randomBytes, timingSafeEqual } from 'crypto';
import { sql } from 'drizzle-orm';
import { db } from '../config/drizzle.js';
import { logger } from '../utils/logger.js';
import { NotFoundError, UnauthorizedError } from '../utils/ApiError.js';

export interface PrinterAgentRow {
  id: string;
  name: string;
  token: string;
  printerName: string | null;
  printers: string[];
  status: string;
  lastHealthAt: Date | string | null;
  lastSeenIp: string | null;
  createdAt: Date | string;
  revokedAt: Date | string | null;
  testRequestedAt: Date | string | null;
  testAckAt: Date | string | null;
}

const ONLINE_WINDOW_MS = 90_000; // 1.5 min → agent pings every 60s

/**
 * Map a raw pg row (snake_case column names) into the camelCase PrinterAgentRow
 * shape used by computeAgentStatus / the admin API. db.execute() returns rows
 * verbatim from the driver, so columns arrive as printer_name, last_health_at,
 * etc. — without this the status would always resolve to 'offline' and the
 * camelCase fields would be dropped from the JSON response.
 */
export function mapAgentRow(row: any): PrinterAgentRow {
  if (!row) return row;
  return {
    id: String(row.id),
    name: row.name,
    token: row.token,
    printerName: row.printer_name ?? null,
    printers: Array.isArray(row.printers) ? row.printers : [],
    status: row.status ?? 'offline',
    lastHealthAt: row.last_health_at ?? null,
    lastSeenIp: row.last_seen_ip ?? null,
    createdAt: row.created_at,
    revokedAt: row.revoked_at ?? null,
    testRequestedAt: row.test_requested_at ?? null,
    testAckAt: row.test_ack_at ?? null,
  };
}

export function generateAgentToken(): string {
  return `pa_${randomBytes(32).toString('hex')}`;
}

export function safeTokenCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Resolve the raw token from a request: `x-print-token` header or `?token=` query.
 */
export function extractPrintToken(header: string | undefined, queryToken: unknown): string {
  if (header) return header.trim();
  if (typeof queryToken === 'string' && queryToken.length > 0) return queryToken.trim();
  return '';
}

export async function createAgent(name: string): Promise<PrinterAgentRow> {
  const token = generateAgentToken();
  const result = await db.execute(
    sql`INSERT INTO printer_agents (name, token)
        VALUES (${name}, ${token})
        RETURNING id, name, token, printer_name, printers, status, last_health_at, last_seen_ip, created_at, revoked_at, test_requested_at, test_ack_at`,
  );
  return mapAgentRow(result.rows[0]);
}

export async function listAgents(includeRevoked = false): Promise<PrinterAgentRow[]> {
  const where = includeRevoked ? sql`` : sql`WHERE revoked_at IS NULL`;
  const result = await db.execute(
    sql`SELECT id, name, token, printer_name, printers, status, last_health_at, last_seen_ip, created_at, revoked_at, test_requested_at, test_ack_at
        FROM printer_agents ${where}
        ORDER BY created_at ASC`,
  );
  return result.rows.map(mapAgentRow);
}

export async function getAgentById(id: string): Promise<PrinterAgentRow | null> {
  const result = await db.execute(
    sql`SELECT id, name, token, printer_name, printers, status, last_health_at, last_seen_ip, created_at, revoked_at, test_requested_at, test_ack_at
        FROM printer_agents WHERE id = ${id}::uuid`,
  );
  return result.rows[0] ? mapAgentRow(result.rows[0]) : null;
}

export async function revokeAgent(id: string): Promise<boolean> {
  const result = await db.execute(
    sql`UPDATE printer_agents SET revoked_at = NOW() WHERE id = ${id}::uuid AND revoked_at IS NULL`,
  );
  return (result.rowCount ?? 0) > 0;
}

export async function deleteAgent(id: string): Promise<boolean> {
  const result = await db.execute(
    sql`DELETE FROM printer_agents WHERE id = ${id}::uuid`,
  );
  return (result.rowCount ?? 0) > 0;
}

export async function regenerateAgentToken(id: string): Promise<string> {
  const token = generateAgentToken();
  const result = await db.execute(
    sql`UPDATE printer_agents
        SET token = ${token}, revoked_at = NULL, status = 'offline'
        WHERE id = ${id}::uuid
        RETURNING token`,
  );
  if (result.rows.length === 0) {
    throw new NotFoundError('Agent not found.');
  }
  return token;
}

/**
 * Validate a raw token against the active printer_agents.
 * Optionally also accepts a globally-configured PRINT_TOKEN from env.
 */
export async function findAgentByToken(raw: string): Promise<PrinterAgentRow | null> {
  if (!raw) return null;
  // Fleet: per-shop master token override, then legacy global env.
  const { logisticsConfig } = await import('../config/shop-settings.js');
  const shopToken = logisticsConfig().printToken || process.env.PRINT_TOKEN;
  if (shopToken && safeTokenCompare(raw, shopToken)) {
    return {
      id: 'master',
      name: 'master',
      token: raw,
      printerName: null,
      printers: [],
      status: 'online',
      lastHealthAt: null,
      lastSeenIp: null,
      createdAt: new Date(),
      revokedAt: null,
      testRequestedAt: null,
      testAckAt: null,
    } as PrinterAgentRow;
  }
  const result = await db.execute(
    sql`SELECT id, name, token, printer_name, printers, status, last_health_at, last_seen_ip, created_at, revoked_at, test_requested_at, test_ack_at
        FROM printer_agents WHERE revoked_at IS NULL AND token = ${raw}`,
  );
  return result.rows[0] ? mapAgentRow(result.rows[0]) : null;
}

export async function recordAgentHealth(
  agentId: string,
  printerName: string | null,
  printerNames: string[] | null,
  ip: string | null,
): Promise<void> {
  const printersJson =
    printerNames && printerNames.length > 0 ? JSON.stringify(printerNames) : null;
  await db.execute(
    sql`UPDATE printer_agents
        SET last_health_at = NOW(), status = 'online',
            printer_name = COALESCE(${printerName}, printer_name),
            printers = COALESCE(${printersJson}::jsonb, printers),
            last_seen_ip = COALESCE(${ip}, last_seen_ip)
        WHERE id = ${agentId}::uuid AND revoked_at IS NULL`,
  );
}

/** Request a test print for an agent. Returns false if not found or already pending. */
export async function requestAgentTest(id: string): Promise<boolean> {
  const result = await db.execute(
    sql`UPDATE printer_agents
        SET test_requested_at = NOW()
        WHERE id = ${id}::uuid AND revoked_at IS NULL AND test_requested_at IS NULL`,
  );
  return (result.rowCount ?? 0) > 0;
}

/** Whether the agent has an un-acked test print request. */
export async function pendingAgentTest(id: string): Promise<boolean> {
  const result = await db.execute(
    sql`SELECT 1 FROM printer_agents
        WHERE id = ${id}::uuid AND revoked_at IS NULL
          AND test_requested_at IS NOT NULL
          AND (test_ack_at IS NULL OR test_ack_at < test_requested_at)`,
  );
  return (result.rowCount ?? 0) > 0;
}

/** Acknowledge a completed test print. */
export async function ackAgentTest(id: string): Promise<boolean> {
  const result = await db.execute(
    sql`UPDATE printer_agents
        SET test_ack_at = NOW(), test_requested_at = NULL
        WHERE id = ${id}::uuid`,
  );
  return (result.rowCount ?? 0) > 0;
}

/**
 * Atomically claim paid orders whose invoice has not been printed yet and mark
 * them PRINTED so no other poller re-sends them. Returns the claimed order ids.
 */
export async function claimUnprintedOrders(limit: number): Promise<string[]> {
  const safeLimit = Math.min(Math.max(1, limit), 50);
  try {
    const result = await db.execute(
      sql`
        WITH candidates AS (
          SELECT id FROM orders
          WHERE payment_status = 'paid' AND print_status = 'pending'
          ORDER BY created_at ASC
          LIMIT ${safeLimit}
          FOR UPDATE SKIP LOCKED
        )
        UPDATE orders o SET print_status = 'printed', printed_at = NOW(), updated_at = NOW()
        FROM candidates c
        WHERE o.id = c.id
        RETURNING o.id
      `,
    );
    return (result.rows as { id: string }[]).map((r) => String(r.id));
  } catch (error: any) {
    if (error.code === '42P01' || error.code === '42703') {
      logger.warn(
        `[PrintAgent] print_status column missing — run migrations. Detail: ${error.message}`,
      );
      return [];
    }
    throw error;
  }
}

/**
 * Build the full invoice payload for a claimed order (order + items + user + addresses + payments).
 */
export async function getInvoiceData(orderId: string): Promise<any> {
  const orderResult = await db.execute(
    sql`
      SELECT
        o.id, o.order_number, o.client_reference_id, o.saleor_order_id, o.status,
        o.payment_status, o.subtotal, o.tax_amount, o.shipping_cost, o.discount_amount,
        o.total_amount, o.paid_amount, o.currency, o.notes, o.created_at, o.printed_at,
        u.id AS user_id, u.email AS user_email, u.phone AS user_phone,
        u.first_name AS user_first_name, u.last_name AS user_last_name,
        sa.full_name AS ship_full_name, sa.phone AS ship_phone, sa.province AS ship_province,
        sa.city AS ship_city, sa.address_line1 AS ship_address_line1,
        sa.address_line2 AS ship_address_line2, sa.postal_code AS ship_postal_code,
        ba.full_name AS bill_full_name, ba.phone AS bill_phone, ba.province AS bill_province,
        ba.city AS bill_city, ba.address_line1 AS bill_address_line1,
        ba.address_line2 AS bill_address_line2, ba.postal_code AS bill_postal_code
      FROM orders o
      LEFT JOIN users u ON u.id = o.user_id
      LEFT JOIN addresses sa ON sa.id = o.shipping_address_id
      LEFT JOIN addresses ba ON ba.id = o.billing_address_id
      WHERE o.id = ${orderId}::uuid
    `,
  );
  const order = orderResult.rows[0] as any;
  if (!order) return null;

  const itemsResult = await db.execute(
    sql`
      SELECT id, product_name, variant_name, sku, quantity, unit_price, total_price,
             discount_amount, tax_rate
      FROM order_items
      WHERE order_id = ${orderId}::uuid
      ORDER BY id ASC
    `,
  );
  const items = (itemsResult.rows as any[]).map((i) => ({
    productName: i.product_name,
    variantName: i.variant_name,
    sku: i.sku,
    quantity: i.quantity,
    unitPrice: i.unit_price,
    totalPrice: i.total_price,
    discountAmount: i.discount_amount,
    taxRate: i.tax_rate,
  }));

  const paymentResult = await db.execute(
    sql`
      SELECT gateway_id, gateway_tx_id, amount, status, paid_at, created_at
      FROM payment_transactions
      WHERE order_id = ${orderId}::uuid
      ORDER BY created_at DESC
      LIMIT 1
    `,
  );
  const payment = paymentResult.rows[0] as any;

  return {
    id: String(order.id),
    orderNumber: order.order_number,
    clientReferenceId: order.client_reference_id,
    status: order.status,
    paymentStatus: order.payment_status,
    currency: order.currency || 'IRR',
    subtotal: order.subtotal,
    taxAmount: order.tax_amount,
    shippingCost: order.shipping_cost,
    discountAmount: order.discount_amount,
    totalAmount: order.total_amount,
    paidAmount: order.paid_amount,
    notes: order.notes,
    createdAt: order.created_at,
    printedAt: order.printed_at,
    customer: {
      id: order.user_id ? String(order.user_id) : null,
      email: order.user_email,
      phone: order.user_phone,
      firstName: order.user_first_name,
      lastName: order.user_last_name,
    },
    shippingAddress: order.ship_full_name
      ? {
          fullName: order.ship_full_name,
          phone: order.ship_phone,
          province: order.ship_province,
          city: order.ship_city,
          addressLine1: order.ship_address_line1,
          addressLine2: order.ship_address_line2,
          postalCode: order.ship_postal_code,
        }
      : null,
    billingAddress: order.bill_full_name
      ? {
          fullName: order.bill_full_name,
          phone: order.bill_phone,
          province: order.bill_province,
          city: order.bill_city,
          addressLine1: order.bill_address_line1,
          addressLine2: order.bill_address_line2,
          postalCode: order.bill_postal_code,
        }
      : null,
    items,
    payment: payment
      ? {
          gatewayId: payment.gateway_id,
          gatewayTxId: payment.gateway_tx_id,
          amount: payment.amount,
          status: payment.status,
          paidAt: payment.paid_at,
        }
      : null,
  };
}

export function computeAgentStatus(agent: PrinterAgentRow): 'online' | 'offline' | 'revoked' {
  if (agent.revokedAt) return 'revoked';
  if (!agent.lastHealthAt) return 'offline';
  const last = new Date(agent.lastHealthAt).getTime();
  return Date.now() - last < ONLINE_WINDOW_MS ? 'online' : 'offline';
}

export async function assertValidToken(raw: string): Promise<PrinterAgentRow> {
  const agent = await findAgentByToken(raw);
  if (!agent) {
    throw new UnauthorizedError('Invalid or revoked printer token.');
  }
  return agent;
}