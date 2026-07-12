import { Pool } from 'pg';
import { logger } from '../utils/logger.js';

const PRIMARY_DB_URL = process.env.SALEOR_DB_URL_WRITE ||
  `postgres://saleor:${process.env.SALEOR_DB_PASSWORD || 'strongSaleorPassword123'}@${process.env.SALEOR_DB_HOST || 'saleor-db'}:${process.env.SALEOR_DB_PORT || '5432'}/saleor`;

const VIEWS = ['product_details_view', 'products_search_view'] as const;

// Embedded DDL — no file I/O, always available regardless of dist layout.
// IF NOT EXISTS + REFRESH CONCURRENTLY makes this safe to run on every startup.
const CREATE_VIEWS_SQL = `
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'product_details_view') THEN
    CREATE MATERIALIZED VIEW public.product_details_view AS
     SELECT p.id, p.name, p.slug, p.description_plaintext AS description,
        p.seo_title, p.seo_description, p.rating, p.created_at, p.updated_at,
        cat.id AS category_id, cat.name AS category_name, cat.slug AS category_slug,
        pc.is_published,
        COALESCE(stock.total_stock, 0::bigint) AS total_stock,
        (pc.is_published AND COALESCE(stock.total_stock, 0::bigint) > 0) AS is_available,
        price.min_price, price.max_price, price.currency,
        (SELECT pm.image FROM public.product_productmedia pm
         WHERE pm.product_id = p.id AND pm.type::text = 'IMAGE'
         ORDER BY pm.sort_order LIMIT 1) AS thumbnail_url,
        media.media_json, variants.variants_json, attrs.attributes_json
      FROM public.product_product p
      JOIN public.product_productchannellisting pc
        ON p.id = pc.product_id AND pc.channel_id = (
          SELECT id FROM public.channel_channel WHERE slug::text = 'default-channel'
        )
      LEFT JOIN public.product_category cat ON p.category_id = cat.id
      LEFT JOIN LATERAL (
        SELECT sum(ws.quantity - ws.quantity_allocated) AS total_stock
        FROM public.product_productvariant pv
        JOIN public.warehouse_stock ws ON pv.id = ws.product_variant_id
        WHERE pv.product_id = p.id
      ) stock ON true
      LEFT JOIN LATERAL (
        SELECT min(pvc.price_amount) AS min_price, max(pvc.price_amount) AS max_price,
          (SELECT currency FROM public.product_productvariantchannellisting
           WHERE channel_id = pc.channel_id
             AND variant_id IN (SELECT id FROM public.product_productvariant WHERE product_id = p.id)
           LIMIT 1) AS currency
        FROM public.product_productvariant pv
        JOIN public.product_productvariantchannellisting pvc
          ON pv.id = pvc.variant_id AND pvc.channel_id = pc.channel_id
        WHERE pv.product_id = p.id
      ) price ON true
      LEFT JOIN LATERAL (
        SELECT jsonb_agg(jsonb_build_object(
          'url', pm.image, 'alt', pm.alt, 'type', pm.type, 'sort_order', pm.sort_order
        ) ORDER BY pm.sort_order) AS media_json
        FROM public.product_productmedia pm WHERE pm.product_id = p.id
      ) media ON true
      LEFT JOIN LATERAL (
        SELECT jsonb_agg(jsonb_build_object(
          'id', pv.id, 'name', pv.name, 'sku', pv.sku,
          'quantity_available', COALESCE((SELECT sum(ws2.quantity - ws2.quantity_allocated)
            FROM public.warehouse_stock ws2 WHERE ws2.product_variant_id = pv.id), 0::bigint),
          'price', (SELECT pvc2.price_amount FROM public.product_productvariantchannellisting pvc2
            WHERE pvc2.variant_id = pv.id AND pvc2.channel_id = pc.channel_id LIMIT 1),
          'currency', (SELECT pvc2.currency FROM public.product_productvariantchannellisting pvc2
            WHERE pvc2.variant_id = pv.id AND pvc2.channel_id = pc.channel_id LIMIT 1)
        ) ORDER BY pv.sort_order) AS variants_json
        FROM public.product_productvariant pv WHERE pv.product_id = p.id
      ) variants ON true
      LEFT JOIN LATERAL (
        SELECT jsonb_object_agg(aa.slug, av.name) AS attributes_json
        FROM public.attribute_assignedproductattributevalue apa
        JOIN public.attribute_attributevalue av ON apa.value_id = av.id
        JOIN public.attribute_attribute aa ON av.attribute_id = aa.id
        WHERE apa.product_id = p.id
      ) attrs ON true
    WHERE pc.is_published = true
    WITH NO DATA;

    CREATE UNIQUE INDEX idx_product_details_id   ON public.product_details_view USING btree (id);
    CREATE INDEX        idx_product_details_slug  ON public.product_details_view USING btree (slug);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'products_search_view') THEN
    CREATE MATERIALIZED VIEW public.products_search_view AS
     SELECT p.id, p.name, p.slug, p.rating, p.created_at, p.category_id,
        cat.name AS category_name, cat.slug AS category_slug,
        pc.is_published,
        COALESCE(stock.total_stock, 0::bigint) AS total_stock,
        (pc.is_published AND COALESCE(stock.total_stock, 0::bigint) > 0) AS is_available,
        price.min_price, price.max_price, price.currency,
        media.thumbnail_url, media.thumbnail_alt,
        (setweight(to_tsvector('english', COALESCE(p.name, '')::text), 'A') ||
         setweight(to_tsvector('english', COALESCE(p.description_plaintext, '')), 'B')) AS search_vector,
        attrs.attrs AS dynamic_attributes
      FROM public.product_product p
      JOIN public.product_productchannellisting pc
        ON p.id = pc.product_id AND pc.channel_id = (
          SELECT id FROM public.channel_channel WHERE slug::text = 'default-channel'
        )
      LEFT JOIN public.product_category cat ON p.category_id = cat.id
      LEFT JOIN LATERAL (
        SELECT sum(ws.quantity - ws.quantity_allocated) AS total_stock
        FROM public.product_productvariant pv
        JOIN public.warehouse_stock ws ON pv.id = ws.product_variant_id
        WHERE pv.product_id = p.id
      ) stock ON true
      LEFT JOIN LATERAL (
        SELECT min(pvc.price_amount) AS min_price, max(pvc.price_amount) AS max_price,
          (SELECT currency FROM public.product_productvariantchannellisting
           WHERE channel_id = pc.channel_id
             AND variant_id IN (SELECT id FROM public.product_productvariant WHERE product_id = p.id)
           LIMIT 1) AS currency
        FROM public.product_productvariant pv
        JOIN public.product_productvariantchannellisting pvc
          ON pv.id = pvc.variant_id AND pvc.channel_id = pc.channel_id
        WHERE pv.product_id = p.id
      ) price ON true
      LEFT JOIN LATERAL (
        SELECT pm.image AS thumbnail_url, pm.alt AS thumbnail_alt
        FROM public.product_productmedia pm
        WHERE pm.product_id = p.id AND pm.type::text = 'IMAGE'
        ORDER BY pm.sort_order LIMIT 1
      ) media ON true
      LEFT JOIN LATERAL (
        SELECT jsonb_object_agg(aa.slug, av.name) AS attrs
        FROM public.attribute_assignedproductattributevalue apa
        JOIN public.attribute_attributevalue av ON apa.value_id = av.id
        JOIN public.attribute_attribute aa ON av.attribute_id = aa.id
        WHERE apa.product_id = p.id
      ) attrs ON true
    WHERE pc.is_published = true
    WITH NO DATA;

    CREATE UNIQUE INDEX idx_products_search_id      ON public.products_search_view USING btree (id);
    CREATE INDEX        idx_products_search_created  ON public.products_search_view USING btree (created_at DESC, id);
    CREATE INDEX        idx_products_search_price    ON public.products_search_view USING btree (min_price, max_price);
    CREATE INDEX        idx_products_search_search   ON public.products_search_view USING gin (search_vector);
    CREATE INDEX        idx_products_search_attrs    ON public.products_search_view USING gin (dynamic_attributes);
  END IF;
END $$;
`;

async function attempt(pool: Pool): Promise<void> {
  await pool.query(CREATE_VIEWS_SQL);

  // Refresh views separately with CONCURRENTLY (can't be inside DO block or transaction).
  // CONCURRENTLY allows reads during refresh — critical for zero-downtime.
  for (const view of VIEWS) {
    try {
      await pool.query(`REFRESH MATERIALIZED VIEW CONCURRENTLY public.${view}`);
      logger.info(`✅ Refreshed ${view}`);
    } catch {
      // CONCURRENTLY requires unique index; fall back to non-concurrent
      try {
        await pool.query(`REFRESH MATERIALIZED VIEW public.${view}`);
        logger.info(`✅ Refreshed ${view} (non-concurrent fallback)`);
      } catch (err) {
        logger.error(`❌ Failed to refresh ${view}:`, err);
      }
    }
  }

  const { rows } = await pool.query<{ matviewname: string; ispopulated: boolean }>(
    `SELECT matviewname, ispopulated FROM pg_matviews WHERE matviewname = ANY($1)`,
    [VIEWS],
  );
  const populated = rows.filter(r => r.ispopulated).map(r => r.matviewname);
  const empty = rows.filter(r => !r.ispopulated).map(r => r.matviewname);

  if (populated.length) logger.info(`✅ Saleor views ready (populated): ${populated.join(', ')}`);
  if (empty.length) logger.warn(`⚠️  Saleor views exist but EMPTY: ${empty.join(', ')} — trigger a webhook or manual refresh`);
}

export async function ensureSaleorViews(): Promise<void> {
  const pool = new Pool({ connectionString: PRIMARY_DB_URL, max: 1 });
  const delays = [0, 5_000, 15_000];

  for (let i = 0; i < delays.length; i++) {
    if (delays[i]! > 0) {
      logger.info(`⏳ Retrying Saleor view init in ${delays[i]! / 1000}s… (attempt ${i + 1}/${delays.length})`);
      await new Promise(r => setTimeout(r, delays[i]));
    }
    try {
      await attempt(pool);
      await pool.end();
      return;
    } catch (err) {
      const msg = (err as Error).message;
      if (i < delays.length - 1) {
        logger.warn(`⚠️  Saleor view init failed (${msg}), will retry.`);
      } else {
        logger.error('❌ Saleor view init failed after all retries:', err);
      }
    }
  }
  await pool.end();
}
