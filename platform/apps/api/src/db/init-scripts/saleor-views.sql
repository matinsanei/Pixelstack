--
-- PostgreSQL database dump
--


-- Dumped from database version 15.15
-- Dumped by pg_dump version 15.15

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

-- Idempotent: drop and recreate if views don't exist
DROP MATERIALIZED VIEW IF EXISTS public.product_details_view;
DROP MATERIALIZED VIEW IF EXISTS public.products_search_view;

--
-- Name: product_details_view; Type: MATERIALIZED VIEW; Schema: public; Owner: -
--

CREATE MATERIALIZED VIEW public.product_details_view AS
 SELECT p.id,
    p.name,
    p.slug,
    p.description_plaintext AS description,
    p.seo_title,
    p.seo_description,
    p.rating,
    p.created_at,
    p.updated_at,
    cat.id AS category_id,
    cat.name AS category_name,
    cat.slug AS category_slug,
    pc.is_published,
    COALESCE(stock.total_stock, (0)::bigint) AS total_stock,
    (pc.is_published AND (COALESCE(stock.total_stock, (0)::bigint) > 0)) AS is_available,
    price.min_price,
    price.max_price,
    price.currency,
    ( SELECT pm.image
           FROM public.product_productmedia pm
          WHERE ((pm.product_id = p.id) AND ((pm.type)::text = 'IMAGE'::text))
          ORDER BY pm.sort_order
         LIMIT 1) AS thumbnail_url,
    media.media_json,
    variants.variants_json,
    attrs.attributes_json
   FROM (((((((public.product_product p
     JOIN public.product_productchannellisting pc ON (((p.id = pc.product_id) AND (pc.channel_id = ( SELECT channel_channel.id
           FROM public.channel_channel
          WHERE ((channel_channel.slug)::text = 'default-channel'::text))))))
     LEFT JOIN public.product_category cat ON ((p.category_id = cat.id)))
     LEFT JOIN LATERAL ( SELECT sum((ws.quantity - ws.quantity_allocated)) AS total_stock
           FROM (public.product_productvariant pv
             JOIN public.warehouse_stock ws ON ((pv.id = ws.product_variant_id)))
          WHERE (pv.product_id = p.id)) stock ON (true))
     LEFT JOIN LATERAL ( SELECT min(pvc.price_amount) AS min_price,
            max(pvc.price_amount) AS max_price,
            ( SELECT product_productvariantchannellisting.currency
                   FROM public.product_productvariantchannellisting
                  WHERE ((product_productvariantchannellisting.channel_id = pc.channel_id) AND (product_productvariantchannellisting.variant_id IN ( SELECT product_productvariant.id
                           FROM public.product_productvariant
                          WHERE (product_productvariant.product_id = p.id))))
                 LIMIT 1) AS currency
           FROM (public.product_productvariant pv
             JOIN public.product_productvariantchannellisting pvc ON (((pv.id = pvc.variant_id) AND (pvc.channel_id = pc.channel_id))))
          WHERE (pv.product_id = p.id)) price ON (true))
     LEFT JOIN LATERAL ( SELECT jsonb_agg(jsonb_build_object('url', pm.image, 'alt', pm.alt, 'type', pm.type, 'sort_order', pm.sort_order) ORDER BY pm.sort_order) AS media_json
           FROM public.product_productmedia pm
          WHERE (pm.product_id = p.id)) media ON (true))
     LEFT JOIN LATERAL ( SELECT jsonb_agg(jsonb_build_object('id', pv.id, 'name', pv.name, 'sku', pv.sku, 'quantity_available', COALESCE(( SELECT sum((ws2.quantity - ws2.quantity_allocated)) AS sum
                   FROM public.warehouse_stock ws2
                  WHERE (ws2.product_variant_id = pv.id)), (0)::bigint), 'price', ( SELECT pvc2.price_amount
                   FROM public.product_productvariantchannellisting pvc2
                  WHERE ((pvc2.variant_id = pv.id) AND (pvc2.channel_id = pc.channel_id))
                 LIMIT 1), 'currency', ( SELECT pvc2.currency
                   FROM public.product_productvariantchannellisting pvc2
                  WHERE ((pvc2.variant_id = pv.id) AND (pvc2.channel_id = pc.channel_id))
                 LIMIT 1)) ORDER BY pv.sort_order) AS variants_json
           FROM public.product_productvariant pv
          WHERE (pv.product_id = p.id)) variants ON (true))
     LEFT JOIN LATERAL ( SELECT jsonb_object_agg(aa.slug, av.name) AS attributes_json
           FROM ((public.attribute_assignedproductattributevalue apa
             JOIN public.attribute_attributevalue av ON ((apa.value_id = av.id)))
             JOIN public.attribute_attribute aa ON ((av.attribute_id = aa.id)))
          WHERE (apa.product_id = p.id)) attrs ON (true))
  WHERE (pc.is_published = true)
  WITH NO DATA;


--
-- Name: products_search_view; Type: MATERIALIZED VIEW; Schema: public; Owner: -
--

CREATE MATERIALIZED VIEW public.products_search_view AS
 SELECT p.id,
    p.name,
    p.slug,
    p.rating,
    p.created_at,
    p.category_id,
    cat.name AS category_name,
    cat.slug AS category_slug,
    pc.is_published,
    COALESCE(stock.total_stock, (0)::bigint) AS total_stock,
    (pc.is_published AND (COALESCE(stock.total_stock, (0)::bigint) > 0)) AS is_available,
    price.min_price,
    price.max_price,
    price.currency,
    media.thumbnail_url,
    media.thumbnail_alt,
    (setweight(to_tsvector('english'::regconfig, (COALESCE(p.name, ''::character varying))::text), 'A'::"char") || setweight(to_tsvector('english'::regconfig, COALESCE(p.description_plaintext, ''::text)), 'B'::"char")) AS search_vector,
    attrs.attrs AS dynamic_attributes
   FROM ((((((public.product_product p
     JOIN public.product_productchannellisting pc ON (((p.id = pc.product_id) AND (pc.channel_id = ( SELECT channel_channel.id
           FROM public.channel_channel
          WHERE ((channel_channel.slug)::text = 'default-channel'::text))))))
     LEFT JOIN public.product_category cat ON ((p.category_id = cat.id)))
     LEFT JOIN LATERAL ( SELECT sum((ws.quantity - ws.quantity_allocated)) AS total_stock
           FROM (public.product_productvariant pv
             JOIN public.warehouse_stock ws ON ((pv.id = ws.product_variant_id)))
          WHERE (pv.product_id = p.id)) stock ON (true))
     LEFT JOIN LATERAL ( SELECT min(pvc.price_amount) AS min_price,
            max(pvc.price_amount) AS max_price,
            ( SELECT product_productvariantchannellisting.currency
                   FROM public.product_productvariantchannellisting
                  WHERE ((product_productvariantchannellisting.channel_id = pc.channel_id) AND (product_productvariantchannellisting.variant_id IN ( SELECT product_productvariant.id
                           FROM public.product_productvariant
                          WHERE (product_productvariant.product_id = p.id))))
                 LIMIT 1) AS currency
           FROM (public.product_productvariant pv
             JOIN public.product_productvariantchannellisting pvc ON (((pv.id = pvc.variant_id) AND (pvc.channel_id = pc.channel_id))))
          WHERE (pv.product_id = p.id)) price ON (true))
     LEFT JOIN LATERAL ( SELECT pm.image AS thumbnail_url,
            pm.alt AS thumbnail_alt
           FROM public.product_productmedia pm
          WHERE ((pm.product_id = p.id) AND ((pm.type)::text = 'IMAGE'::text))
          ORDER BY pm.sort_order
         LIMIT 1) media ON (true))
     LEFT JOIN LATERAL ( SELECT jsonb_object_agg(aa.slug, av.name) AS attrs
           FROM ((public.attribute_assignedproductattributevalue apa
             JOIN public.attribute_attributevalue av ON ((apa.value_id = av.id)))
             JOIN public.attribute_attribute aa ON ((av.attribute_id = aa.id)))
          WHERE (apa.product_id = p.id)) attrs ON (true))
  WHERE (pc.is_published = true)
  WITH NO DATA;


--
-- Name: idx_product_details_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_product_details_id ON public.product_details_view USING btree (id);


--
-- Name: idx_product_details_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_details_slug ON public.product_details_view USING btree (slug);


--
-- Name: idx_products_search_attrs; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_search_attrs ON public.products_search_view USING gin (dynamic_attributes);


--
-- Name: idx_products_search_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_search_created ON public.products_search_view USING btree (created_at DESC, id);


--
-- Name: idx_products_search_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_products_search_id ON public.products_search_view USING btree (id);


--
-- Name: idx_products_search_price; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_search_price ON public.products_search_view USING btree (min_price, max_price);


--
-- Name: idx_products_search_search; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_search_search ON public.products_search_view USING gin (search_vector);


--
-- Name: product_details_view; Type: MATERIALIZED VIEW DATA; Schema: public; Owner: -
--

REFRESH MATERIALIZED VIEW public.product_details_view;


--
-- Name: products_search_view; Type: MATERIALIZED VIEW DATA; Schema: public; Owner: -
--

REFRESH MATERIALIZED VIEW public.products_search_view;


--
-- PostgreSQL database dump complete
--


