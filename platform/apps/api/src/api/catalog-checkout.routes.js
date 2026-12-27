// src/api/catalog-checkout.routes.js
//
// Guest checkout for catalog-mode shops (cafes etc.): NO Saleor, NO account.
// Menu items (priced) → snapshot order row → ZarinPal direct via the shared
// payment service (per-shop merchant creds) → redirect URL. Verification +
// status updates flow through the existing gateway callback machinery, so
// reconciliation, SandyBox guards and financial audit all keep working.
//
// Shop ALWAYS comes from the request context (host/header/channel).
import express from 'express';
import { randomUUID } from 'crypto';
import { db } from '../config/drizzle.js';
import { catalogItems, orders } from '../db/schema.js';
import { RequestContextStore } from '../core/request-context.js';
import { and, eq, inArray } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { paymentService } from '../services/payment/payment.service.js';
import { trackOrderCreated } from '../services/metrics.service.js';

const router = express.Router();

function orderNumber() {
  return `ORD-${Date.now().toString(36).toUpperCase()}-${randomUUID().replace(/-/g, '').substring(0, 8).toUpperCase()}`;
}

// POST /api/catalog/checkout
// { items: [{slug, quantity}], name, phone, address?, note?, gateway? }
router.post('/checkout', async (req, res) => {
  try {
    const shop = RequestContextStore.get().shopId || 'default';
    const { items, name, phone, address, note, gateway } = req.body || {};

    if (!Array.isArray(items) || !items.length || items.length > 50) {
      return res.status(400).json({ error: 'items (1-50) are required' });
    }
    if (!name || !String(name).trim() || !phone || !String(phone).trim()) {
      return res.status(400).json({ error: 'name and phone are required' });
    }

    // Load priced items (active, this shop only). Unpriced items cannot be
    // charged — the seller must set a price or take the order by phone.
    const slugs = [...new Set(items.map((i) => String(i.slug || '').trim()).filter(Boolean))];
    const rows = await db
      .select()
      .from(catalogItems)
      .where(
        and(
          eq(catalogItems.shopId, shop),
          eq(catalogItems.active, true),
          inArray(catalogItems.slug, slugs),
        ),
      );
    const bySlug = new Map(rows.map((r) => [r.slug, r]));
    const lines = [];
    let currency = null;
    for (const it of items) {
      const slug = String(it.slug || '').trim();
      const qty = Number(it.quantity);
      if (!slug || !Number.isInteger(qty) || qty < 1 || qty > 99) {
        return res.status(400).json({ error: `bad line: ${slug || '(empty)'}` });
      }
      const row = bySlug.get(slug);
      if (!row) return res.status(400).json({ error: `unknown item: ${slug}` });
      if (row.price === null || row.price === undefined) {
        return res.status(422).json({ error: `not for online sale: ${slug}` });
      }
      const names = row.names || {};
      currency = currency || row.currency || 'IRT';
      if (row.currency && row.currency !== currency) {
        return res.status(400).json({ error: 'mixed currencies are not supported' });
      }
      lines.push({
        slug,
        name: names.fa || names.en || slug,
        quantity: qty,
        unitPrice: String(row.price),
      });
    }
    const subtotal = lines.reduce((s, l) => s + Number(l.unitPrice) * l.quantity, 0);
    if (!(subtotal > 0)) {
      return res.status(400).json({ error: 'order total must be positive' });
    }

    const gateways = await paymentService.getAvailableGateways(currency || undefined);
    const requestedGateway = typeof gateway === 'string' ? gateway.trim() : '';
    let gw;
    if (requestedGateway) {
      gw = gateways.find((g) => g.slug === requestedGateway);
      if (!gw) {
        return res.status(400).json({ error: 'Requested payment gateway is not available' });
      }
    } else {
      const onlineGateways = gateways.filter((g) => g.slug !== 'cod');
      gw = onlineGateways.find((g) => g.slug === 'zarinpal') || onlineGateways[0];
      if (!gw) {
        return res.status(503).json({ error: 'No online payment gateway available' });
      }
    }

    const [order] = await db
      .insert(orders)
      .values({
        orderNumber: orderNumber(),
        shopId: shop,
        currency: currency || 'IRT',
        subtotal: String(subtotal),
        totalAmount: String(subtotal),
        status: 'pending',
        paymentStatus: 'unpaid',
        metadata: {
          source: 'catalog',
          items: lines,
          customer: {
            name: String(name).trim().slice(0, 120),
            phone: String(phone).trim().slice(0, 20),
            address: String(address || '').trim().slice(0, 500),
            note: String(note || '').trim().slice(0, 500),
          },
        },
      })
      .returning({ id: orders.id, orderNumber: orders.orderNumber });

    let init;
    try {
      init = await paymentService.initiatePayment(String(order.id), gw.slug, currency || undefined, 'fa');
    } catch (payErr) {
      let deleted = false;
      try {
        await db.delete(orders).where(eq(orders.id, order.id));
        deleted = true;
      } catch {
        // Compensating delete failed; order remains committed
      }
      if (!deleted) {
        trackOrderCreated();
      }
      throw payErr;
    }
    trackOrderCreated();
    return res.status(201).json({
      orderId: order.id,
      orderNumber: order.orderNumber,
      total: String(subtotal),
      currency: currency || 'IRT',
      redirectUrl: init.redirectUrl,
      transactionId: init.transactionId,
      shop,
    });
  } catch (err) {
    logger.error('[CatalogCheckout] failed:', err?.message || err);
    return res.status(500).json({ error: 'Checkout failed' });
  }
});

export default router;
