import { Router, Request, Response } from 'express';
import { executeGraphQL } from '../../services/saleor.client.js';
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

function daysSinceUpdate(iso: string | null | undefined): number {
  if (!iso) return 9999;
  const d = new Date(iso).getTime();
  if (isNaN(d)) return 9999;
  return Math.floor((Date.now() - d) / 86400000);
}

// ── GraphQL queries — Enterprise secure: only Saleor GraphQL is touched, no direct DB ──

const INVENTORY_PRODUCTS_QUERY = `
  query InventoryProducts($first: Int, $after: String, $channel: String, $filter: ProductFilterInput) {
    products(first: $first, after: $after, channel: $channel, filter: $filter) {
      totalCount
      pageInfo { hasNextPage endCursor }
      edges {
        node {
          id
          name
          slug
          description
          updatedAt
          category { id name slug }
          thumbnail { url }
          variants {
            id
            sku
            name
            updatedAt
            stocks { quantity quantityAllocated warehouse { id name slug } }
            pricing { price { gross { amount currency } } priceUndiscounted { gross { amount currency } } }
          }
        }
      }
    }
  }
`;

const INVENTORY_CATEGORIES_QUERY = `
  query InventoryCategories {
    categories(first: 100, level: 0) {
      edges {
        node {
          id
          name
          slug
          products(first: 1) { totalCount }
          children(first: 100) {
            edges { node { id name slug products(first: 1) { totalCount } } }
          }
        }
      }
    }
  }
`;

// Helper: fetch all products matching search/category via paginated GraphQL
async function fetchAllProductsViaGraphQL(
  channel: string,
  search: string,
  opts: { maxPages?: number; pageSize?: number } = {},
): Promise<{ nodes: any[]; totalCount: number }> {
  const pageSize = opts.pageSize ?? 100;
  const maxPages = opts.maxPages ?? 10; // up to 1000 products per request batch
  const filter: any = {};
  if (search) filter.search = search;

  let after: string | null = null;
  const nodes: any[] = [];
  let totalCount = 0;

  for (let i = 0; i < maxPages; i++) {
    const gqlRes: any = await executeGraphQL(INVENTORY_PRODUCTS_QUERY, {
      first: pageSize,
      after,
      channel,
      filter: Object.keys(filter).length ? filter : {},
    });

    if (gqlRes.errors) {
      logger.warn('[AdminInventory] GraphQL errors fetching products:', JSON.stringify(gqlRes.errors).slice(0, 500));
    }

    const data = gqlRes.data?.products;
    if (!data) break;

    if (i === 0) totalCount = data.totalCount ?? 0;

    const edges = data.edges || [];
    for (const e of edges) {
      if (e?.node) nodes.push(e.node);
    }

    if (!data.pageInfo?.hasNextPage || !data.pageInfo?.endCursor) break;
    after = data.pageInfo.endCursor;

    // If we already have totalCount worth, stop
    if (nodes.length >= totalCount) break;
  }

  return { nodes, totalCount };
}

// Helper: map Saleor GraphQL node -> our API shape
function mapProductNode(node: any) {
  const variants = node.variants || [];

  // totalStock = sum(quantity - quantityAllocated) across all variant stocks
  let totalStock = 0;
  const warehousesMap = new Map<string, any>();
  const mappedVariants = variants.map((v: any) => {
    const stocks = v.stocks || [];
    let variantAvail = 0;
    for (const s of stocks) {
      const qty = Number(s.quantity ?? 0);
      const alloc = Number(s.quantityAllocated ?? 0);
      const avail = Math.max(0, qty - alloc);
      variantAvail += avail;
      totalStock += avail;

      const wh = s.warehouse;
      if (wh) {
        const key = wh.id || wh.slug || wh.name;
        const existing = warehousesMap.get(key);
        if (existing) {
          existing.quantity += qty;
          existing.allocated += alloc;
          existing.available += avail;
        } else {
          warehousesMap.set(key, {
            warehouseId: wh.id,
            warehouseName: wh.name,
            warehouseSlug: wh.slug,
            quantity: qty,
            allocated: alloc,
            available: avail,
          });
        }
      }
    }

    const price = v.pricing?.price?.gross?.amount != null ? parseFloat(String(v.pricing.price.gross.amount)) : null;
    const priceAmount = v.pricing?.priceUndiscounted?.gross?.amount != null ? parseFloat(String(v.pricing.priceUndiscounted.gross.amount)) : null;
    const currency = v.pricing?.price?.gross?.currency || v.pricing?.priceUndiscounted?.gross?.currency || null;

    return {
      id: String(v.id),
      sku: v.sku,
      name: v.name,
      quantityAvailable: variantAvail,
      price,
      priceAmount,
      currency,
      updatedAt: v.updatedAt,
    };
  });

  // Price aggregates across variants
  const prices = mappedVariants.map((v: any) => v.price).filter((p: any) => p != null) as number[];
  const priceAmounts = mappedVariants.map((v: any) => v.priceAmount).filter((p: any) => p != null) as number[];
  const minPrice = prices.length ? Math.min(...prices) : null;
  const maxPrice = prices.length ? Math.max(...prices) : null;
  const minAmount = priceAmounts.length ? Math.min(...priceAmounts) : null;
  const maxAmount = priceAmounts.length ? Math.max(...priceAmounts) : null;
  const currency = mappedVariants.find((v: any) => v.currency)?.currency || null;

  const hasDiscount = minPrice != null && minAmount != null && minAmount > minPrice!;

  const inventoryValue = minPrice != null ? minPrice * totalStock : 0;

  const warehouses = Array.from(warehousesMap.values());

  // Description: Saleor returns JSON string or object; normalize to plain text snippet
  let description: string | null = null;
  if (node.description) {
    if (typeof node.description === 'string') {
      try {
        const parsed = JSON.parse(node.description);
        // Saleor EditorJS JSON: try to extract text blocks
        if (parsed?.blocks) {
          description = parsed.blocks.map((b: any) => b.data?.text || '').join(' ').replace(/<[^>]*>/g, '').slice(0, 500) || null;
        } else {
          description = node.description.slice(0, 500);
        }
      } catch {
        description = String(node.description).replace(/<[^>]*>/g, '').slice(0, 500) || null;
      }
    } else {
      description = String(node.description).slice(0, 500);
    }
  }

  const updatedAt = node.updatedAt;
  const days = daysSinceUpdate(updatedAt);
  const staleness = stalenessLevel(days);

  return {
    raw: node,
    id: String(node.id),
    name: node.name,
    slug: node.slug,
    description,
    category: node.category ? { id: String(node.category.id), name: node.category.name, slug: node.category.slug } : null,
    thumbnailUrl: node.thumbnail?.url || null,
    updatedAt,
    createdAt: updatedAt, // Saleor product has no separate createdAt in this query; reuse updatedAt
    daysSinceUpdate: days,
    staleness,
    totalStock,
    inventoryValue,
    warehouses,
    variantCount: variants.length,
    price: {
      min: minPrice,
      max: maxPrice,
      minAmount,
      maxAmount,
      currency: currency || 'IRR',
      hasDiscount,
    },
    variants: mappedVariants,
  };
}

/**
 * GET /api/admin/inventory/stats — overview via Saleor GraphQL (no DB)
 */
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const rawChannel = (req.query.channel as string) || process.env.CHANNEL || 'default-channel';
    const channelSlug = rawChannel.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'default-channel';
    const rawSearch = (req.query.search as string)?.trim() || '';
    const search = rawSearch.slice(0, 200);
    const rawCategory = (req.query.category as string)?.trim() || '';
    const categoryFilter = rawCategory.slice(0, 200);
    const actor = (req as any).user?.id || (req as any).user?.email || 'unknown-admin';
    logger.info(`[AdminInventory] stats requested by ${actor} channel=${channelSlug} search_len=${search.length} category=${categoryFilter} via GraphQL`);

    const { nodes } = await fetchAllProductsViaGraphQL(channelSlug, search, { maxPages: 10, pageSize: 100 });

    // Apply category filter in-memory (GraphQL filter already handled search)
    let filtered = nodes.map(mapProductNode);
    if (categoryFilter) {
      filtered = filtered.filter((p) => p.category && (p.category.slug === categoryFilter || p.category.id === categoryFilter));
    }

    const totalProducts = filtered.length;
    const staleCounts = { critical: 0, warning: 0, notice: 0, fresh: 0 };
    let totalUnits = 0;
    let outOfStock = 0;
    let lowStock = 0;
    let totalValue = 0;
    let oldestUpdate: string | null = null;
    let newestUpdate: string | null = null;
    let minPrice: number | null = null;
    let maxPrice: number | null = null;
    let currency: string | null = null;

    for (const p of filtered) {
      if (p.staleness === 'critical') staleCounts.critical++;
      else if (p.staleness === 'warning') staleCounts.warning++;
      else if (p.staleness === 'notice') staleCounts.notice++;
      else staleCounts.fresh++;

      totalUnits += p.totalStock;
      if (p.totalStock === 0) outOfStock++;
      else if (p.totalStock <= 5) lowStock++;

      totalValue += p.inventoryValue || 0;

      if (p.price.min != null) {
        if (minPrice == null || p.price.min < minPrice) minPrice = p.price.min;
        if (maxPrice == null || (p.price.max != null && p.price.max > maxPrice)) maxPrice = p.price.max!;
        if (!currency && p.price.currency) currency = p.price.currency;
      }

      if (p.updatedAt) {
        if (!oldestUpdate || p.updatedAt < oldestUpdate) oldestUpdate = p.updatedAt;
        if (!newestUpdate || p.updatedAt > newestUpdate) newestUpdate = p.updatedAt;
      }
    }

    // Top categories from filtered set
    const catMap = new Map<string, { id: string; name: string; slug: string; count: number }>();
    for (const p of filtered) {
      if (!p.category) continue;
      const key = p.category.id;
      const existing = catMap.get(key);
      if (existing) existing.count++;
      else catMap.set(key, { id: p.category.id, name: p.category.name, slug: p.category.slug, count: 1 });
    }
    const topCategories = Array.from(catMap.values()).sort((a, b) => b.count - a.count).slice(0, 20);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: {
        totalProducts,
        stale: staleCounts,
        stock: {
          totalUnits,
          outOfStock,
          lowStock,
          inStock: totalProducts - outOfStock,
        },
        valuation: {
          totalValue,
          currency: currency || 'IRR',
        },
        price: {
          min: minPrice,
          max: maxPrice,
          avg: totalProducts && minPrice != null && maxPrice != null ? (minPrice + maxPrice) / 2 : null,
          currency: currency || 'IRR',
        },
        topCategories,
        oldestUpdate,
        newestUpdate,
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
 * GET /api/admin/inventory/categories — via Saleor GraphQL (no DB)
 */
router.get('/categories', async (_req: Request, res: Response) => {
  try {
    const gqlRes: any = await executeGraphQL(INVENTORY_CATEGORIES_QUERY, {});
    if (gqlRes.errors) {
      logger.warn('[AdminInventory] categories GraphQL errors:', JSON.stringify(gqlRes.errors).slice(0, 500));
    }
    const edges = gqlRes.data?.categories?.edges || [];
    const rows = edges.map((e: any) => {
      const n = e.node;
      const productCount = n.products?.totalCount ?? 0;
      // Include children counts aggregated? Keep top-level only for filter
      return { id: n.id, name: n.name, slug: n.slug, product_count: productCount };
    });
    // Add children as flat list as well for richer filter
    const flat: any[] = [...rows];
    for (const e of edges) {
      const children = e.node.children?.edges || [];
      for (const c of children) {
        flat.push({ id: c.node.id, name: `${e.node.name} / ${c.node.name}`, slug: c.node.slug, product_count: c.node.products?.totalCount ?? 0 });
      }
    }
    flat.sort((a, b) => (b.product_count || 0) - (a.product_count || 0));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: flat.slice(0, 100) });
  } catch (error: any) {
    logger.error('[AdminInventory] categories error:', error);
    res.status(500).json({ success: false, error: 'Failed to load categories' });
  }
});

/**
 * GET /api/admin/inventory/export — CSV via Saleor GraphQL (no DB, bounded 5000)
 */
router.get('/export', async (req: Request, res: Response) => {
  try {
    const rawSearch = (req.query.search as string)?.trim() || '';
    const search = rawSearch.slice(0, 200);
    const rawChannel = (req.query.channel as string) || process.env.CHANNEL || 'default-channel';
    const channelSlug = rawChannel.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'default-channel';
    const staleWhitelist = new Set(['all', 'critical', 'warning', 'notice', 'fresh', 'stale']);
    const staleFilter = staleWhitelist.has((req.query.stale as string) || 'all') ? (req.query.stale as string) || 'all' : 'all';
    const stockWhitelist = new Set(['all', 'in_stock', 'low', 'out']);
    const stockStatus = stockWhitelist.has((req.query.stockStatus as string) || 'all') ? (req.query.stockStatus as string) || 'all' : 'all';
    const rawCategory = (req.query.category as string)?.trim() || '';
    const categoryFilter = rawCategory.slice(0, 200);
    const actor = (req as any).user?.id || (req as any).user?.email || 'unknown-admin';
    logger.info(`[AdminInventory] export requested by ${actor} channel=${channelSlug} search_len=${search.length} stale=${staleFilter} stock=${stockStatus} category=${categoryFilter} via GraphQL`);

    const { nodes } = await fetchAllProductsViaGraphQL(channelSlug, search, { maxPages: 50, pageSize: 100 });
    let mapped = nodes.map(mapProductNode);
    if (categoryFilter) {
      mapped = mapped.filter((p) => p.category && (p.category.slug === categoryFilter || p.category.id === categoryFilter));
    }
    if (staleFilter !== 'all') {
      mapped = mapped.filter((p) => {
        if (staleFilter === 'critical') return p.staleness === 'critical';
        if (staleFilter === 'warning') return p.staleness === 'warning';
        if (staleFilter === 'notice') return p.staleness === 'notice';
        if (staleFilter === 'fresh') return p.staleness === 'fresh';
        if (staleFilter === 'stale') return p.staleness !== 'fresh';
        return true;
      });
    }
    if (stockStatus !== 'all') {
      mapped = mapped.filter((p) => {
        if (stockStatus === 'out') return p.totalStock === 0;
        if (stockStatus === 'low') return p.totalStock > 0 && p.totalStock <= 5;
        if (stockStatus === 'in_stock') return p.totalStock > 0;
        return true;
      });
    }
    // Stale-first sort for export
    mapped.sort((a, b) => new Date(a.updatedAt || 0).getTime() - new Date(b.updatedAt || 0).getTime());
    const rows = mapped.slice(0, 5000);

    const nowIso = new Date().toISOString();
    const esc = (v: any) => {
      const s = String(v ?? '');
      if (s.includes('"') || s.includes(',') || s.includes('\n')) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };
    const headers = ['#', 'Product', 'Slug', 'SKU(s)', 'Category', 'Variants', 'Unit Price', 'Currency', 'System Stock', 'Counted Qty', 'Difference', 'Total Value', 'Last Update', 'Days Since Update', 'Notes'];
    const csvLines = [headers.map(esc).join(',')];
    rows.forEach((r: any, idx: number) => {
      const unitPrice = r.price.min ?? 0;
      const stock = Number(r.totalStock || 0);
      const totalValue = unitPrice * stock;
      const skus = r.variants.map((v: any) => v.sku).filter(Boolean).join(', ');
      const line = [
        idx + 1,
        r.name,
        r.slug,
        skus,
        r.category?.name || '',
        r.variantCount || 0,
        unitPrice ? String(Math.round(unitPrice)) : '',
        r.price.currency || 'IRR',
        stock,
        '',
        '',
        totalValue ? String(Math.round(totalValue)) : '0',
        r.updatedAt ? new Date(r.updatedAt).toISOString().slice(0, 10) : '',
        String(r.daysSinceUpdate ?? ''),
        '',
      ].map(esc).join(',');
      csvLines.push(line);
    });
    const totalStock = rows.reduce((a, r) => a + Number(r.totalStock || 0), 0);
    const totalValueSum = rows.reduce((a, r) => a + (r.price.min ?? 0) * Number(r.totalStock || 0), 0);
    csvLines.push('');
    csvLines.push([esc('TOTAL'), esc(rows.length + ' products'), esc(''), esc(''), esc(''), esc(''), esc(''), esc(''), esc(totalStock), esc(''), esc(''), esc(String(Math.round(totalValueSum))), esc(''), esc(''), esc('Generated ' + nowIso)].join(','));

    const csv = '\uFEFF' + csvLines.join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Disposition', `attachment; filename="inventory-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(csv);
  } catch (error: any) {
    logger.error('[AdminInventory] export error:', error);
    res.status(500).json({ success: false, error: 'Failed to export inventory' });
  }
});

/**
 * GET /api/admin/inventory — paginated via Saleor GraphQL (no DB)
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10)));
    const rawSearch = (req.query.search as string)?.trim() || '';
    const search = rawSearch.slice(0, 200);
    const rawChannel = (req.query.channel as string) || process.env.CHANNEL || 'default-channel';
    const channelSlug = rawChannel.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'default-channel';
    const rawSortBy = (req.query.sortBy as string) || 'updated_at';
    const sortBy = ['updated_at', 'name', 'stock', 'price', 'created_at'].includes(rawSortBy) ? rawSortBy : 'updated_at';
    const sortOrderRaw = (req.query.sortOrder as string) === 'asc' ? 'ASC' : 'DESC';
    const sortOrder = sortBy === 'updated_at' && !req.query.sortOrder ? 'ASC' : sortOrderRaw;
    const staleWhitelist = new Set(['all', 'critical', 'warning', 'notice', 'fresh', 'stale']);
    const staleFilter = staleWhitelist.has((req.query.stale as string) || 'all') ? (req.query.stale as string) || 'all' : 'all';
    const stockWhitelist = new Set(['all', 'in_stock', 'low', 'out']);
    const stockStatus = stockWhitelist.has((req.query.stockStatus as string) || 'all') ? (req.query.stockStatus as string) || 'all' : 'all';
    const rawCategory = (req.query.category as string)?.trim() || '';
    const categoryFilter = rawCategory.slice(0, 200);
    const actor = (req as any).user?.id || (req as any).user?.email || 'unknown-admin';
    logger.info(`[AdminInventory] list requested by ${actor} page=${page} limit=${limit} search_len=${search.length} stale=${staleFilter} stock=${stockStatus} category=${categoryFilter} via GraphQL`);

    // Fetch up to enough to cover filtering + pagination. For simplest correctness, fetch up to 1000.
    const { nodes } = await fetchAllProductsViaGraphQL(channelSlug, search, { maxPages: 10, pageSize: 100 });
    let mapped = nodes.map(mapProductNode);

    if (categoryFilter) {
      mapped = mapped.filter((p) => p.category && (p.category.slug === categoryFilter || p.category.id === categoryFilter));
    }

    if (staleFilter !== 'all') {
      mapped = mapped.filter((p) => {
        if (staleFilter === 'critical') return p.staleness === 'critical';
        if (staleFilter === 'warning') return p.staleness === 'warning';
        if (staleFilter === 'notice') return p.staleness === 'notice';
        if (staleFilter === 'fresh') return p.staleness === 'fresh';
        if (staleFilter === 'stale') return p.staleness !== 'fresh';
        return true;
      });
    }
    if (stockStatus !== 'all') {
      mapped = mapped.filter((p) => {
        if (stockStatus === 'out') return p.totalStock === 0;
        if (stockStatus === 'low') return p.totalStock > 0 && p.totalStock <= 5;
        if (stockStatus === 'in_stock') return p.totalStock > 0;
        return true;
      });
    }

    // Deep search extra fallback: also match SKU/name in variants in memory if GraphQL search missed variant SKU
    if (search) {
      const lower = search.toLowerCase();
      mapped = mapped.filter(
        (p) =>
          p.name.toLowerCase().includes(lower) ||
          p.slug.toLowerCase().includes(lower) ||
          (p.category?.name || '').toLowerCase().includes(lower) ||
          p.variants.some((v: any) => (v.sku || '').toLowerCase().includes(lower) || (v.name || '').toLowerCase().includes(lower)),
      );
    }

    // Sorting — stale priority is updatedAt ASC by default
    const sortAsc = sortOrder === 'ASC';
    mapped.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'updated_at' || sortBy === 'created_at') {
        cmp = new Date(a.updatedAt || 0).getTime() - new Date(b.updatedAt || 0).getTime();
      } else if (sortBy === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else if (sortBy === 'stock') {
        cmp = a.totalStock - b.totalStock;
      } else if (sortBy === 'price') {
        cmp = (a.price.min ?? 0) - (b.price.min ?? 0);
      }
      return sortAsc ? cmp : -cmp;
    });

    const total = mapped.length;
    const offset = (page - 1) * limit;
    const pageSlice = mapped.slice(offset, offset + limit);

    // Strip internal raw field before response
    const products = pageSlice.map(({ raw, ...rest }) => rest);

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
