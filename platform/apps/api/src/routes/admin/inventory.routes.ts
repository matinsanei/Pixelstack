import { Router, Request, Response } from 'express';
import { sql } from 'drizzle-orm';
import { saleorDb } from '../../config/saleor-db.js';
import { logger } from '../../utils/logger.js';

const router = Router();

const STALE_CRITICAL_DAYS = 30;
const STALE_WARNING_DAYS = 14;
const STALE_NOTICE_DAYS = 7;

function stalenessLevel(days: number): 'fresh' | 'notice' | 'warning' | 'critical' {
  if (days >= STALE_CRITICAL_DAYS) return 'critical';
  if (days >= STALE_WARNING_DAYS) return 'warning';
  if (days >= STALE_NOTICE_DAYS) return 'notice';
  return 'fresh';
}

/**
 * GET /api/admin/inventory/stats — overview numbers from Saleor DB
 * Enterprise: admin-only, read-only SELECT, parameterized queries.
 * Query params: channel (default-channel), search (optional)
 */
router.get('/stats', async (req: Request, res: Response) => {
  try {
    // — Enterprise hardening: sanitize + bound inputs —
    const rawChannel = (req.query.channel as string) || process.env.CHANNEL || 'default-channel';
    const channelSlug = rawChannel.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'default-channel';
    const rawSearch = (req.query.search as string)?.trim() || '';
    const search = rawSearch.slice(0, 200);
    const actor = (req as any).user?.id || (req as any).user?.email || 'unknown-admin';
    logger.info(`[AdminInventory] stats requested by ${actor} channel=${channelSlug} search_len=${search.length}`);

    // Build optional search condition for stats (reuse same logic)
    const searchClause = search
      ? sql`AND (
          p.name ILIKE ${'%' + search + '%'}
          OR p.slug ILIKE ${'%' + search + '%'}
          OR COALESCE(p.description_plaintext,'') ILIKE ${'%' + search + '%'}
          OR cat.name ILIKE ${'%' + search + '%'}
          OR EXISTS (SELECT 1 FROM product_productvariant pv2 WHERE pv2.product_id = p.id AND pv2.sku ILIKE ${'%' + search + '%'})
        )`
      : sql``;

    const result = await saleorDb.execute(sql`
      SELECT
        COUNT(*)::int AS total_products,
        COUNT(*) FILTER (WHERE p.updated_at < NOW() - INTERVAL '30 days')::int AS critical_stale,
        COUNT(*) FILTER (WHERE p.updated_at < NOW() - INTERVAL '14 days' AND p.updated_at >= NOW() - INTERVAL '30 days')::int AS warning_stale,
        COUNT(*) FILTER (WHERE p.updated_at < NOW() - INTERVAL '7 days' AND p.updated_at >= NOW() - INTERVAL '14 days')::int AS notice_stale,
        COUNT(*) FILTER (WHERE p.updated_at >= NOW() - INTERVAL '7 days')::int AS fresh,
        COALESCE(SUM(stock_agg.total_stock),0)::bigint AS total_units,
        COUNT(*) FILTER (WHERE COALESCE(stock_agg.total_stock,0) = 0)::int AS out_of_stock,
        COUNT(*) FILTER (WHERE COALESCE(stock_agg.total_stock,0) > 0 AND COALESCE(stock_agg.total_stock,0) <= 5)::int AS low_stock,
        MIN(p.updated_at) AS oldest_update,
        MAX(p.updated_at) AS newest_update
      FROM product_product p
      LEFT JOIN product_category cat ON cat.id = p.category_id
      LEFT JOIN LATERAL (
        SELECT COALESCE(SUM(ws.quantity - ws.quantity_allocated),0)::bigint AS total_stock
        FROM product_productvariant pv
        JOIN warehouse_stock ws ON ws.product_variant_id = pv.id
        WHERE pv.product_id = p.id
      ) stock_agg ON true
      WHERE true
      ${searchClause}
    `);

    const row: any = result.rows[0] || {};

    // Price range (channel-specific)
    let priceStats: any = {};
    try {
      const pr = await saleorDb.execute(sql`
        SELECT
          MIN(COALESCE(pvc.discounted_price_amount, pvc.price_amount)) AS min_price,
          MAX(COALESCE(pvc.discounted_price_amount, pvc.price_amount)) AS max_price,
          AVG(COALESCE(pvc.discounted_price_amount, pvc.price_amount)) AS avg_price,
          (SELECT currency FROM product_productvariantchannellisting LIMIT 1) AS currency
        FROM product_product p
        JOIN product_productvariant pv ON pv.product_id = p.id
        JOIN product_productvariantchannellisting pvc ON pvc.variant_id = pv.id
        JOIN channel_channel ch ON ch.id = pvc.channel_id AND ch.slug = ${channelSlug}
        WHERE true ${searchClause}
      `);
      priceStats = pr.rows[0] || {};
    } catch {
      /* channel may not exist — ignore */
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: {
        totalProducts: row.total_products || 0,
        stale: {
          critical: row.critical_stale || 0,
          warning: row.warning_stale || 0,
          notice: row.notice_stale || 0,
          fresh: row.fresh || 0,
        },
        stock: {
          totalUnits: Number(row.total_units || 0),
          outOfStock: row.out_of_stock || 0,
          lowStock: row.low_stock || 0,
          inStock: (row.total_products || 0) - (row.out_of_stock || 0),
        },
        price: {
          min: priceStats.min_price != null ? parseFloat(String(priceStats.min_price)) : null,
          max: priceStats.max_price != null ? parseFloat(String(priceStats.max_price)) : null,
          avg: priceStats.avg_price != null ? parseFloat(String(priceStats.avg_price)) : null,
          currency: priceStats.currency || 'IRR',
        },
        oldestUpdate: row.oldest_update,
        newestUpdate: row.newest_update,
        thresholds: {
          criticalDays: STALE_CRITICAL_DAYS,
          warningDays: STALE_WARNING_DAYS,
          noticeDays: STALE_NOTICE_DAYS,
        },
      },
    });
  } catch (error: any) {
    logger.error('[AdminInventory] stats error:', error);
    res.status(500).json({ success: false, error: 'Failed to load inventory stats' });
  }
});

/**
 * GET /api/admin/inventory — paginated product inventory from Saleor
 * Enterprise: admin-only, read-only, parameterized, whitelisted sorting.
 * Query:
 *  search, page, limit, channel, sortBy(updated_at|name|stock|price), sortOrder(asc|desc),
 *  stale(all|fresh|notice|warning|critical), stockStatus(all|in_stock|low|out)
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10)));
    const offset = (page - 1) * limit;
    const rawSearch = (req.query.search as string)?.trim() || '';
    const search = rawSearch.slice(0, 200);
    const rawChannel = (req.query.channel as string) || process.env.CHANNEL || 'default-channel';
    const channelSlug = rawChannel.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'default-channel';
    const rawSortBy = (req.query.sortBy as string) || 'updated_at';
    const sortBy = ['updated_at', 'name', 'stock', 'price', 'created_at'].includes(rawSortBy) ? rawSortBy : 'updated_at';
    const sortOrderRaw = (req.query.sortOrder as string) === 'asc' ? 'ASC' : 'DESC';
    // Default stale-first: when sortBy is updated_at we default to ASC (oldest first)
    const sortOrder = sortBy === 'updated_at' && !req.query.sortOrder ? 'ASC' : sortOrderRaw;
    const staleWhitelist = new Set(['all', 'critical', 'warning', 'notice', 'fresh', 'stale']);
    const staleFilter = staleWhitelist.has((req.query.stale as string) || 'all') ? (req.query.stale as string) || 'all' : 'all';
    const stockWhitelist = new Set(['all', 'in_stock', 'low', 'out']);
    const stockStatus = stockWhitelist.has((req.query.stockStatus as string) || 'all') ? (req.query.stockStatus as string) || 'all' : 'all';

    const actor = (req as any).user?.id || (req as any).user?.email || 'unknown-admin';
    logger.info(`[AdminInventory] list requested by ${actor} page=${page} search_len=${search.length} stale=${staleFilter} stock=${stockStatus}`);

    const allowedSort: Record<string, string> = {
      updated_at: 'p.updated_at',
      name: 'p.name',
      stock: 'total_stock',
      price: 'min_price',
      created_at: 'p.created_at',
    };
    const safeSort = allowedSort[sortBy] || 'p.updated_at';

    // Build dynamic WHERE fragments using drizzle sql
    const conditions: any[] = [];

    if (search) {
      const pattern = `%${search}%`;
      conditions.push(sql`(
        p.name ILIKE ${pattern}
        OR p.slug ILIKE ${pattern}
        OR COALESCE(p.description_plaintext,'') ILIKE ${pattern}
        OR COALESCE(cat.name,'') ILIKE ${pattern}
        OR COALESCE(cat.slug,'') ILIKE ${pattern}
        OR EXISTS (SELECT 1 FROM product_productvariant pv2 WHERE pv2.product_id = p.id AND (pv2.sku ILIKE ${pattern} OR pv2.name ILIKE ${pattern}))
      )`);
    }

    if (staleFilter !== 'all') {
      if (staleFilter === 'critical') conditions.push(sql`p.updated_at < NOW() - INTERVAL '30 days'`);
      else if (staleFilter === 'warning') conditions.push(sql`p.updated_at < NOW() - INTERVAL '14 days' AND p.updated_at >= NOW() - INTERVAL '30 days'`);
      else if (staleFilter === 'notice') conditions.push(sql`p.updated_at < NOW() - INTERVAL '7 days' AND p.updated_at >= NOW() - INTERVAL '14 days'`);
      else if (staleFilter === 'fresh') conditions.push(sql`p.updated_at >= NOW() - INTERVAL '7 days'`);
      else if (staleFilter === 'stale') conditions.push(sql`p.updated_at < NOW() - INTERVAL '7 days'`);
    }

    // Stock filter applied on the lateral total_stock — use HAVING-style via subquery
    // We add a condition that will be placed in the outer WHERE after the join
    let stockCondition = sql``;
    if (stockStatus === 'out') stockCondition = sql`AND COALESCE(stock_agg.total_stock,0) = 0`;
    else if (stockStatus === 'low') stockCondition = sql`AND COALESCE(stock_agg.total_stock,0) > 0 AND COALESCE(stock_agg.total_stock,0) <= 5`;
    else if (stockStatus === 'in_stock') stockCondition = sql`AND COALESCE(stock_agg.total_stock,0) > 0`;

    const whereClause = conditions.length > 0
      ? sql`WHERE ${sql.join(conditions, sql` AND `)}`
      : sql`WHERE true`;

    // Count query (same filters, no pagination, no sorting)
    const countResult = await saleorDb.execute(sql`
      SELECT COUNT(*)::int AS total
      FROM product_product p
      LEFT JOIN product_category cat ON cat.id = p.category_id
      LEFT JOIN LATERAL (
        SELECT COALESCE(SUM(ws.quantity - ws.quantity_allocated),0)::bigint AS total_stock
        FROM product_productvariant pv
        JOIN warehouse_stock ws ON ws.product_variant_id = pv.id
        WHERE pv.product_id = p.id
      ) stock_agg ON true
      ${whereClause}
      ${stockCondition}
    `);
    const total = (countResult.rows[0] as any)?.total || 0;

    // Main query — fetch product rows with price + stock + variants detail
    const rowsResult = await saleorDb.execute(sql`
      SELECT
        p.id,
        p.name,
        p.slug,
        p.description_plaintext AS description,
        p.updated_at,
        p.created_at,
        p.category_id,
        cat.name AS category_name,
        cat.slug AS category_slug,
        COALESCE(stock_agg.total_stock,0)::bigint AS total_stock,
        price_agg.min_price,
        price_agg.max_price,
        price_agg.min_price_amount,
        price_agg.max_price_amount,
        price_agg.currency,
        COALESCE(variant_agg.variant_count,0)::int AS variant_count,
        COALESCE(variant_agg.variants_json,'[]'::jsonb) AS variants_json,
        EXTRACT(DAY FROM NOW() - p.updated_at)::int AS days_since_update,
        (SELECT pm.image FROM product_productmedia pm WHERE pm.product_id = p.id AND pm.type::text = 'IMAGE' ORDER BY pm.sort_order LIMIT 1) AS thumbnail_url
      FROM product_product p
      LEFT JOIN product_category cat ON cat.id = p.category_id
      LEFT JOIN LATERAL (
        SELECT COALESCE(SUM(ws.quantity - ws.quantity_allocated),0)::bigint AS total_stock
        FROM product_productvariant pv
        JOIN warehouse_stock ws ON ws.product_variant_id = pv.id
        WHERE pv.product_id = p.id
      ) stock_agg ON true
      LEFT JOIN LATERAL (
        SELECT
          MIN(COALESCE(pvc.discounted_price_amount, pvc.price_amount)) AS min_price,
          MAX(COALESCE(pvc.discounted_price_amount, pvc.price_amount)) AS max_price,
          MIN(pvc.price_amount) AS min_price_amount,
          MAX(pvc.price_amount) AS max_price_amount,
          (SELECT currency FROM product_productvariantchannellisting WHERE channel_id = ch.id LIMIT 1) AS currency
        FROM product_productvariant pv
        JOIN product_productvariantchannellisting pvc ON pvc.variant_id = pv.id
        JOIN channel_channel ch ON ch.id = pvc.channel_id AND ch.slug = ${channelSlug}
        WHERE pv.product_id = p.id
      ) price_agg ON true
      LEFT JOIN LATERAL (
        SELECT
          COUNT(*)::int AS variant_count,
          jsonb_agg(jsonb_build_object(
            'id', pv.id,
            'sku', pv.sku,
            'name', pv.name,
            'updatedAt', pv.updated_at,
            'quantityAvailable', COALESCE((SELECT SUM(ws2.quantity - ws2.quantity_allocated) FROM warehouse_stock ws2 WHERE ws2.product_variant_id = pv.id),0),
            'price', (SELECT COALESCE(pvc2.discounted_price_amount, pvc2.price_amount) FROM product_productvariantchannellisting pvc2 JOIN channel_channel ch2 ON ch2.id = pvc2.channel_id AND ch2.slug = ${channelSlug} WHERE pvc2.variant_id = pv.id LIMIT 1),
            'priceAmount', (SELECT pvc2.price_amount FROM product_productvariantchannellisting pvc2 JOIN channel_channel ch2 ON ch2.id = pvc2.channel_id AND ch2.slug = ${channelSlug} WHERE pvc2.variant_id = pv.id LIMIT 1),
            'currency', (SELECT pvc2.currency FROM product_productvariantchannellisting pvc2 JOIN channel_channel ch2 ON ch2.id = pvc2.channel_id AND ch2.slug = ${channelSlug} WHERE pvc2.variant_id = pv.id LIMIT 1)
          ) ORDER BY pv.sort_order) AS variants_json
        FROM product_productvariant pv
        WHERE pv.product_id = p.id
      ) variant_agg ON true
      ${whereClause}
      ${stockCondition}
      ORDER BY ${sql.raw(safeSort)} ${sql.raw(sortOrder)}, p.id ASC
      LIMIT ${limit} OFFSET ${offset}
    `);

    const products = rowsResult.rows.map((row: any) => {
      const days = row.days_since_update != null ? Number(row.days_since_update) : 0;
      const level = stalenessLevel(days);
      // Parse variants_json if string
      let variants = row.variants_json;
      if (typeof variants === 'string') {
        try { variants = JSON.parse(variants); } catch { variants = []; }
      }
      if (!Array.isArray(variants)) variants = [];

      const minPrice = row.min_price != null ? parseFloat(String(row.min_price)) : null;
      const maxPrice = row.max_price != null ? parseFloat(String(row.max_price)) : null;

      return {
        id: String(row.id),
        name: row.name,
        slug: row.slug,
        description: row.description,
        category: row.category_name ? { id: String(row.category_id), name: row.category_name, slug: row.category_slug } : null,
        thumbnailUrl: row.thumbnail_url || null,
        updatedAt: row.updated_at,
        createdAt: row.created_at,
        daysSinceUpdate: days,
        staleness: level,
        totalStock: Number(row.total_stock || 0),
        variantCount: row.variant_count || 0,
        price: {
          min: minPrice,
          max: maxPrice,
          minAmount: row.min_price_amount != null ? parseFloat(String(row.min_price_amount)) : null,
          maxAmount: row.max_price_amount != null ? parseFloat(String(row.max_price_amount)) : null,
          currency: row.currency || 'IRR',
          hasDiscount: minPrice != null && row.min_price_amount != null && parseFloat(String(row.min_price_amount)) > minPrice,
        },
        variants: variants.map((v: any) => ({
          id: String(v.id),
          sku: v.sku,
          name: v.name,
          quantityAvailable: Number(v.quantityAvailable || 0),
          price: v.price != null ? parseFloat(String(v.price)) : null,
          priceAmount: v.priceAmount != null ? parseFloat(String(v.priceAmount)) : null,
          currency: v.currency || row.currency || 'IRR',
          updatedAt: v.updatedAt,
        })),
      };
    });

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: products,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        channel: channelSlug,
        sortBy,
        sortOrder: sortOrder.toLowerCase(),
      },
    });
  } catch (error: any) {
    logger.error('[AdminInventory] list error:', error);
    res.status(500).json({ success: false, error: 'Failed to load inventory' });
  }
});

export default router;
