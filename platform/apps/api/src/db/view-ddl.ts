// src/db/view-ddl.ts
//
// SINGLE SOURCE OF TRUTH for the Saleor read-model materialized views.
// Imported by saleor-init.ts at startup. db/init-scripts/saleor-views.sql is a
// reference dump only — update THIS file, then regenerate that dump.
//
// Design: views are channel-agnostic — each product appears once per channel.
// A channel_slug column is exposed so the API layer can filter by
// RequestContextStore.get().channelSlug without any hardcoded channel literals.
//
// Schema evolution: if the old view exists without channel_slug the block
// DROPs it first so the new DDL is applied on the next startup REFRESH.
//
// Key design points (dynamic attributes — no dependency on attribute name/type/count):
//   - attributes_json (product level): rich array [{slug,name,type,unit,visible,sortOrder,values[]}]
//     grouped per attribute id, ordered by attribute_attributeproduct.sort_order.
//   - variants_json[].attributes: same rich shape built from attribute_assignedvariantattribute
//     + attribute_assignedvariantattributevalue + attribute_attributevariant.
//   - products_search_view.dynamic_attributes: jsonb_object_agg(slug -> ARRAY of value names)
//     (previous scalar form silently lost multiselect values; the search filter
//     productsSearch.service.js already uses array containment `@>`).

export const CREATE_VIEWS_SQL = `
-- Ensure fuzzy-search extensions are present (pg_trgm already 1.6 on saleor-db; idempotent)
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;

-- ════════════════════════════════════════════════════════════════════════════
-- Schema evolution: drop product_details_view if its definition predates the
-- fileUrl/dateTime attribute value fields
-- ════════════════════════════════════════════════════════════════════════════
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'product_details_view')
     AND NOT EXISTS (
       SELECT 1 FROM pg_matviews
       WHERE matviewname = 'product_details_view' AND definition ILIKE '%file_url%'
     ) THEN
    DROP MATERIALIZED VIEW public.product_details_view;
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════════════════════
-- Schema evolution: drop product_details_view if its variant attribute values
-- subquery is missing the avaa join (returns every variant's values)
-- ════════════════════════════════════════════════════════════════════════════
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'product_details_view')
     AND NOT EXISTS (
       SELECT 1 FROM pg_matviews
       WHERE matviewname = 'product_details_view'
         AND definition ILIKE '%avav.assignment_id = avaa.id%'
     ) THEN
    DROP MATERIALIZED VIEW public.product_details_view;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'product_details_view')
     AND NOT EXISTS (
       SELECT 1 FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       WHERE c.relname = 'product_details_view'
         AND a.attname = 'channel_slug'
         AND a.attnum > 0
         AND NOT a.attisdropped
     ) THEN
    DROP MATERIALIZED VIEW public.product_details_view;
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════════════════════
-- Schema evolution: drop product_details_view if tax/category-path columns are
-- absent (read-model predates tax + category hierarchy support)
-- ════════════════════════════════════════════════════════════════════════════
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'product_details_view')
     AND NOT EXISTS (
       SELECT 1 FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       WHERE c.relname = 'product_details_view'
         AND a.attname = 'tax_rate'
         AND a.attnum > 0
         AND NOT a.attisdropped
     ) THEN
    DROP MATERIALIZED VIEW public.product_details_view;
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════════════════════
-- Schema evolution: drop product_details_view if the Saleor publication
-- columns are absent (read-model predates publication controls:
-- published_at / available_for_purchase_at / visible_in_listings)
-- ════════════════════════════════════════════════════════════════════════════
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'product_details_view')
     AND NOT EXISTS (
       SELECT 1 FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       WHERE c.relname = 'product_details_view'
         AND a.attname = 'published_at'
         AND a.attnum > 0
         AND NOT a.attisdropped
     ) THEN
    DROP MATERIALIZED VIEW public.product_details_view;
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════════════════════
-- Schema evolution: drop product_details_view if the raw EditorJS rich-text
-- column is absent (read-model predates rich description support:
-- description_json). Without it the API can only serve the flattened
-- description_plaintext and all formatting (headers/bold/lists) is lost.
-- ════════════════════════════════════════════════════════════════════════════
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'product_details_view')
     AND NOT EXISTS (
       SELECT 1 FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       WHERE c.relname = 'product_details_view'
         AND a.attname = 'description_json'
         AND a.attnum > 0
         AND NOT a.attisdropped
     ) THEN
    DROP MATERIALIZED VIEW public.product_details_view;
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════════════════════
-- Schema evolution: drop product_details_view if the discounted/base price
-- columns are absent (read-model predates discount support:
-- min_price_amount / max_price_amount). The view now carries BOTH the selling
-- price (discounted_price_amount, falling back to price_amount) AND the
-- undiscounted base price (price_amount) so the storefront can render
-- compare-at strikethrough pricing + real Saleor promotion discounts.
-- ════════════════════════════════════════════════════════════════════════════
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'product_details_view')
     AND NOT EXISTS (
       SELECT 1 FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       WHERE c.relname = 'product_details_view'
         AND a.attname = 'min_price_amount'
         AND a.attnum > 0
         AND NOT a.attisdropped
     ) THEN
    DROP MATERIALIZED VIEW public.product_details_view;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'product_details_view') THEN
     CREATE MATERIALIZED VIEW public.product_details_view AS
      SELECT p.id, p.name, p.slug, p.description_plaintext AS description,
        p.description AS description_json,
        p.seo_title, p.seo_description, p.rating, p.created_at, p.updated_at,
        cat.id AS category_id, cat.name AS category_name, cat.slug AS category_slug,
        ch.slug AS channel_slug,
        pc.is_published,
        pc.published_at,
        pc.available_for_purchase_at,
        pc.visible_in_listings,
        COALESCE(stock.total_stock, 0::bigint) AS total_stock,
        (pc.is_published AND COALESCE(stock.total_stock, 0::bigint) > 0) AS is_available,
        price.min_price, price.max_price, price.min_price_amount, price.max_price_amount,
        price.currency,
        (SELECT pm.image FROM public.product_productmedia pm
         WHERE pm.product_id = p.id AND pm.type::text = 'IMAGE'
         ORDER BY pm.sort_order LIMIT 1) AS thumbnail_url,
        media.media_json, variants.variants_json, attrs.attributes_json,
        tax.tax_rate, tax.tax_class_name, tax.charge_taxes, tax.display_gross_prices,
        tax.prices_entered_with_tax, tax.tax_calculation_strategy, tax.tax_country,
        catpath.category_path
      FROM public.product_product p
      JOIN public.product_productchannellisting pc ON p.id = pc.product_id
      JOIN public.channel_channel ch ON ch.id = pc.channel_id
      LEFT JOIN public.product_category cat ON p.category_id = cat.id
      LEFT JOIN LATERAL (
        SELECT sum(ws.quantity - ws.quantity_allocated) AS total_stock
        FROM public.product_productvariant pv
        JOIN public.warehouse_stock ws ON pv.id = ws.product_variant_id
        WHERE pv.product_id = p.id
      ) stock ON true
      -- Pricing: min_price/max_price are the SELLING prices (Saleor's
      -- discounted_price_amount — the effective price after promotions —
      -- falling back to the entered price_amount). min_price_amount /
      -- max_price_amount are the UNDISCOUNTED base prices (compare-at). The
      -- storefront shows the base as strikethrough when it exceeds the selling
      -- price.
      LEFT JOIN LATERAL (
        SELECT min(COALESCE(pvc.discounted_price_amount, pvc.price_amount)) AS min_price,
          max(COALESCE(pvc.discounted_price_amount, pvc.price_amount)) AS max_price,
          min(pvc.price_amount) AS min_price_amount,
          max(pvc.price_amount) AS max_price_amount,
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
          'price', (SELECT COALESCE(pvc2.discounted_price_amount, pvc2.price_amount)
            FROM public.product_productvariantchannellisting pvc2
            WHERE pvc2.variant_id = pv.id AND pvc2.channel_id = pc.channel_id LIMIT 1),
          'price_amount', (SELECT pvc2.price_amount FROM public.product_productvariantchannellisting pvc2
            WHERE pvc2.variant_id = pv.id AND pvc2.channel_id = pc.channel_id LIMIT 1),
          'currency', (SELECT pvc2.currency FROM public.product_productvariantchannellisting pvc2
            WHERE pvc2.variant_id = pv.id AND pvc2.channel_id = pc.channel_id LIMIT 1),
          'quantity_limit_per_customer', pv.quantity_limit_per_customer,
          'attributes', (
            SELECT COALESCE(jsonb_agg(
              jsonb_build_object(
                'id', a.id, 'slug', a.slug, 'name', a.name,
                'type', a.input_type, 'unit', a.unit, 'visible', a.visible_in_storefront,
                'variantSelection', avt.variant_selection, 'sortOrder', avt.sort_order,
                'values', (
SELECT COALESCE(jsonb_agg(
                      jsonb_build_object(
                        'id', av.id, 'slug', av.slug, 'name', av.name,
                        'value', av.value, 'numeric', av.numeric,
                        'boolean', av.boolean, 'rich', av.rich_text,
                        'fileUrl', av.file_url, 'dateTime', av.date_time
                      ) ORDER BY av.id, av.slug), '[]'::jsonb)
                  FROM public.attribute_assignedvariantattribute avaa
                  JOIN public.attribute_assignedvariantattributevalue avav
                    ON avav.assignment_id = avaa.id
                  JOIN public.attribute_attributevalue av ON av.id = avav.value_id
                  WHERE avaa.variant_id = pv.id AND av.attribute_id = a.id
                )
              ) ORDER BY (avt.sort_order IS NULL) ASC, avt.sort_order ASC, a.id),
              '[]'::jsonb)
            FROM public.attribute_attribute a
            JOIN public.attribute_attributevariant avt
              ON avt.attribute_id = a.id AND avt.product_type_id = p.product_type_id
            JOIN public.attribute_assignedvariantattribute avaa
              ON avaa.assignment_id = avt.id
            WHERE avaa.variant_id = pv.id
          )
        ) ORDER BY pv.sort_order) AS variants_json
        FROM public.product_productvariant pv WHERE pv.product_id = p.id
      ) variants ON true
      LEFT JOIN LATERAL (
        SELECT COALESCE(jsonb_agg(
          jsonb_build_object(
            'id', a.id, 'slug', a.slug, 'name', a.name,
            'type', a.input_type, 'unit', a.unit, 'visible', a.visible_in_storefront,
            'sortOrder', ap.sort_order,
            'values', (
              SELECT COALESCE(jsonb_agg(
                  jsonb_build_object(
                    'id', av.id, 'slug', av.slug, 'name', av.name,
                    'value', av.value, 'numeric', av.numeric,
                    'boolean', av.boolean, 'rich', av.rich_text,
                    'fileUrl', av.file_url, 'dateTime', av.date_time
                  ) ORDER BY av.id, av.slug), '[]'::jsonb)
              FROM public.attribute_attributevalue av
              JOIN public.attribute_assignedproductattributevalue apa
                ON apa.value_id = av.id
              WHERE apa.product_id = p.id AND av.attribute_id = a.id
            )
          ) ORDER BY (ap.sort_order IS NULL) ASC, ap.sort_order ASC, a.id),
          '[]'::jsonb) AS attributes_json
        FROM (
          SELECT DISTINCT av.attribute_id AS id
          FROM public.attribute_assignedproductattributevalue apa
          JOIN public.attribute_attributevalue av ON av.id = apa.value_id
          WHERE apa.product_id = p.id
        ) adist
        JOIN public.attribute_attribute a ON a.id = adist.id
        LEFT JOIN public.attribute_attributeproduct ap
          ON ap.attribute_id = a.id AND ap.product_type_id = p.product_type_id
      ) attrs ON true
      -- Tax: resolved entirely from Saleor's own configuration. Country = the
      -- channel's default country; rate prefers the country-specific row and
      -- falls back to the country-less default; flags come from the channel's
      -- tax configuration (per-country overrides are handled in the service).
      LEFT JOIN LATERAL (
        SELECT
          tc.name AS tax_class_name,
          COALESCE(r.rate, r_def.rate) AS tax_rate,
          COALESCE(pc_tax.charge_taxes, cfg.charge_taxes) AS charge_taxes,
          COALESCE(pc_tax.display_gross_prices, cfg.display_gross_prices) AS display_gross_prices,
          cfg.prices_entered_with_tax,
          COALESCE(pc_tax.tax_calculation_strategy, cfg.tax_calculation_strategy) AS tax_calculation_strategy,
          ch.default_country AS tax_country
        FROM public.tax_taxclass tc
        LEFT JOIN public.tax_taxclasscountryrate r
          ON r.tax_class_id = tc.id AND r.country = ch.default_country
        LEFT JOIN public.tax_taxclasscountryrate r_def
          ON r_def.tax_class_id = tc.id AND r_def.country = ''
        LEFT JOIN public.tax_taxconfiguration cfg
          ON cfg.channel_id = ch.id
        LEFT JOIN public.tax_taxconfigurationpercountry pc_tax
          ON pc_tax.tax_configuration_id = cfg.id AND pc_tax.country = ch.default_country
        WHERE tc.id = p.tax_class_id
      ) tax ON true
      -- Category path (root → leaf) via treebeard lft/rght. Excludes Saleor's
      -- sentinel "Default Category" (tree_id = 0). Last element is the product's
      -- own (immediate) category; first element is the root.
      LEFT JOIN LATERAL (
        SELECT COALESCE(jsonb_agg(
          jsonb_build_object('id', anc.id, 'name', anc.name, 'slug', anc.slug, 'level', anc.level)
          ORDER BY anc.lft), '[]'::jsonb) AS category_path
        FROM public.product_category anc
        WHERE anc.tree_id = cat.tree_id
          AND anc.tree_id <> 0
          AND anc.lft <= cat.lft
          AND anc.rght >= cat.rght
      ) catpath ON true
    WHERE pc.is_published = true
      AND (pc.published_at IS NULL OR pc.published_at <= now())
    WITH NO DATA;

    -- Composite unique index required for REFRESH CONCURRENTLY with multi-channel rows
    CREATE UNIQUE INDEX idx_product_details_id_channel ON public.product_details_view USING btree (id, channel_slug);
    -- Non-unique single-column indexes for backward-compatible API lookups
    CREATE INDEX        idx_product_details_id    ON public.product_details_view USING btree (id);
    CREATE INDEX        idx_product_details_slug  ON public.product_details_view USING btree (slug);
    CREATE INDEX        idx_product_details_chan  ON public.product_details_view USING btree (channel_slug);
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════════════════════
-- Schema evolution: drop products_search_view if channel_slug column is absent
-- ════════════════════════════════════════════════════════════════════════════
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'products_search_view')
     AND NOT EXISTS (
       SELECT 1 FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       WHERE c.relname = 'products_search_view'
         AND a.attname = 'channel_slug'
         AND a.attnum > 0
         AND NOT a.attisdropped
     ) THEN
    DROP MATERIALIZED VIEW public.products_search_view;
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════════════════════
-- Schema evolution: drop products_search_view if tax/category-path columns are
-- absent (read-model predates tax + category hierarchy support)
-- ════════════════════════════════════════════════════════════════════════════
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'products_search_view')
     AND NOT EXISTS (
       SELECT 1 FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       WHERE c.relname = 'products_search_view'
         AND a.attname = 'tax_rate'
         AND a.attnum > 0
         AND NOT a.attisdropped
     ) THEN
    DROP MATERIALIZED VIEW public.products_search_view;
  END IF;
END $$;

-- Schema evolution: drop products_search_view if the seo_title column is
-- absent (read-model predates SEO title support — needed for canonical slugs)
-- ════════════════════════════════════════════════════════════════════════════
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'products_search_view')
     AND NOT EXISTS (
       SELECT 1 FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       WHERE c.relname = 'products_search_view'
         AND a.attname = 'seo_title'
         AND a.attnum > 0
         AND NOT a.attisdropped
     ) THEN
    DROP MATERIALIZED VIEW public.products_search_view;
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════════════════════
-- Schema evolution: drop products_search_view if the Saleor publication
-- columns are absent (read-model predates publication controls:
-- published_at / available_for_purchase_at / visible_in_listings)
-- ════════════════════════════════════════════════════════════════════════════
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'products_search_view')
     AND NOT EXISTS (
       SELECT 1 FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       WHERE c.relname = 'products_search_view'
         AND a.attname = 'published_at'
         AND a.attnum > 0
         AND NOT a.attisdropped
     ) THEN
    DROP MATERIALIZED VIEW public.products_search_view;
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════════════════════
-- Schema evolution: drop products_search_view if the discounted/base price
-- columns are absent (read-model predates discount support — see the
-- product_details_view evolution block for the full rationale).
-- ════════════════════════════════════════════════════════════════════════════
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'products_search_view')
     AND NOT EXISTS (
       SELECT 1 FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       WHERE c.relname = 'products_search_view'
         AND a.attname = 'min_price_amount'
         AND a.attnum > 0
         AND NOT a.attisdropped
     ) THEN
    DROP MATERIALIZED VIEW public.products_search_view;
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════════════════════
-- Schema evolution: drop products_search_view if the variant_names column is
-- absent (search_vector predates indexing variant names — a query for a word
-- that only appears in a variant name, e.g. "تستر", returned no results).
-- ════════════════════════════════════════════════════════════════════════════
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'products_search_view')
     AND NOT EXISTS (
       SELECT 1 FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       WHERE c.relname = 'products_search_view'
         AND a.attname = 'variant_names'
         AND a.attnum > 0
         AND NOT a.attisdropped
     ) THEN
    DROP MATERIALIZED VIEW public.products_search_view;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname = 'products_search_view') THEN
    CREATE MATERIALIZED VIEW public.products_search_view AS
     SELECT p.id, p.name, p.slug, p.seo_title, p.rating, p.created_at, p.category_id,
        cat.name AS category_name, cat.slug AS category_slug,
        ch.slug AS channel_slug,
        pc.is_published,
        pc.published_at,
        pc.available_for_purchase_at,
        pc.visible_in_listings,
        COALESCE(stock.total_stock, 0::bigint) AS total_stock,
        (pc.is_published AND COALESCE(stock.total_stock, 0::bigint) > 0) AS is_available,
        price.min_price, price.max_price, price.min_price_amount, price.max_price_amount,
        price.currency,
        limitinfo.max_quantity_limit_per_customer,
        media.thumbnail_url, media.thumbnail_alt,
        vnames.variant_names,
        (setweight(to_tsvector('english', COALESCE(p.name, '')::text), 'A') ||
         setweight(to_tsvector('english', COALESCE(p.description_plaintext, '')), 'B') ||
         setweight(to_tsvector('english', COALESCE(cat.name, '')), 'B') ||
         setweight(to_tsvector('english', COALESCE(vnames.variant_names, '')), 'C')) AS search_vector,
        attrs.attrs AS dynamic_attributes,
        tax.tax_rate, tax.tax_class_name, tax.charge_taxes, tax.display_gross_prices,
        tax.prices_entered_with_tax, tax.tax_calculation_strategy, tax.tax_country,
        catpath.category_path
      FROM public.product_product p
      JOIN public.product_productchannellisting pc ON p.id = pc.product_id
      JOIN public.channel_channel ch ON ch.id = pc.channel_id
      LEFT JOIN public.product_category cat ON p.category_id = cat.id
      LEFT JOIN LATERAL (
        SELECT sum(ws.quantity - ws.quantity_allocated) AS total_stock
        FROM public.product_productvariant pv
        JOIN public.warehouse_stock ws ON pv.id = ws.product_variant_id
        WHERE pv.product_id = p.id
      ) stock ON true
      -- Selling vs undiscounted base price (see product_details_view comment)
      LEFT JOIN LATERAL (
        SELECT min(COALESCE(pvc.discounted_price_amount, pvc.price_amount)) AS min_price,
          max(COALESCE(pvc.discounted_price_amount, pvc.price_amount)) AS max_price,
          min(pvc.price_amount) AS min_price_amount,
          max(pvc.price_amount) AS max_price_amount,
          (SELECT currency FROM public.product_productvariantchannellisting
           WHERE channel_id = pc.channel_id
             AND variant_id IN (SELECT id FROM public.product_productvariant WHERE product_id = p.id)
           LIMIT 1) AS currency
        FROM public.product_productvariant pv
        JOIN public.product_productvariantchannellisting pvc
          ON pv.id = pvc.variant_id AND pvc.channel_id = pc.channel_id
        WHERE pv.product_id = p.id
      ) price ON true
      -- Highest per-variant checkout quantity limit (null when unset on all)
      LEFT JOIN LATERAL (
        SELECT max(pv.quantity_limit_per_customer) AS max_quantity_limit_per_customer
        FROM public.product_productvariant pv
        WHERE pv.product_id = p.id
      ) limitinfo ON true
      -- All variant names, space-joined — so a search term that only appears
      -- in a variant name (e.g. "تستر پارس") still finds the product.
      LEFT JOIN LATERAL (
        SELECT string_agg(pv.name, ' ' ORDER BY pv.id) AS variant_names
        FROM public.product_productvariant pv
        WHERE pv.product_id = p.id
      ) vnames ON true
      LEFT JOIN LATERAL (
        SELECT pm.image AS thumbnail_url, pm.alt AS thumbnail_alt
        FROM public.product_productmedia pm
        WHERE pm.product_id = p.id AND pm.type::text = 'IMAGE'
        ORDER BY pm.sort_order LIMIT 1
      ) media ON true
      LEFT JOIN LATERAL (
        SELECT COALESCE(jsonb_object_agg(
          a.slug,
          (SELECT COALESCE(jsonb_agg(av.name ORDER BY av.id, av.slug), '[]'::jsonb)
           FROM public.attribute_attributevalue av
           WHERE av.attribute_id = a.id
             AND av.id IN (SELECT apa.value_id
                           FROM public.attribute_assignedproductattributevalue apa
                           WHERE apa.product_id = p.id))
        ), '{}'::jsonb) AS attrs
        FROM (
          SELECT DISTINCT av.attribute_id AS id
          FROM public.attribute_assignedproductattributevalue apa
          JOIN public.attribute_attributevalue av ON av.id = apa.value_id
          WHERE apa.product_id = p.id
        ) adist
        JOIN public.attribute_attribute a ON a.id = adist.id
      ) attrs ON true
      -- Tax: resolved entirely from Saleor's own configuration (see comment in
      -- product_details_view for the exact resolution rules).
      LEFT JOIN LATERAL (
        SELECT
          tc.name AS tax_class_name,
          COALESCE(r.rate, r_def.rate) AS tax_rate,
          COALESCE(pc_tax.charge_taxes, cfg.charge_taxes) AS charge_taxes,
          COALESCE(pc_tax.display_gross_prices, cfg.display_gross_prices) AS display_gross_prices,
          cfg.prices_entered_with_tax,
          COALESCE(pc_tax.tax_calculation_strategy, cfg.tax_calculation_strategy) AS tax_calculation_strategy,
          ch.default_country AS tax_country
        FROM public.tax_taxclass tc
        LEFT JOIN public.tax_taxclasscountryrate r
          ON r.tax_class_id = tc.id AND r.country = ch.default_country
        LEFT JOIN public.tax_taxclasscountryrate r_def
          ON r_def.tax_class_id = tc.id AND r_def.country = ''
        LEFT JOIN public.tax_taxconfiguration cfg
          ON cfg.channel_id = ch.id
        LEFT JOIN public.tax_taxconfigurationpercountry pc_tax
          ON pc_tax.tax_configuration_id = cfg.id AND pc_tax.country = ch.default_country
        WHERE tc.id = p.tax_class_id
      ) tax ON true
      -- Category path (root → leaf) via treebeard lft/rght (see product_details_view).
      LEFT JOIN LATERAL (
        SELECT COALESCE(jsonb_agg(
          jsonb_build_object('id', anc.id, 'name', anc.name, 'slug', anc.slug, 'level', anc.level)
          ORDER BY anc.lft), '[]'::jsonb) AS category_path
        FROM public.product_category anc
        WHERE anc.tree_id = cat.tree_id
          AND anc.tree_id <> 0
          AND anc.lft <= cat.lft
          AND anc.rght >= cat.rght
      ) catpath ON true
    WHERE pc.is_published = true
      AND pc.visible_in_listings = true
      AND (pc.published_at IS NULL OR pc.published_at <= now())
    WITH NO DATA;

    -- Composite unique index required for REFRESH CONCURRENTLY
    CREATE UNIQUE INDEX IF NOT EXISTS idx_products_search_id_channel ON public.products_search_view USING btree (id, channel_slug);
    -- Non-unique single-column indexes for backward-compatible lookups
    CREATE INDEX IF NOT EXISTS idx_products_search_id      ON public.products_search_view USING btree (id);
    CREATE INDEX IF NOT EXISTS idx_products_search_chan    ON public.products_search_view USING btree (channel_slug);
    CREATE INDEX IF NOT EXISTS idx_products_search_created ON public.products_search_view USING btree (created_at DESC, id);
    CREATE INDEX IF NOT EXISTS idx_products_search_price   ON public.products_search_view USING btree (min_price, max_price);
    CREATE INDEX IF NOT EXISTS idx_products_search_search  ON public.products_search_view USING gin (search_vector);
    CREATE INDEX IF NOT EXISTS idx_products_search_attrs   ON public.products_search_view USING gin (dynamic_attributes);
    -- Trigram GIN indexes for fuzzy/typo-tolerant search (pg_trgm). Restore Fuse.js-like threshold 0.4 behavior.
    CREATE INDEX IF NOT EXISTS idx_products_search_name_trgm          ON public.products_search_view USING gin (name gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_products_search_variant_names_trgm ON public.products_search_view USING gin (variant_names gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_products_search_category_name_trgm ON public.products_search_view USING gin (category_name gin_trgm_ops);
  END IF;
END $$;

-- Trigram index for category ILIKE + similarity (outside the view guard — idempotent even if view exists)
CREATE INDEX IF NOT EXISTS idx_product_category_name_trgm ON public.product_category USING gin (name gin_trgm_ops);
`;
