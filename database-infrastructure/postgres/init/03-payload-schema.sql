-- =============================================================================
-- PixelStack Enterprise — Payload CMS schema (03-payload-schema.sql)
-- -----------------------------------------------------------------------------
-- WHAT:    Schema-only snapshot of `payload_cms_db` (tables, enums, indexes,
--          FKs, sequences). Applied automatically on FRESH postgres volumes,
--          right after 02-init-payload-db.sh creates the database.
-- WHY:     The production Payload image runs with NODE_ENV=production, where
--          Payload's dev schema-push is DISABLED. Without this file a wiped
--          database would boot an empty CMS that immediately crashes.
-- REGEN:   After ANY payload-cms schema change, regenerate with:
--   docker exec pixelstack_postgres_primary pg_dump --schema-only \
--     --no-owner --no-privileges -U pixelstack -d payload_cms_db \
--     | python3 -c "import sys; sys.stdout.write(open('/dev/stdin').read())" \
--     > database-infrastructure/postgres/init/03-payload-schema.sql
--   ...then re-add this header + the \c line below (they are stripped by pg_dump).
-- NOTE:    \c switches the init session to payload_cms_db (initdb .sql files
--          otherwise run against $POSTGRES_DB).
-- =============================================================================

\c payload_cms_db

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

--
-- Name: enum__animated_badges_v_version_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum__animated_badges_v_version_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum__authors_v_version_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum__authors_v_version_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum__category_overview_v_version_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum__category_overview_v_version_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum__category_pages_v_version_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum__category_pages_v_version_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum__information_pages_v_version_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum__information_pages_v_version_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum__pages_v_version_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum__pages_v_version_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum__posts_v_version_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum__posts_v_version_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum__product_pages_v_version_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum__product_pages_v_version_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum_animated_badges_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_animated_badges_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum_authors_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_authors_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum_banners_position; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_banners_position AS ENUM (
    'hero',
    'category',
    'sidebar',
    'popup'
);


--
-- Name: enum_category_overview_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_category_overview_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum_category_pages_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_category_pages_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum_information_pages_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_information_pages_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum_pages_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_pages_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum_posts_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_posts_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum_product_pages_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_product_pages_status AS ENUM (
    'draft',
    'published'
);


--
-- Name: enum_tenants_plan; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_tenants_plan AS ENUM (
    'free',
    'startup',
    'pro',
    'enterprise'
);


--
-- Name: enum_users_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_users_role AS ENUM (
    'super-admin',
    'tenant-admin',
    'editor',
    'author'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: _animated_badges_v; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._animated_badges_v (
    id integer NOT NULL,
    parent_id integer,
    version_titleh1 character varying,
    version_titleh2 character varying,
    version_titleh3 character varying,
    version_lottie_file_id integer,
    version_card_slug character varying,
    version_updated_at timestamp(3) with time zone,
    version_created_at timestamp(3) with time zone,
    version__status public.enum__animated_badges_v_version_status DEFAULT 'draft'::public.enum__animated_badges_v_version_status,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    latest boolean,
    autosave boolean,
    version_tenant_id integer
);


--
-- Name: _animated_badges_v_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._animated_badges_v_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _animated_badges_v_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._animated_badges_v_id_seq OWNED BY public._animated_badges_v.id;


--
-- Name: _authors_v; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._authors_v (
    id integer NOT NULL,
    parent_id integer,
    version_name character varying,
    version_avatar_id integer,
    version_updated_at timestamp(3) with time zone,
    version_created_at timestamp(3) with time zone,
    version__status public.enum__authors_v_version_status DEFAULT 'draft'::public.enum__authors_v_version_status,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    latest boolean,
    autosave boolean,
    version_tenant_id integer
);


--
-- Name: _authors_v_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._authors_v_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _authors_v_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._authors_v_id_seq OWNED BY public._authors_v.id;


--
-- Name: _category_overview_v; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._category_overview_v (
    id integer NOT NULL,
    parent_id integer,
    version_tenant_id integer,
    version_hero_title character varying,
    version_hero_subtitle character varying,
    version_hero_image_id integer,
    version_updated_at timestamp(3) with time zone,
    version_created_at timestamp(3) with time zone,
    version__status public.enum__category_overview_v_version_status DEFAULT 'draft'::public.enum__category_overview_v_version_status,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    latest boolean,
    autosave boolean
);


--
-- Name: _category_overview_v_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._category_overview_v_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _category_overview_v_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._category_overview_v_id_seq OWNED BY public._category_overview_v.id;


--
-- Name: _category_pages_v; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._category_pages_v (
    id integer NOT NULL,
    parent_id integer,
    version_category_id integer,
    version_hero_title character varying,
    version_hero_subtitle character varying,
    version_hero_image_id integer,
    version_featured_products_title character varying,
    version_featured_products_subtitle character varying,
    version_updated_at timestamp(3) with time zone,
    version_created_at timestamp(3) with time zone,
    version__status public.enum__category_pages_v_version_status DEFAULT 'draft'::public.enum__category_pages_v_version_status,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    latest boolean,
    autosave boolean,
    version_tenant_id integer
);


--
-- Name: _category_pages_v_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._category_pages_v_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _category_pages_v_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._category_pages_v_id_seq OWNED BY public._category_pages_v.id;


--
-- Name: _cs_cats_v; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._cs_cats_v (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    title character varying,
    link character varying,
    _uuid character varying
);


--
-- Name: _cs_cats_v_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._cs_cats_v_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _cs_cats_v_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._cs_cats_v_id_seq OWNED BY public._cs_cats_v.id;


--
-- Name: _fp_prods_v; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._fp_prods_v (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    saleor_id character varying,
    _uuid character varying
);


--
-- Name: _fp_prods_v_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._fp_prods_v_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _fp_prods_v_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._fp_prods_v_id_seq OWNED BY public._fp_prods_v.id;


--
-- Name: _information_pages_v; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._information_pages_v (
    id integer NOT NULL,
    parent_id integer,
    version_title character varying,
    version_slug character varying,
    version_content jsonb,
    version_seo_title character varying,
    version_seo_description character varying,
    version_updated_at timestamp(3) with time zone,
    version_created_at timestamp(3) with time zone,
    version__status public.enum__information_pages_v_version_status DEFAULT 'draft'::public.enum__information_pages_v_version_status,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    latest boolean,
    autosave boolean,
    version_tenant_id integer
);


--
-- Name: _information_pages_v_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._information_pages_v_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _information_pages_v_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._information_pages_v_id_seq OWNED BY public._information_pages_v.id;


--
-- Name: _pages_v; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v (
    id integer NOT NULL,
    parent_id integer,
    version_tenant_id integer,
    version_title character varying,
    version_slug character varying,
    version_content jsonb,
    version_seo_meta_title character varying,
    version_seo_meta_description character varying,
    version_seo_og_image_id integer,
    version_status public.enum__pages_v_version_status DEFAULT 'draft'::public.enum__pages_v_version_status,
    version_updated_at timestamp(3) with time zone,
    version_created_at timestamp(3) with time zone,
    version__status public.enum__pages_v_version_status DEFAULT 'draft'::public.enum__pages_v_version_status,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    latest boolean,
    autosave boolean
);


--
-- Name: _pages_v_blocks_artemis_block; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_artemis_block (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    component_id character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_artemis_block_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_artemis_block_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_artemis_block_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_artemis_block_id_seq OWNED BY public._pages_v_blocks_artemis_block.id;


--
-- Name: _pages_v_blocks_brand_slider; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_brand_slider (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_brand_slider_brand_logo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_brand_slider_brand_logo (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    name character varying,
    link character varying,
    _uuid character varying
);


--
-- Name: _pages_v_blocks_brand_slider_brand_logo_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_brand_slider_brand_logo_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_brand_slider_brand_logo_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_brand_slider_brand_logo_id_seq OWNED BY public._pages_v_blocks_brand_slider_brand_logo.id;


--
-- Name: _pages_v_blocks_brand_slider_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_brand_slider_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_brand_slider_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_brand_slider_id_seq OWNED BY public._pages_v_blocks_brand_slider.id;


--
-- Name: _pages_v_blocks_card; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_card (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    link character varying,
    button_text character varying,
    background_color character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_card_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_card_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_card_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_card_id_seq OWNED BY public._pages_v_blocks_card.id;


--
-- Name: _pages_v_blocks_card_showcase; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_card_showcase (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_card_showcase_card; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_card_showcase_card (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    title character varying,
    link character varying,
    button_text character varying,
    background_color character varying,
    _uuid character varying
);


--
-- Name: _pages_v_blocks_card_showcase_card_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_card_showcase_card_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_card_showcase_card_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_card_showcase_card_id_seq OWNED BY public._pages_v_blocks_card_showcase_card.id;


--
-- Name: _pages_v_blocks_card_showcase_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_card_showcase_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_card_showcase_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_card_showcase_id_seq OWNED BY public._pages_v_blocks_card_showcase.id;


--
-- Name: _pages_v_blocks_categories_block; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_categories_block (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    link character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_categories_block_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_categories_block_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_categories_block_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_categories_block_id_seq OWNED BY public._pages_v_blocks_categories_block.id;


--
-- Name: _pages_v_blocks_category_showcase; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_category_showcase (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_category_showcase_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_category_showcase_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_category_showcase_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_category_showcase_id_seq OWNED BY public._pages_v_blocks_category_showcase.id;


--
-- Name: _pages_v_blocks_daily_deal; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_daily_deal (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    end_date character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_daily_deal_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_daily_deal_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_daily_deal_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_daily_deal_id_seq OWNED BY public._pages_v_blocks_daily_deal.id;


--
-- Name: _pages_v_blocks_daily_deal_product; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_daily_deal_product (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    saleor_id character varying,
    _uuid character varying
);


--
-- Name: _pages_v_blocks_daily_deal_product_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_daily_deal_product_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_daily_deal_product_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_daily_deal_product_id_seq OWNED BY public._pages_v_blocks_daily_deal_product.id;


--
-- Name: _pages_v_blocks_featured_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_featured_products (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    subtitle character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_featured_products_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_featured_products_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_featured_products_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_featured_products_id_seq OWNED BY public._pages_v_blocks_featured_products.id;


--
-- Name: _pages_v_blocks_featured_products_prod_id; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_featured_products_prod_id (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    saleor_id character varying,
    _uuid character varying
);


--
-- Name: _pages_v_blocks_featured_products_prod_id_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_featured_products_prod_id_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_featured_products_prod_id_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_featured_products_prod_id_id_seq OWNED BY public._pages_v_blocks_featured_products_prod_id.id;


--
-- Name: _pages_v_blocks_hero_carousel; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_hero_carousel (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_hero_carousel_heroslider; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_hero_carousel_heroslider (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    title character varying,
    subtitle character varying,
    link character varying,
    _uuid character varying
);


--
-- Name: _pages_v_blocks_hero_carousel_heroslider_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_hero_carousel_heroslider_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_hero_carousel_heroslider_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_hero_carousel_heroslider_id_seq OWNED BY public._pages_v_blocks_hero_carousel_heroslider.id;


--
-- Name: _pages_v_blocks_hero_carousel_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_hero_carousel_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_hero_carousel_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_hero_carousel_id_seq OWNED BY public._pages_v_blocks_hero_carousel.id;


--
-- Name: _pages_v_blocks_hero_grid; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_hero_grid (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    main_eyebrow character varying,
    main_title character varying,
    main_subtitle character varying,
    main_description character varying,
    main_button_text character varying,
    main_button_link character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_hero_grid_bottom_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_hero_grid_bottom_cards (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    tag character varying,
    title character varying,
    subtitle character varying,
    link character varying,
    _uuid character varying
);


--
-- Name: _pages_v_blocks_hero_grid_bottom_cards_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_hero_grid_bottom_cards_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_hero_grid_bottom_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_hero_grid_bottom_cards_id_seq OWNED BY public._pages_v_blocks_hero_grid_bottom_cards.id;


--
-- Name: _pages_v_blocks_hero_grid_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_hero_grid_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_hero_grid_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_hero_grid_id_seq OWNED BY public._pages_v_blocks_hero_grid.id;


--
-- Name: _pages_v_blocks_hero_grid_side_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_hero_grid_side_cards (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    tag character varying,
    title character varying,
    subtitle character varying,
    link character varying,
    _uuid character varying
);


--
-- Name: _pages_v_blocks_hero_grid_side_cards_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_hero_grid_side_cards_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_hero_grid_side_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_hero_grid_side_cards_id_seq OWNED BY public._pages_v_blocks_hero_grid_side_cards.id;


--
-- Name: _pages_v_blocks_hot_deals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_hot_deals (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_hot_deals_deals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_hot_deals_deals (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    rank_text character varying,
    deal_info character varying,
    _uuid character varying
);


--
-- Name: _pages_v_blocks_hot_deals_deals_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_hot_deals_deals_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_hot_deals_deals_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_hot_deals_deals_id_seq OWNED BY public._pages_v_blocks_hot_deals_deals.id;


--
-- Name: _pages_v_blocks_hot_deals_deals_product; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_hot_deals_deals_product (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    saleor_id character varying,
    _uuid character varying
);


--
-- Name: _pages_v_blocks_hot_deals_deals_product_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_hot_deals_deals_product_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_hot_deals_deals_product_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_hot_deals_deals_product_id_seq OWNED BY public._pages_v_blocks_hot_deals_deals_product.id;


--
-- Name: _pages_v_blocks_hot_deals_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_hot_deals_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_hot_deals_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_hot_deals_id_seq OWNED BY public._pages_v_blocks_hot_deals.id;


--
-- Name: _pages_v_blocks_icon_grid; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_icon_grid (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_icon_grid_icon_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_icon_grid_icon_item (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    label character varying,
    link character varying,
    _uuid character varying
);


--
-- Name: _pages_v_blocks_icon_grid_icon_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_icon_grid_icon_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_icon_grid_icon_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_icon_grid_icon_item_id_seq OWNED BY public._pages_v_blocks_icon_grid_icon_item.id;


--
-- Name: _pages_v_blocks_icon_grid_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_icon_grid_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_icon_grid_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_icon_grid_id_seq OWNED BY public._pages_v_blocks_icon_grid.id;


--
-- Name: _pages_v_blocks_image_features; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_image_features (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    main_image_id integer,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_image_features_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_image_features_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_image_features_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_image_features_id_seq OWNED BY public._pages_v_blocks_image_features.id;


--
-- Name: _pages_v_blocks_image_features_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_image_features_items (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    icon_id integer,
    title character varying,
    description character varying,
    _uuid character varying
);


--
-- Name: _pages_v_blocks_image_features_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_image_features_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_image_features_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_image_features_items_id_seq OWNED BY public._pages_v_blocks_image_features_items.id;


--
-- Name: _pages_v_blocks_marquee; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_marquee (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_marquee_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_marquee_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_marquee_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_marquee_id_seq OWNED BY public._pages_v_blocks_marquee.id;


--
-- Name: _pages_v_blocks_marquee_tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_marquee_tags (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    title character varying,
    link character varying,
    _uuid character varying
);


--
-- Name: _pages_v_blocks_marquee_tags_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_marquee_tags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_marquee_tags_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_marquee_tags_id_seq OWNED BY public._pages_v_blocks_marquee_tags.id;


--
-- Name: _pages_v_blocks_new_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_new_products (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_new_products_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_new_products_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_new_products_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_new_products_id_seq OWNED BY public._pages_v_blocks_new_products.id;


--
-- Name: _pages_v_blocks_new_products_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_new_products_products (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    saleor_id character varying,
    _uuid character varying
);


--
-- Name: _pages_v_blocks_new_products_products_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_new_products_products_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_new_products_products_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_new_products_products_id_seq OWNED BY public._pages_v_blocks_new_products_products.id;


--
-- Name: _pages_v_blocks_promotional_banner; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_promotional_banner (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    subtitle character varying,
    button_text character varying,
    button_link character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_promotional_banner_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_promotional_banner_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_promotional_banner_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_promotional_banner_id_seq OWNED BY public._pages_v_blocks_promotional_banner.id;


--
-- Name: _pages_v_blocks_searchbar; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_blocks_searchbar (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    subtitle character varying,
    background_classes character varying,
    show_title boolean,
    show_subtitle boolean,
    initial_query character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _pages_v_blocks_searchbar_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_blocks_searchbar_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_blocks_searchbar_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_blocks_searchbar_id_seq OWNED BY public._pages_v_blocks_searchbar.id;


--
-- Name: _pages_v_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_id_seq OWNED BY public._pages_v.id;


--
-- Name: _pages_v_rels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._pages_v_rels (
    id integer NOT NULL,
    "order" integer,
    parent_id integer NOT NULL,
    path character varying NOT NULL,
    media_id integer
);


--
-- Name: _pages_v_rels_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._pages_v_rels_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _pages_v_rels_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._pages_v_rels_id_seq OWNED BY public._pages_v_rels.id;


--
-- Name: _posts_v; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._posts_v (
    id integer NOT NULL,
    parent_id integer,
    version_tenant_id integer,
    version_title character varying,
    version_slug character varying,
    version_excerpt character varying,
    version_content jsonb,
    version_category_id integer,
    version_status public.enum__posts_v_version_status DEFAULT 'draft'::public.enum__posts_v_version_status,
    version_published_at timestamp(3) with time zone,
    version_updated_at timestamp(3) with time zone,
    version_created_at timestamp(3) with time zone,
    version__status public.enum__posts_v_version_status DEFAULT 'draft'::public.enum__posts_v_version_status,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    latest boolean,
    autosave boolean,
    version_author_id integer
);


--
-- Name: _posts_v_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._posts_v_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _posts_v_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._posts_v_id_seq OWNED BY public._posts_v.id;


--
-- Name: _posts_v_version_cover_image; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._posts_v_version_cover_image (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    image_id integer,
    _uuid character varying
);


--
-- Name: _posts_v_version_cover_image_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._posts_v_version_cover_image_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _posts_v_version_cover_image_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._posts_v_version_cover_image_id_seq OWNED BY public._posts_v_version_cover_image.id;


--
-- Name: _posts_v_version_tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._posts_v_version_tags (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    tag character varying,
    _uuid character varying
);


--
-- Name: _posts_v_version_tags_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._posts_v_version_tags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _posts_v_version_tags_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._posts_v_version_tags_id_seq OWNED BY public._posts_v_version_tags.id;


--
-- Name: _product_pages_v; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v (
    id integer NOT NULL,
    parent_id integer,
    version_title character varying,
    version_slug character varying,
    version_updated_at timestamp(3) with time zone,
    version_created_at timestamp(3) with time zone,
    version__status public.enum__product_pages_v_version_status DEFAULT 'draft'::public.enum__product_pages_v_version_status,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    latest boolean,
    autosave boolean,
    version_tenant_id integer
);


--
-- Name: _product_pages_v_blocks_artemis_block; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_artemis_block (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    component_id character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_artemis_block_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_artemis_block_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_artemis_block_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_artemis_block_id_seq OWNED BY public._product_pages_v_blocks_artemis_block.id;


--
-- Name: _product_pages_v_blocks_brand_slider; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_brand_slider (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_brand_slider_brand_logo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_brand_slider_brand_logo (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    name character varying,
    link character varying,
    _uuid character varying
);


--
-- Name: _product_pages_v_blocks_brand_slider_brand_logo_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_brand_slider_brand_logo_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_brand_slider_brand_logo_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_brand_slider_brand_logo_id_seq OWNED BY public._product_pages_v_blocks_brand_slider_brand_logo.id;


--
-- Name: _product_pages_v_blocks_brand_slider_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_brand_slider_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_brand_slider_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_brand_slider_id_seq OWNED BY public._product_pages_v_blocks_brand_slider.id;


--
-- Name: _product_pages_v_blocks_card; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_card (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    link character varying,
    button_text character varying,
    background_color character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_card_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_card_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_card_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_card_id_seq OWNED BY public._product_pages_v_blocks_card.id;


--
-- Name: _product_pages_v_blocks_card_showcase; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_card_showcase (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_card_showcase_card; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_card_showcase_card (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    title character varying,
    link character varying,
    button_text character varying,
    background_color character varying,
    _uuid character varying
);


--
-- Name: _product_pages_v_blocks_card_showcase_card_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_card_showcase_card_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_card_showcase_card_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_card_showcase_card_id_seq OWNED BY public._product_pages_v_blocks_card_showcase_card.id;


--
-- Name: _product_pages_v_blocks_card_showcase_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_card_showcase_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_card_showcase_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_card_showcase_id_seq OWNED BY public._product_pages_v_blocks_card_showcase.id;


--
-- Name: _product_pages_v_blocks_categories_block; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_categories_block (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    link character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_categories_block_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_categories_block_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_categories_block_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_categories_block_id_seq OWNED BY public._product_pages_v_blocks_categories_block.id;


--
-- Name: _product_pages_v_blocks_category_showcase; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_category_showcase (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_category_showcase_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_category_showcase_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_category_showcase_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_category_showcase_id_seq OWNED BY public._product_pages_v_blocks_category_showcase.id;


--
-- Name: _product_pages_v_blocks_daily_deal; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_daily_deal (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    end_date character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_daily_deal_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_daily_deal_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_daily_deal_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_daily_deal_id_seq OWNED BY public._product_pages_v_blocks_daily_deal.id;


--
-- Name: _product_pages_v_blocks_daily_deal_product; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_daily_deal_product (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    saleor_id character varying,
    _uuid character varying
);


--
-- Name: _product_pages_v_blocks_daily_deal_product_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_daily_deal_product_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_daily_deal_product_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_daily_deal_product_id_seq OWNED BY public._product_pages_v_blocks_daily_deal_product.id;


--
-- Name: _product_pages_v_blocks_featured_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_featured_products (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    subtitle character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_featured_products_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_featured_products_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_featured_products_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_featured_products_id_seq OWNED BY public._product_pages_v_blocks_featured_products.id;


--
-- Name: _product_pages_v_blocks_featured_products_prod_id; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_featured_products_prod_id (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    saleor_id character varying,
    _uuid character varying
);


--
-- Name: _product_pages_v_blocks_featured_products_prod_id_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_featured_products_prod_id_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_featured_products_prod_id_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_featured_products_prod_id_id_seq OWNED BY public._product_pages_v_blocks_featured_products_prod_id.id;


--
-- Name: _product_pages_v_blocks_hero_carousel; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_hero_carousel (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_hero_carousel_heroslider; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_hero_carousel_heroslider (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    title character varying,
    subtitle character varying,
    link character varying,
    _uuid character varying
);


--
-- Name: _product_pages_v_blocks_hero_carousel_heroslider_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_hero_carousel_heroslider_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_hero_carousel_heroslider_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_hero_carousel_heroslider_id_seq OWNED BY public._product_pages_v_blocks_hero_carousel_heroslider.id;


--
-- Name: _product_pages_v_blocks_hero_carousel_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_hero_carousel_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_hero_carousel_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_hero_carousel_id_seq OWNED BY public._product_pages_v_blocks_hero_carousel.id;


--
-- Name: _product_pages_v_blocks_hero_grid; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_hero_grid (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    main_eyebrow character varying,
    main_title character varying,
    main_subtitle character varying,
    main_description character varying,
    main_button_text character varying,
    main_button_link character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_hero_grid_bottom_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_hero_grid_bottom_cards (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    tag character varying,
    title character varying,
    subtitle character varying,
    link character varying,
    _uuid character varying
);


--
-- Name: _product_pages_v_blocks_hero_grid_bottom_cards_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_hero_grid_bottom_cards_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_hero_grid_bottom_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_hero_grid_bottom_cards_id_seq OWNED BY public._product_pages_v_blocks_hero_grid_bottom_cards.id;


--
-- Name: _product_pages_v_blocks_hero_grid_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_hero_grid_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_hero_grid_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_hero_grid_id_seq OWNED BY public._product_pages_v_blocks_hero_grid.id;


--
-- Name: _product_pages_v_blocks_hero_grid_side_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_hero_grid_side_cards (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    tag character varying,
    title character varying,
    subtitle character varying,
    link character varying,
    _uuid character varying
);


--
-- Name: _product_pages_v_blocks_hero_grid_side_cards_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_hero_grid_side_cards_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_hero_grid_side_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_hero_grid_side_cards_id_seq OWNED BY public._product_pages_v_blocks_hero_grid_side_cards.id;


--
-- Name: _product_pages_v_blocks_hot_deals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_hot_deals (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_hot_deals_deals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_hot_deals_deals (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    rank_text character varying,
    deal_info character varying,
    _uuid character varying
);


--
-- Name: _product_pages_v_blocks_hot_deals_deals_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_hot_deals_deals_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_hot_deals_deals_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_hot_deals_deals_id_seq OWNED BY public._product_pages_v_blocks_hot_deals_deals.id;


--
-- Name: _product_pages_v_blocks_hot_deals_deals_product; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_hot_deals_deals_product (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    saleor_id character varying,
    _uuid character varying
);


--
-- Name: _product_pages_v_blocks_hot_deals_deals_product_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_hot_deals_deals_product_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_hot_deals_deals_product_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_hot_deals_deals_product_id_seq OWNED BY public._product_pages_v_blocks_hot_deals_deals_product.id;


--
-- Name: _product_pages_v_blocks_hot_deals_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_hot_deals_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_hot_deals_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_hot_deals_id_seq OWNED BY public._product_pages_v_blocks_hot_deals.id;


--
-- Name: _product_pages_v_blocks_icon_grid; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_icon_grid (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_icon_grid_icon_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_icon_grid_icon_item (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    label character varying,
    link character varying,
    _uuid character varying
);


--
-- Name: _product_pages_v_blocks_icon_grid_icon_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_icon_grid_icon_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_icon_grid_icon_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_icon_grid_icon_item_id_seq OWNED BY public._product_pages_v_blocks_icon_grid_icon_item.id;


--
-- Name: _product_pages_v_blocks_icon_grid_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_icon_grid_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_icon_grid_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_icon_grid_id_seq OWNED BY public._product_pages_v_blocks_icon_grid.id;


--
-- Name: _product_pages_v_blocks_image_features; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_image_features (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    main_image_id integer,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_image_features_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_image_features_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_image_features_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_image_features_id_seq OWNED BY public._product_pages_v_blocks_image_features.id;


--
-- Name: _product_pages_v_blocks_image_features_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_image_features_items (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    icon_id integer,
    title character varying,
    description character varying,
    _uuid character varying
);


--
-- Name: _product_pages_v_blocks_image_features_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_image_features_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_image_features_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_image_features_items_id_seq OWNED BY public._product_pages_v_blocks_image_features_items.id;


--
-- Name: _product_pages_v_blocks_marquee; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_marquee (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_marquee_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_marquee_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_marquee_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_marquee_id_seq OWNED BY public._product_pages_v_blocks_marquee.id;


--
-- Name: _product_pages_v_blocks_marquee_tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_marquee_tags (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    title character varying,
    link character varying,
    _uuid character varying
);


--
-- Name: _product_pages_v_blocks_marquee_tags_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_marquee_tags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_marquee_tags_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_marquee_tags_id_seq OWNED BY public._product_pages_v_blocks_marquee_tags.id;


--
-- Name: _product_pages_v_blocks_new_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_new_products (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_new_products_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_new_products_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_new_products_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_new_products_id_seq OWNED BY public._product_pages_v_blocks_new_products.id;


--
-- Name: _product_pages_v_blocks_new_products_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_new_products_products (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id integer NOT NULL,
    saleor_id character varying,
    _uuid character varying
);


--
-- Name: _product_pages_v_blocks_new_products_products_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_new_products_products_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_new_products_products_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_new_products_products_id_seq OWNED BY public._product_pages_v_blocks_new_products_products.id;


--
-- Name: _product_pages_v_blocks_promotional_banner; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_promotional_banner (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    subtitle character varying,
    button_text character varying,
    button_link character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_promotional_banner_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_promotional_banner_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_promotional_banner_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_promotional_banner_id_seq OWNED BY public._product_pages_v_blocks_promotional_banner.id;


--
-- Name: _product_pages_v_blocks_searchbar; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_blocks_searchbar (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id integer NOT NULL,
    title character varying,
    subtitle character varying,
    background_classes character varying,
    show_title boolean,
    show_subtitle boolean,
    initial_query character varying,
    _uuid character varying,
    block_name character varying
);


--
-- Name: _product_pages_v_blocks_searchbar_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_blocks_searchbar_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_blocks_searchbar_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_blocks_searchbar_id_seq OWNED BY public._product_pages_v_blocks_searchbar.id;


--
-- Name: _product_pages_v_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_id_seq OWNED BY public._product_pages_v.id;


--
-- Name: _product_pages_v_rels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public._product_pages_v_rels (
    id integer NOT NULL,
    "order" integer,
    parent_id integer NOT NULL,
    path character varying NOT NULL,
    media_id integer
);


--
-- Name: _product_pages_v_rels_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public._product_pages_v_rels_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: _product_pages_v_rels_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public._product_pages_v_rels_id_seq OWNED BY public._product_pages_v_rels.id;


--
-- Name: animated_badges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.animated_badges (
    id integer NOT NULL,
    titleh1 character varying,
    titleh2 character varying,
    titleh3 character varying,
    lottie_file_id integer,
    card_slug character varying,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    _status public.enum_animated_badges_status DEFAULT 'draft'::public.enum_animated_badges_status,
    tenant_id integer
);


--
-- Name: animated_badges_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.animated_badges_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: animated_badges_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.animated_badges_id_seq OWNED BY public.animated_badges.id;


--
-- Name: authors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.authors (
    id integer NOT NULL,
    name character varying,
    avatar_id integer,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    _status public.enum_authors_status DEFAULT 'draft'::public.enum_authors_status,
    tenant_id integer
);


--
-- Name: authors_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.authors_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: authors_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.authors_id_seq OWNED BY public.authors.id;


--
-- Name: banners; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.banners (
    id integer NOT NULL,
    tenant_id integer,
    title character varying NOT NULL,
    image_id integer NOT NULL,
    image_mobile_id integer,
    link character varying,
    "position" public.enum_banners_position NOT NULL,
    is_active boolean DEFAULT true,
    start_date timestamp(3) with time zone,
    end_date timestamp(3) with time zone,
    priority numeric DEFAULT 0,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL
);


--
-- Name: banners_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.banners_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: banners_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.banners_id_seq OWNED BY public.banners.id;


--
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id integer NOT NULL,
    tenant_id integer,
    name character varying NOT NULL,
    slug character varying NOT NULL,
    description character varying,
    image_id integer,
    parent_id integer,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    icon_image_id integer,
    link character varying,
    "order" numeric
);


--
-- Name: categories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: categories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.categories_id_seq OWNED BY public.categories.id;


--
-- Name: category_overview; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.category_overview (
    id integer NOT NULL,
    hero_title character varying,
    hero_subtitle character varying,
    hero_image_id integer,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    tenant_id integer,
    _status public.enum_category_overview_status DEFAULT 'draft'::public.enum_category_overview_status
);


--
-- Name: category_overview_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.category_overview_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: category_overview_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.category_overview_id_seq OWNED BY public.category_overview.id;


--
-- Name: category_pages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.category_pages (
    id integer NOT NULL,
    category_id integer,
    hero_title character varying,
    hero_subtitle character varying,
    hero_image_id integer,
    featured_products_title character varying,
    featured_products_subtitle character varying,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    _status public.enum_category_pages_status DEFAULT 'draft'::public.enum_category_pages_status,
    tenant_id integer
);


--
-- Name: category_pages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.category_pages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: category_pages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.category_pages_id_seq OWNED BY public.category_pages.id;


--
-- Name: cs_cats; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cs_cats (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    title character varying,
    link character varying
);


--
-- Name: fp_prods; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fp_prods (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id character varying NOT NULL,
    saleor_id character varying
);


--
-- Name: information_pages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.information_pages (
    id integer NOT NULL,
    title character varying,
    slug character varying,
    content jsonb,
    seo_title character varying,
    seo_description character varying,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    _status public.enum_information_pages_status DEFAULT 'draft'::public.enum_information_pages_status,
    tenant_id integer
);


--
-- Name: information_pages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.information_pages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: information_pages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.information_pages_id_seq OWNED BY public.information_pages.id;


--
-- Name: media; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.media (
    id integer NOT NULL,
    tenant_id integer,
    alt character varying NOT NULL,
    caption character varying,
    prefix character varying DEFAULT 'payload-uploads'::character varying,
    _objectkey character varying,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    url character varying,
    thumbnail_u_r_l character varying,
    filename character varying,
    mime_type character varying,
    filesize numeric,
    width numeric,
    height numeric,
    focal_x numeric,
    focal_y numeric
);


--
-- Name: media_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.media_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: media_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.media_id_seq OWNED BY public.media.id;


--
-- Name: menus; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.menus (
    id integer NOT NULL,
    tenant_id integer,
    name character varying NOT NULL,
    identifier character varying NOT NULL,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL
);


--
-- Name: menus_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.menus_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: menus_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.menus_id_seq OWNED BY public.menus.id;


--
-- Name: menus_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.menus_items (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id character varying NOT NULL,
    label character varying NOT NULL,
    link character varying NOT NULL,
    icon character varying
);


--
-- Name: menus_items_children; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.menus_items_children (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    label character varying NOT NULL,
    link character varying NOT NULL
);


--
-- Name: pages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages (
    id integer NOT NULL,
    tenant_id integer,
    title character varying,
    slug character varying,
    content jsonb,
    seo_meta_title character varying,
    seo_meta_description character varying,
    seo_og_image_id integer,
    status public.enum_pages_status DEFAULT 'draft'::public.enum_pages_status,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    _status public.enum_pages_status DEFAULT 'draft'::public.enum_pages_status
);


--
-- Name: pages_blocks_artemis_block; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_artemis_block (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    component_id character varying,
    block_name character varying
);


--
-- Name: pages_blocks_brand_slider; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_brand_slider (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    block_name character varying
);


--
-- Name: pages_blocks_brand_slider_brand_logo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_brand_slider_brand_logo (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    name character varying,
    link character varying
);


--
-- Name: pages_blocks_card; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_card (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    link character varying,
    button_text character varying,
    background_color character varying,
    block_name character varying
);


--
-- Name: pages_blocks_card_showcase; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_card_showcase (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    block_name character varying
);


--
-- Name: pages_blocks_card_showcase_card; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_card_showcase_card (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    title character varying,
    link character varying,
    button_text character varying,
    background_color character varying
);


--
-- Name: pages_blocks_categories_block; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_categories_block (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    link character varying,
    block_name character varying
);


--
-- Name: pages_blocks_category_showcase; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_category_showcase (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    block_name character varying
);


--
-- Name: pages_blocks_daily_deal; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_daily_deal (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    end_date character varying,
    block_name character varying
);


--
-- Name: pages_blocks_daily_deal_product; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_daily_deal_product (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    saleor_id character varying
);


--
-- Name: pages_blocks_featured_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_featured_products (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    subtitle character varying,
    block_name character varying
);


--
-- Name: pages_blocks_featured_products_prod_id; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_featured_products_prod_id (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    saleor_id character varying
);


--
-- Name: pages_blocks_hero_carousel; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_hero_carousel (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    block_name character varying
);


--
-- Name: pages_blocks_hero_carousel_heroslider; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_hero_carousel_heroslider (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    title character varying,
    subtitle character varying,
    link character varying
);


--
-- Name: pages_blocks_hero_grid; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_hero_grid (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    main_eyebrow character varying,
    main_title character varying,
    main_subtitle character varying,
    main_description character varying,
    main_button_text character varying,
    main_button_link character varying,
    block_name character varying
);


--
-- Name: pages_blocks_hero_grid_bottom_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_hero_grid_bottom_cards (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    tag character varying,
    title character varying,
    subtitle character varying,
    link character varying
);


--
-- Name: pages_blocks_hero_grid_side_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_hero_grid_side_cards (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    tag character varying,
    title character varying,
    subtitle character varying,
    link character varying
);


--
-- Name: pages_blocks_hot_deals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_hot_deals (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    block_name character varying
);


--
-- Name: pages_blocks_hot_deals_deals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_hot_deals_deals (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    rank_text character varying,
    deal_info character varying
);


--
-- Name: pages_blocks_hot_deals_deals_product; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_hot_deals_deals_product (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    saleor_id character varying
);


--
-- Name: pages_blocks_icon_grid; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_icon_grid (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    block_name character varying
);


--
-- Name: pages_blocks_icon_grid_icon_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_icon_grid_icon_item (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    label character varying,
    link character varying
);


--
-- Name: pages_blocks_image_features; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_image_features (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    main_image_id integer,
    block_name character varying
);


--
-- Name: pages_blocks_image_features_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_image_features_items (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    icon_id integer,
    title character varying,
    description character varying
);


--
-- Name: pages_blocks_marquee; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_marquee (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    block_name character varying
);


--
-- Name: pages_blocks_marquee_tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_marquee_tags (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    title character varying,
    link character varying
);


--
-- Name: pages_blocks_new_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_new_products (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    block_name character varying
);


--
-- Name: pages_blocks_new_products_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_new_products_products (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    saleor_id character varying
);


--
-- Name: pages_blocks_promotional_banner; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_promotional_banner (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    subtitle character varying,
    button_text character varying,
    button_link character varying,
    block_name character varying
);


--
-- Name: pages_blocks_searchbar; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_blocks_searchbar (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    subtitle character varying,
    background_classes character varying,
    show_title boolean,
    show_subtitle boolean,
    initial_query character varying,
    block_name character varying
);


--
-- Name: pages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.pages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: pages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.pages_id_seq OWNED BY public.pages.id;


--
-- Name: pages_rels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pages_rels (
    id integer NOT NULL,
    "order" integer,
    parent_id integer NOT NULL,
    path character varying NOT NULL,
    media_id integer
);


--
-- Name: pages_rels_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.pages_rels_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: pages_rels_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.pages_rels_id_seq OWNED BY public.pages_rels.id;


--
-- Name: payload_kv; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payload_kv (
    id integer NOT NULL,
    key character varying NOT NULL,
    data jsonb NOT NULL
);


--
-- Name: payload_kv_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.payload_kv_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: payload_kv_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.payload_kv_id_seq OWNED BY public.payload_kv.id;


--
-- Name: payload_locked_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payload_locked_documents (
    id integer NOT NULL,
    global_slug character varying,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL
);


--
-- Name: payload_locked_documents_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.payload_locked_documents_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: payload_locked_documents_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.payload_locked_documents_id_seq OWNED BY public.payload_locked_documents.id;


--
-- Name: payload_locked_documents_rels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payload_locked_documents_rels (
    id integer NOT NULL,
    "order" integer,
    parent_id integer NOT NULL,
    path character varying NOT NULL,
    tenants_id integer,
    users_id integer,
    media_id integer,
    pages_id integer,
    posts_id integer,
    categories_id integer,
    products_id integer,
    banners_id integer,
    menus_id integer,
    product_pages_id integer,
    authors_id integer,
    category_pages_id integer,
    information_pages_id integer,
    animated_badges_id integer,
    category_overview_id integer
);


--
-- Name: payload_locked_documents_rels_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.payload_locked_documents_rels_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: payload_locked_documents_rels_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.payload_locked_documents_rels_id_seq OWNED BY public.payload_locked_documents_rels.id;


--
-- Name: payload_migrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payload_migrations (
    id integer NOT NULL,
    name character varying,
    batch numeric,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL
);


--
-- Name: payload_migrations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.payload_migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: payload_migrations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.payload_migrations_id_seq OWNED BY public.payload_migrations.id;


--
-- Name: payload_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payload_preferences (
    id integer NOT NULL,
    key character varying,
    value jsonb,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL
);


--
-- Name: payload_preferences_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.payload_preferences_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: payload_preferences_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.payload_preferences_id_seq OWNED BY public.payload_preferences.id;


--
-- Name: payload_preferences_rels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payload_preferences_rels (
    id integer NOT NULL,
    "order" integer,
    parent_id integer NOT NULL,
    path character varying NOT NULL,
    users_id integer
);


--
-- Name: payload_preferences_rels_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.payload_preferences_rels_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: payload_preferences_rels_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.payload_preferences_rels_id_seq OWNED BY public.payload_preferences_rels.id;


--
-- Name: posts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.posts (
    id integer NOT NULL,
    tenant_id integer,
    title character varying,
    slug character varying,
    excerpt character varying,
    content jsonb,
    category_id integer,
    status public.enum_posts_status DEFAULT 'draft'::public.enum_posts_status,
    published_at timestamp(3) with time zone,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    _status public.enum_posts_status DEFAULT 'draft'::public.enum_posts_status,
    author_id integer
);


--
-- Name: posts_cover_image; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.posts_cover_image (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id character varying NOT NULL,
    image_id integer
);


--
-- Name: posts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.posts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: posts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.posts_id_seq OWNED BY public.posts.id;


--
-- Name: posts_tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.posts_tags (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id character varying NOT NULL,
    tag character varying
);


--
-- Name: product_pages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages (
    id integer NOT NULL,
    title character varying,
    slug character varying,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    _status public.enum_product_pages_status DEFAULT 'draft'::public.enum_product_pages_status,
    tenant_id integer
);


--
-- Name: product_pages_blocks_artemis_block; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_artemis_block (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    component_id character varying,
    block_name character varying
);


--
-- Name: product_pages_blocks_brand_slider; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_brand_slider (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    block_name character varying
);


--
-- Name: product_pages_blocks_brand_slider_brand_logo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_brand_slider_brand_logo (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    name character varying,
    link character varying
);


--
-- Name: product_pages_blocks_card; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_card (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    link character varying,
    button_text character varying,
    background_color character varying,
    block_name character varying
);


--
-- Name: product_pages_blocks_card_showcase; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_card_showcase (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    block_name character varying
);


--
-- Name: product_pages_blocks_card_showcase_card; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_card_showcase_card (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    title character varying,
    link character varying,
    button_text character varying,
    background_color character varying
);


--
-- Name: product_pages_blocks_categories_block; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_categories_block (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    link character varying,
    block_name character varying
);


--
-- Name: product_pages_blocks_category_showcase; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_category_showcase (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    block_name character varying
);


--
-- Name: product_pages_blocks_daily_deal; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_daily_deal (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    end_date character varying,
    block_name character varying
);


--
-- Name: product_pages_blocks_daily_deal_product; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_daily_deal_product (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    saleor_id character varying
);


--
-- Name: product_pages_blocks_featured_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_featured_products (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    subtitle character varying,
    block_name character varying
);


--
-- Name: product_pages_blocks_featured_products_prod_id; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_featured_products_prod_id (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    saleor_id character varying
);


--
-- Name: product_pages_blocks_hero_carousel; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_hero_carousel (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    block_name character varying
);


--
-- Name: product_pages_blocks_hero_carousel_heroslider; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_hero_carousel_heroslider (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    title character varying,
    subtitle character varying,
    link character varying
);


--
-- Name: product_pages_blocks_hero_grid; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_hero_grid (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    main_eyebrow character varying,
    main_title character varying,
    main_subtitle character varying,
    main_description character varying,
    main_button_text character varying,
    main_button_link character varying,
    block_name character varying
);


--
-- Name: product_pages_blocks_hero_grid_bottom_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_hero_grid_bottom_cards (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    tag character varying,
    title character varying,
    subtitle character varying,
    link character varying
);


--
-- Name: product_pages_blocks_hero_grid_side_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_hero_grid_side_cards (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    tag character varying,
    title character varying,
    subtitle character varying,
    link character varying
);


--
-- Name: product_pages_blocks_hot_deals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_hot_deals (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    block_name character varying
);


--
-- Name: product_pages_blocks_hot_deals_deals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_hot_deals_deals (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    rank_text character varying,
    deal_info character varying
);


--
-- Name: product_pages_blocks_hot_deals_deals_product; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_hot_deals_deals_product (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    saleor_id character varying
);


--
-- Name: product_pages_blocks_icon_grid; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_icon_grid (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    block_name character varying
);


--
-- Name: product_pages_blocks_icon_grid_icon_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_icon_grid_icon_item (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    label character varying,
    link character varying
);


--
-- Name: product_pages_blocks_image_features; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_image_features (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    main_image_id integer,
    block_name character varying
);


--
-- Name: product_pages_blocks_image_features_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_image_features_items (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    icon_id integer,
    title character varying,
    description character varying
);


--
-- Name: product_pages_blocks_marquee; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_marquee (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    block_name character varying
);


--
-- Name: product_pages_blocks_marquee_tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_marquee_tags (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    title character varying,
    link character varying
);


--
-- Name: product_pages_blocks_new_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_new_products (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    block_name character varying
);


--
-- Name: product_pages_blocks_new_products_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_new_products_products (
    _order integer NOT NULL,
    _parent_id character varying NOT NULL,
    id character varying NOT NULL,
    saleor_id character varying
);


--
-- Name: product_pages_blocks_promotional_banner; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_promotional_banner (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    subtitle character varying,
    button_text character varying,
    button_link character varying,
    block_name character varying
);


--
-- Name: product_pages_blocks_searchbar; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_blocks_searchbar (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    _path text NOT NULL,
    id character varying NOT NULL,
    title character varying,
    subtitle character varying,
    background_classes character varying,
    show_title boolean,
    show_subtitle boolean,
    initial_query character varying,
    block_name character varying
);


--
-- Name: product_pages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.product_pages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: product_pages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.product_pages_id_seq OWNED BY public.product_pages.id;


--
-- Name: product_pages_rels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_pages_rels (
    id integer NOT NULL,
    "order" integer,
    parent_id integer NOT NULL,
    path character varying NOT NULL,
    media_id integer
);


--
-- Name: product_pages_rels_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.product_pages_rels_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: product_pages_rels_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.product_pages_rels_id_seq OWNED BY public.product_pages_rels.id;


--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    name character varying NOT NULL,
    saleor_product_id character varying,
    saleor_product_slug character varying,
    rich_description jsonb,
    seo_meta_title character varying,
    seo_meta_description character varying,
    seo_og_image_id integer,
    seo_keywords character varying,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL
);


--
-- Name: products_features; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products_features (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id character varying NOT NULL,
    title character varying,
    value character varying,
    icon character varying
);


--
-- Name: products_gallery; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products_gallery (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id character varying NOT NULL,
    image_id integer NOT NULL,
    caption character varying
);


--
-- Name: products_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.products_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: products_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.products_id_seq OWNED BY public.products.id;


--
-- Name: tenants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tenants (
    id integer NOT NULL,
    name character varying NOT NULL,
    slug character varying NOT NULL,
    domain character varying,
    plan public.enum_tenants_plan DEFAULT 'startup'::public.enum_tenants_plan NOT NULL,
    is_active boolean DEFAULT true,
    owner_info_company_name character varying,
    owner_info_phone character varying,
    owner_info_email character varying,
    owner_info_address character varying,
    branding_logo_id integer,
    branding_favicon_id integer,
    branding_primary_color character varying DEFAULT '#3B82F6'::character varying,
    saleor_config_channel_slug character varying,
    saleor_config_api_token character varying,
    limits_max_products numeric DEFAULT 1000,
    limits_max_media_size numeric DEFAULT 1024,
    limits_max_users numeric DEFAULT 5,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL
);


--
-- Name: tenants_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tenants_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tenants_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tenants_id_seq OWNED BY public.tenants.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer NOT NULL,
    name character varying,
    role public.enum_users_role DEFAULT 'editor'::public.enum_users_role NOT NULL,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    email character varying NOT NULL,
    reset_password_token character varying,
    reset_password_expiration timestamp(3) with time zone,
    salt character varying,
    hash character varying,
    reset_password_requested_at timestamp(3) with time zone,
    login_attempts numeric DEFAULT 0,
    lock_until timestamp(3) with time zone
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: users_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users_sessions (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id character varying NOT NULL,
    created_at timestamp(3) with time zone,
    expires_at timestamp(3) with time zone NOT NULL
);


--
-- Name: users_tenants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users_tenants (
    _order integer NOT NULL,
    _parent_id integer NOT NULL,
    id character varying NOT NULL,
    tenant_id integer NOT NULL
);


--
-- Name: _animated_badges_v id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._animated_badges_v ALTER COLUMN id SET DEFAULT nextval('public._animated_badges_v_id_seq'::regclass);


--
-- Name: _authors_v id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._authors_v ALTER COLUMN id SET DEFAULT nextval('public._authors_v_id_seq'::regclass);


--
-- Name: _category_overview_v id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._category_overview_v ALTER COLUMN id SET DEFAULT nextval('public._category_overview_v_id_seq'::regclass);


--
-- Name: _category_pages_v id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._category_pages_v ALTER COLUMN id SET DEFAULT nextval('public._category_pages_v_id_seq'::regclass);


--
-- Name: _cs_cats_v id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._cs_cats_v ALTER COLUMN id SET DEFAULT nextval('public._cs_cats_v_id_seq'::regclass);


--
-- Name: _fp_prods_v id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._fp_prods_v ALTER COLUMN id SET DEFAULT nextval('public._fp_prods_v_id_seq'::regclass);


--
-- Name: _information_pages_v id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._information_pages_v ALTER COLUMN id SET DEFAULT nextval('public._information_pages_v_id_seq'::regclass);


--
-- Name: _pages_v id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v ALTER COLUMN id SET DEFAULT nextval('public._pages_v_id_seq'::regclass);


--
-- Name: _pages_v_blocks_artemis_block id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_artemis_block ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_artemis_block_id_seq'::regclass);


--
-- Name: _pages_v_blocks_brand_slider id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_brand_slider ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_brand_slider_id_seq'::regclass);


--
-- Name: _pages_v_blocks_brand_slider_brand_logo id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_brand_slider_brand_logo ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_brand_slider_brand_logo_id_seq'::regclass);


--
-- Name: _pages_v_blocks_card id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_card ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_card_id_seq'::regclass);


--
-- Name: _pages_v_blocks_card_showcase id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_card_showcase ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_card_showcase_id_seq'::regclass);


--
-- Name: _pages_v_blocks_card_showcase_card id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_card_showcase_card ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_card_showcase_card_id_seq'::regclass);


--
-- Name: _pages_v_blocks_categories_block id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_categories_block ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_categories_block_id_seq'::regclass);


--
-- Name: _pages_v_blocks_category_showcase id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_category_showcase ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_category_showcase_id_seq'::regclass);


--
-- Name: _pages_v_blocks_daily_deal id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_daily_deal ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_daily_deal_id_seq'::regclass);


--
-- Name: _pages_v_blocks_daily_deal_product id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_daily_deal_product ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_daily_deal_product_id_seq'::regclass);


--
-- Name: _pages_v_blocks_featured_products id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_featured_products ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_featured_products_id_seq'::regclass);


--
-- Name: _pages_v_blocks_featured_products_prod_id id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_featured_products_prod_id ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_featured_products_prod_id_id_seq'::regclass);


--
-- Name: _pages_v_blocks_hero_carousel id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_carousel ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_hero_carousel_id_seq'::regclass);


--
-- Name: _pages_v_blocks_hero_carousel_heroslider id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_carousel_heroslider ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_hero_carousel_heroslider_id_seq'::regclass);


--
-- Name: _pages_v_blocks_hero_grid id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_grid ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_hero_grid_id_seq'::regclass);


--
-- Name: _pages_v_blocks_hero_grid_bottom_cards id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_grid_bottom_cards ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_hero_grid_bottom_cards_id_seq'::regclass);


--
-- Name: _pages_v_blocks_hero_grid_side_cards id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_grid_side_cards ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_hero_grid_side_cards_id_seq'::regclass);


--
-- Name: _pages_v_blocks_hot_deals id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hot_deals ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_hot_deals_id_seq'::regclass);


--
-- Name: _pages_v_blocks_hot_deals_deals id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hot_deals_deals ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_hot_deals_deals_id_seq'::regclass);


--
-- Name: _pages_v_blocks_hot_deals_deals_product id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hot_deals_deals_product ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_hot_deals_deals_product_id_seq'::regclass);


--
-- Name: _pages_v_blocks_icon_grid id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_icon_grid ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_icon_grid_id_seq'::regclass);


--
-- Name: _pages_v_blocks_icon_grid_icon_item id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_icon_grid_icon_item ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_icon_grid_icon_item_id_seq'::regclass);


--
-- Name: _pages_v_blocks_image_features id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_image_features ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_image_features_id_seq'::regclass);


--
-- Name: _pages_v_blocks_image_features_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_image_features_items ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_image_features_items_id_seq'::regclass);


--
-- Name: _pages_v_blocks_marquee id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_marquee ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_marquee_id_seq'::regclass);


--
-- Name: _pages_v_blocks_marquee_tags id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_marquee_tags ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_marquee_tags_id_seq'::regclass);


--
-- Name: _pages_v_blocks_new_products id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_new_products ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_new_products_id_seq'::regclass);


--
-- Name: _pages_v_blocks_new_products_products id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_new_products_products ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_new_products_products_id_seq'::regclass);


--
-- Name: _pages_v_blocks_promotional_banner id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_promotional_banner ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_promotional_banner_id_seq'::regclass);


--
-- Name: _pages_v_blocks_searchbar id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_searchbar ALTER COLUMN id SET DEFAULT nextval('public._pages_v_blocks_searchbar_id_seq'::regclass);


--
-- Name: _pages_v_rels id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_rels ALTER COLUMN id SET DEFAULT nextval('public._pages_v_rels_id_seq'::regclass);


--
-- Name: _posts_v id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._posts_v ALTER COLUMN id SET DEFAULT nextval('public._posts_v_id_seq'::regclass);


--
-- Name: _posts_v_version_cover_image id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._posts_v_version_cover_image ALTER COLUMN id SET DEFAULT nextval('public._posts_v_version_cover_image_id_seq'::regclass);


--
-- Name: _posts_v_version_tags id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._posts_v_version_tags ALTER COLUMN id SET DEFAULT nextval('public._posts_v_version_tags_id_seq'::regclass);


--
-- Name: _product_pages_v id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_artemis_block id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_artemis_block ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_artemis_block_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_brand_slider id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_brand_slider ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_brand_slider_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_brand_slider_brand_logo id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_brand_slider_brand_logo ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_brand_slider_brand_logo_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_card id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_card ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_card_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_card_showcase id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_card_showcase ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_card_showcase_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_card_showcase_card id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_card_showcase_card ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_card_showcase_card_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_categories_block id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_categories_block ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_categories_block_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_category_showcase id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_category_showcase ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_category_showcase_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_daily_deal id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_daily_deal ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_daily_deal_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_daily_deal_product id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_daily_deal_product ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_daily_deal_product_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_featured_products id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_featured_products ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_featured_products_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_featured_products_prod_id id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_featured_products_prod_id ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_featured_products_prod_id_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_hero_carousel id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_carousel ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_hero_carousel_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_hero_carousel_heroslider id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_carousel_heroslider ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_hero_carousel_heroslider_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_hero_grid id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_grid ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_hero_grid_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_hero_grid_bottom_cards id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_grid_bottom_cards ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_hero_grid_bottom_cards_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_hero_grid_side_cards id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_grid_side_cards ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_hero_grid_side_cards_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_hot_deals id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hot_deals ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_hot_deals_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_hot_deals_deals id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hot_deals_deals ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_hot_deals_deals_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_hot_deals_deals_product id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hot_deals_deals_product ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_hot_deals_deals_product_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_icon_grid id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_icon_grid ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_icon_grid_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_icon_grid_icon_item id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_icon_grid_icon_item ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_icon_grid_icon_item_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_image_features id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_image_features ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_image_features_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_image_features_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_image_features_items ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_image_features_items_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_marquee id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_marquee ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_marquee_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_marquee_tags id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_marquee_tags ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_marquee_tags_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_new_products id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_new_products ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_new_products_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_new_products_products id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_new_products_products ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_new_products_products_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_promotional_banner id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_promotional_banner ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_promotional_banner_id_seq'::regclass);


--
-- Name: _product_pages_v_blocks_searchbar id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_searchbar ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_blocks_searchbar_id_seq'::regclass);


--
-- Name: _product_pages_v_rels id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_rels ALTER COLUMN id SET DEFAULT nextval('public._product_pages_v_rels_id_seq'::regclass);


--
-- Name: animated_badges id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.animated_badges ALTER COLUMN id SET DEFAULT nextval('public.animated_badges_id_seq'::regclass);


--
-- Name: authors id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.authors ALTER COLUMN id SET DEFAULT nextval('public.authors_id_seq'::regclass);


--
-- Name: banners id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners ALTER COLUMN id SET DEFAULT nextval('public.banners_id_seq'::regclass);


--
-- Name: categories id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories ALTER COLUMN id SET DEFAULT nextval('public.categories_id_seq'::regclass);


--
-- Name: category_overview id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_overview ALTER COLUMN id SET DEFAULT nextval('public.category_overview_id_seq'::regclass);


--
-- Name: category_pages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_pages ALTER COLUMN id SET DEFAULT nextval('public.category_pages_id_seq'::regclass);


--
-- Name: information_pages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.information_pages ALTER COLUMN id SET DEFAULT nextval('public.information_pages_id_seq'::regclass);


--
-- Name: media id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media ALTER COLUMN id SET DEFAULT nextval('public.media_id_seq'::regclass);


--
-- Name: menus id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menus ALTER COLUMN id SET DEFAULT nextval('public.menus_id_seq'::regclass);


--
-- Name: pages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages ALTER COLUMN id SET DEFAULT nextval('public.pages_id_seq'::regclass);


--
-- Name: pages_rels id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_rels ALTER COLUMN id SET DEFAULT nextval('public.pages_rels_id_seq'::regclass);


--
-- Name: payload_kv id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_kv ALTER COLUMN id SET DEFAULT nextval('public.payload_kv_id_seq'::regclass);


--
-- Name: payload_locked_documents id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents ALTER COLUMN id SET DEFAULT nextval('public.payload_locked_documents_id_seq'::regclass);


--
-- Name: payload_locked_documents_rels id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels ALTER COLUMN id SET DEFAULT nextval('public.payload_locked_documents_rels_id_seq'::regclass);


--
-- Name: payload_migrations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_migrations ALTER COLUMN id SET DEFAULT nextval('public.payload_migrations_id_seq'::regclass);


--
-- Name: payload_preferences id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_preferences ALTER COLUMN id SET DEFAULT nextval('public.payload_preferences_id_seq'::regclass);


--
-- Name: payload_preferences_rels id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_preferences_rels ALTER COLUMN id SET DEFAULT nextval('public.payload_preferences_rels_id_seq'::regclass);


--
-- Name: posts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts ALTER COLUMN id SET DEFAULT nextval('public.posts_id_seq'::regclass);


--
-- Name: product_pages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages ALTER COLUMN id SET DEFAULT nextval('public.product_pages_id_seq'::regclass);


--
-- Name: product_pages_rels id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_rels ALTER COLUMN id SET DEFAULT nextval('public.product_pages_rels_id_seq'::regclass);


--
-- Name: products id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products ALTER COLUMN id SET DEFAULT nextval('public.products_id_seq'::regclass);


--
-- Name: tenants id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tenants ALTER COLUMN id SET DEFAULT nextval('public.tenants_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Name: _animated_badges_v _animated_badges_v_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._animated_badges_v
    ADD CONSTRAINT _animated_badges_v_pkey PRIMARY KEY (id);


--
-- Name: _authors_v _authors_v_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._authors_v
    ADD CONSTRAINT _authors_v_pkey PRIMARY KEY (id);


--
-- Name: _category_overview_v _category_overview_v_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._category_overview_v
    ADD CONSTRAINT _category_overview_v_pkey PRIMARY KEY (id);


--
-- Name: _category_pages_v _category_pages_v_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._category_pages_v
    ADD CONSTRAINT _category_pages_v_pkey PRIMARY KEY (id);


--
-- Name: _cs_cats_v _cs_cats_v_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._cs_cats_v
    ADD CONSTRAINT _cs_cats_v_pkey PRIMARY KEY (id);


--
-- Name: _fp_prods_v _fp_prods_v_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._fp_prods_v
    ADD CONSTRAINT _fp_prods_v_pkey PRIMARY KEY (id);


--
-- Name: _information_pages_v _information_pages_v_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._information_pages_v
    ADD CONSTRAINT _information_pages_v_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_artemis_block _pages_v_blocks_artemis_block_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_artemis_block
    ADD CONSTRAINT _pages_v_blocks_artemis_block_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_brand_slider_brand_logo _pages_v_blocks_brand_slider_brand_logo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_brand_slider_brand_logo
    ADD CONSTRAINT _pages_v_blocks_brand_slider_brand_logo_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_brand_slider _pages_v_blocks_brand_slider_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_brand_slider
    ADD CONSTRAINT _pages_v_blocks_brand_slider_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_card _pages_v_blocks_card_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_card
    ADD CONSTRAINT _pages_v_blocks_card_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_card_showcase_card _pages_v_blocks_card_showcase_card_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_card_showcase_card
    ADD CONSTRAINT _pages_v_blocks_card_showcase_card_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_card_showcase _pages_v_blocks_card_showcase_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_card_showcase
    ADD CONSTRAINT _pages_v_blocks_card_showcase_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_categories_block _pages_v_blocks_categories_block_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_categories_block
    ADD CONSTRAINT _pages_v_blocks_categories_block_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_category_showcase _pages_v_blocks_category_showcase_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_category_showcase
    ADD CONSTRAINT _pages_v_blocks_category_showcase_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_daily_deal _pages_v_blocks_daily_deal_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_daily_deal
    ADD CONSTRAINT _pages_v_blocks_daily_deal_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_daily_deal_product _pages_v_blocks_daily_deal_product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_daily_deal_product
    ADD CONSTRAINT _pages_v_blocks_daily_deal_product_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_featured_products _pages_v_blocks_featured_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_featured_products
    ADD CONSTRAINT _pages_v_blocks_featured_products_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_featured_products_prod_id _pages_v_blocks_featured_products_prod_id_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_featured_products_prod_id
    ADD CONSTRAINT _pages_v_blocks_featured_products_prod_id_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_hero_carousel_heroslider _pages_v_blocks_hero_carousel_heroslider_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_carousel_heroslider
    ADD CONSTRAINT _pages_v_blocks_hero_carousel_heroslider_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_hero_carousel _pages_v_blocks_hero_carousel_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_carousel
    ADD CONSTRAINT _pages_v_blocks_hero_carousel_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_hero_grid_bottom_cards _pages_v_blocks_hero_grid_bottom_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_grid_bottom_cards
    ADD CONSTRAINT _pages_v_blocks_hero_grid_bottom_cards_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_hero_grid _pages_v_blocks_hero_grid_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_grid
    ADD CONSTRAINT _pages_v_blocks_hero_grid_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_hero_grid_side_cards _pages_v_blocks_hero_grid_side_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_grid_side_cards
    ADD CONSTRAINT _pages_v_blocks_hero_grid_side_cards_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_hot_deals_deals _pages_v_blocks_hot_deals_deals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hot_deals_deals
    ADD CONSTRAINT _pages_v_blocks_hot_deals_deals_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_hot_deals_deals_product _pages_v_blocks_hot_deals_deals_product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hot_deals_deals_product
    ADD CONSTRAINT _pages_v_blocks_hot_deals_deals_product_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_hot_deals _pages_v_blocks_hot_deals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hot_deals
    ADD CONSTRAINT _pages_v_blocks_hot_deals_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_icon_grid_icon_item _pages_v_blocks_icon_grid_icon_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_icon_grid_icon_item
    ADD CONSTRAINT _pages_v_blocks_icon_grid_icon_item_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_icon_grid _pages_v_blocks_icon_grid_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_icon_grid
    ADD CONSTRAINT _pages_v_blocks_icon_grid_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_image_features_items _pages_v_blocks_image_features_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_image_features_items
    ADD CONSTRAINT _pages_v_blocks_image_features_items_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_image_features _pages_v_blocks_image_features_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_image_features
    ADD CONSTRAINT _pages_v_blocks_image_features_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_marquee _pages_v_blocks_marquee_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_marquee
    ADD CONSTRAINT _pages_v_blocks_marquee_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_marquee_tags _pages_v_blocks_marquee_tags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_marquee_tags
    ADD CONSTRAINT _pages_v_blocks_marquee_tags_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_new_products _pages_v_blocks_new_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_new_products
    ADD CONSTRAINT _pages_v_blocks_new_products_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_new_products_products _pages_v_blocks_new_products_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_new_products_products
    ADD CONSTRAINT _pages_v_blocks_new_products_products_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_promotional_banner _pages_v_blocks_promotional_banner_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_promotional_banner
    ADD CONSTRAINT _pages_v_blocks_promotional_banner_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_blocks_searchbar _pages_v_blocks_searchbar_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_searchbar
    ADD CONSTRAINT _pages_v_blocks_searchbar_pkey PRIMARY KEY (id);


--
-- Name: _pages_v _pages_v_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v
    ADD CONSTRAINT _pages_v_pkey PRIMARY KEY (id);


--
-- Name: _pages_v_rels _pages_v_rels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_rels
    ADD CONSTRAINT _pages_v_rels_pkey PRIMARY KEY (id);


--
-- Name: _posts_v _posts_v_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._posts_v
    ADD CONSTRAINT _posts_v_pkey PRIMARY KEY (id);


--
-- Name: _posts_v_version_cover_image _posts_v_version_cover_image_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._posts_v_version_cover_image
    ADD CONSTRAINT _posts_v_version_cover_image_pkey PRIMARY KEY (id);


--
-- Name: _posts_v_version_tags _posts_v_version_tags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._posts_v_version_tags
    ADD CONSTRAINT _posts_v_version_tags_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_artemis_block _product_pages_v_blocks_artemis_block_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_artemis_block
    ADD CONSTRAINT _product_pages_v_blocks_artemis_block_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_brand_slider_brand_logo _product_pages_v_blocks_brand_slider_brand_logo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_brand_slider_brand_logo
    ADD CONSTRAINT _product_pages_v_blocks_brand_slider_brand_logo_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_brand_slider _product_pages_v_blocks_brand_slider_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_brand_slider
    ADD CONSTRAINT _product_pages_v_blocks_brand_slider_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_card _product_pages_v_blocks_card_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_card
    ADD CONSTRAINT _product_pages_v_blocks_card_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_card_showcase_card _product_pages_v_blocks_card_showcase_card_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_card_showcase_card
    ADD CONSTRAINT _product_pages_v_blocks_card_showcase_card_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_card_showcase _product_pages_v_blocks_card_showcase_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_card_showcase
    ADD CONSTRAINT _product_pages_v_blocks_card_showcase_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_categories_block _product_pages_v_blocks_categories_block_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_categories_block
    ADD CONSTRAINT _product_pages_v_blocks_categories_block_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_category_showcase _product_pages_v_blocks_category_showcase_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_category_showcase
    ADD CONSTRAINT _product_pages_v_blocks_category_showcase_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_daily_deal _product_pages_v_blocks_daily_deal_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_daily_deal
    ADD CONSTRAINT _product_pages_v_blocks_daily_deal_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_daily_deal_product _product_pages_v_blocks_daily_deal_product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_daily_deal_product
    ADD CONSTRAINT _product_pages_v_blocks_daily_deal_product_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_featured_products _product_pages_v_blocks_featured_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_featured_products
    ADD CONSTRAINT _product_pages_v_blocks_featured_products_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_featured_products_prod_id _product_pages_v_blocks_featured_products_prod_id_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_featured_products_prod_id
    ADD CONSTRAINT _product_pages_v_blocks_featured_products_prod_id_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_hero_carousel_heroslider _product_pages_v_blocks_hero_carousel_heroslider_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_carousel_heroslider
    ADD CONSTRAINT _product_pages_v_blocks_hero_carousel_heroslider_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_hero_carousel _product_pages_v_blocks_hero_carousel_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_carousel
    ADD CONSTRAINT _product_pages_v_blocks_hero_carousel_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_hero_grid_bottom_cards _product_pages_v_blocks_hero_grid_bottom_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_grid_bottom_cards
    ADD CONSTRAINT _product_pages_v_blocks_hero_grid_bottom_cards_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_hero_grid _product_pages_v_blocks_hero_grid_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_grid
    ADD CONSTRAINT _product_pages_v_blocks_hero_grid_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_hero_grid_side_cards _product_pages_v_blocks_hero_grid_side_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_grid_side_cards
    ADD CONSTRAINT _product_pages_v_blocks_hero_grid_side_cards_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_hot_deals_deals _product_pages_v_blocks_hot_deals_deals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hot_deals_deals
    ADD CONSTRAINT _product_pages_v_blocks_hot_deals_deals_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_hot_deals_deals_product _product_pages_v_blocks_hot_deals_deals_product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hot_deals_deals_product
    ADD CONSTRAINT _product_pages_v_blocks_hot_deals_deals_product_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_hot_deals _product_pages_v_blocks_hot_deals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hot_deals
    ADD CONSTRAINT _product_pages_v_blocks_hot_deals_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_icon_grid_icon_item _product_pages_v_blocks_icon_grid_icon_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_icon_grid_icon_item
    ADD CONSTRAINT _product_pages_v_blocks_icon_grid_icon_item_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_icon_grid _product_pages_v_blocks_icon_grid_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_icon_grid
    ADD CONSTRAINT _product_pages_v_blocks_icon_grid_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_image_features_items _product_pages_v_blocks_image_features_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_image_features_items
    ADD CONSTRAINT _product_pages_v_blocks_image_features_items_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_image_features _product_pages_v_blocks_image_features_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_image_features
    ADD CONSTRAINT _product_pages_v_blocks_image_features_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_marquee _product_pages_v_blocks_marquee_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_marquee
    ADD CONSTRAINT _product_pages_v_blocks_marquee_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_marquee_tags _product_pages_v_blocks_marquee_tags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_marquee_tags
    ADD CONSTRAINT _product_pages_v_blocks_marquee_tags_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_new_products _product_pages_v_blocks_new_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_new_products
    ADD CONSTRAINT _product_pages_v_blocks_new_products_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_new_products_products _product_pages_v_blocks_new_products_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_new_products_products
    ADD CONSTRAINT _product_pages_v_blocks_new_products_products_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_promotional_banner _product_pages_v_blocks_promotional_banner_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_promotional_banner
    ADD CONSTRAINT _product_pages_v_blocks_promotional_banner_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_blocks_searchbar _product_pages_v_blocks_searchbar_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_searchbar
    ADD CONSTRAINT _product_pages_v_blocks_searchbar_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v _product_pages_v_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v
    ADD CONSTRAINT _product_pages_v_pkey PRIMARY KEY (id);


--
-- Name: _product_pages_v_rels _product_pages_v_rels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_rels
    ADD CONSTRAINT _product_pages_v_rels_pkey PRIMARY KEY (id);


--
-- Name: animated_badges animated_badges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.animated_badges
    ADD CONSTRAINT animated_badges_pkey PRIMARY KEY (id);


--
-- Name: authors authors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.authors
    ADD CONSTRAINT authors_pkey PRIMARY KEY (id);


--
-- Name: banners banners_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners
    ADD CONSTRAINT banners_pkey PRIMARY KEY (id);


--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- Name: category_overview category_overview_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_overview
    ADD CONSTRAINT category_overview_pkey PRIMARY KEY (id);


--
-- Name: category_pages category_pages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_pages
    ADD CONSTRAINT category_pages_pkey PRIMARY KEY (id);


--
-- Name: cs_cats cs_cats_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cs_cats
    ADD CONSTRAINT cs_cats_pkey PRIMARY KEY (id);


--
-- Name: fp_prods fp_prods_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fp_prods
    ADD CONSTRAINT fp_prods_pkey PRIMARY KEY (id);


--
-- Name: information_pages information_pages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.information_pages
    ADD CONSTRAINT information_pages_pkey PRIMARY KEY (id);


--
-- Name: media media_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media
    ADD CONSTRAINT media_pkey PRIMARY KEY (id);


--
-- Name: menus_items_children menus_items_children_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menus_items_children
    ADD CONSTRAINT menus_items_children_pkey PRIMARY KEY (id);


--
-- Name: menus_items menus_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menus_items
    ADD CONSTRAINT menus_items_pkey PRIMARY KEY (id);


--
-- Name: menus menus_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menus
    ADD CONSTRAINT menus_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_artemis_block pages_blocks_artemis_block_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_artemis_block
    ADD CONSTRAINT pages_blocks_artemis_block_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_brand_slider_brand_logo pages_blocks_brand_slider_brand_logo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_brand_slider_brand_logo
    ADD CONSTRAINT pages_blocks_brand_slider_brand_logo_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_brand_slider pages_blocks_brand_slider_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_brand_slider
    ADD CONSTRAINT pages_blocks_brand_slider_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_card pages_blocks_card_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_card
    ADD CONSTRAINT pages_blocks_card_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_card_showcase_card pages_blocks_card_showcase_card_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_card_showcase_card
    ADD CONSTRAINT pages_blocks_card_showcase_card_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_card_showcase pages_blocks_card_showcase_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_card_showcase
    ADD CONSTRAINT pages_blocks_card_showcase_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_categories_block pages_blocks_categories_block_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_categories_block
    ADD CONSTRAINT pages_blocks_categories_block_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_category_showcase pages_blocks_category_showcase_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_category_showcase
    ADD CONSTRAINT pages_blocks_category_showcase_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_daily_deal pages_blocks_daily_deal_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_daily_deal
    ADD CONSTRAINT pages_blocks_daily_deal_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_daily_deal_product pages_blocks_daily_deal_product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_daily_deal_product
    ADD CONSTRAINT pages_blocks_daily_deal_product_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_featured_products pages_blocks_featured_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_featured_products
    ADD CONSTRAINT pages_blocks_featured_products_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_featured_products_prod_id pages_blocks_featured_products_prod_id_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_featured_products_prod_id
    ADD CONSTRAINT pages_blocks_featured_products_prod_id_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_hero_carousel_heroslider pages_blocks_hero_carousel_heroslider_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hero_carousel_heroslider
    ADD CONSTRAINT pages_blocks_hero_carousel_heroslider_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_hero_carousel pages_blocks_hero_carousel_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hero_carousel
    ADD CONSTRAINT pages_blocks_hero_carousel_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_hero_grid_bottom_cards pages_blocks_hero_grid_bottom_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hero_grid_bottom_cards
    ADD CONSTRAINT pages_blocks_hero_grid_bottom_cards_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_hero_grid pages_blocks_hero_grid_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hero_grid
    ADD CONSTRAINT pages_blocks_hero_grid_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_hero_grid_side_cards pages_blocks_hero_grid_side_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hero_grid_side_cards
    ADD CONSTRAINT pages_blocks_hero_grid_side_cards_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_hot_deals_deals pages_blocks_hot_deals_deals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hot_deals_deals
    ADD CONSTRAINT pages_blocks_hot_deals_deals_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_hot_deals_deals_product pages_blocks_hot_deals_deals_product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hot_deals_deals_product
    ADD CONSTRAINT pages_blocks_hot_deals_deals_product_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_hot_deals pages_blocks_hot_deals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hot_deals
    ADD CONSTRAINT pages_blocks_hot_deals_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_icon_grid_icon_item pages_blocks_icon_grid_icon_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_icon_grid_icon_item
    ADD CONSTRAINT pages_blocks_icon_grid_icon_item_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_icon_grid pages_blocks_icon_grid_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_icon_grid
    ADD CONSTRAINT pages_blocks_icon_grid_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_image_features_items pages_blocks_image_features_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_image_features_items
    ADD CONSTRAINT pages_blocks_image_features_items_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_image_features pages_blocks_image_features_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_image_features
    ADD CONSTRAINT pages_blocks_image_features_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_marquee pages_blocks_marquee_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_marquee
    ADD CONSTRAINT pages_blocks_marquee_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_marquee_tags pages_blocks_marquee_tags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_marquee_tags
    ADD CONSTRAINT pages_blocks_marquee_tags_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_new_products pages_blocks_new_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_new_products
    ADD CONSTRAINT pages_blocks_new_products_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_new_products_products pages_blocks_new_products_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_new_products_products
    ADD CONSTRAINT pages_blocks_new_products_products_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_promotional_banner pages_blocks_promotional_banner_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_promotional_banner
    ADD CONSTRAINT pages_blocks_promotional_banner_pkey PRIMARY KEY (id);


--
-- Name: pages_blocks_searchbar pages_blocks_searchbar_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_searchbar
    ADD CONSTRAINT pages_blocks_searchbar_pkey PRIMARY KEY (id);


--
-- Name: pages pages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages
    ADD CONSTRAINT pages_pkey PRIMARY KEY (id);


--
-- Name: pages_rels pages_rels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_rels
    ADD CONSTRAINT pages_rels_pkey PRIMARY KEY (id);


--
-- Name: payload_kv payload_kv_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_kv
    ADD CONSTRAINT payload_kv_pkey PRIMARY KEY (id);


--
-- Name: payload_locked_documents payload_locked_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents
    ADD CONSTRAINT payload_locked_documents_pkey PRIMARY KEY (id);


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_pkey PRIMARY KEY (id);


--
-- Name: payload_migrations payload_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_migrations
    ADD CONSTRAINT payload_migrations_pkey PRIMARY KEY (id);


--
-- Name: payload_preferences payload_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_preferences
    ADD CONSTRAINT payload_preferences_pkey PRIMARY KEY (id);


--
-- Name: payload_preferences_rels payload_preferences_rels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_preferences_rels
    ADD CONSTRAINT payload_preferences_rels_pkey PRIMARY KEY (id);


--
-- Name: posts_cover_image posts_cover_image_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts_cover_image
    ADD CONSTRAINT posts_cover_image_pkey PRIMARY KEY (id);


--
-- Name: posts posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts
    ADD CONSTRAINT posts_pkey PRIMARY KEY (id);


--
-- Name: posts_tags posts_tags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts_tags
    ADD CONSTRAINT posts_tags_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_artemis_block product_pages_blocks_artemis_block_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_artemis_block
    ADD CONSTRAINT product_pages_blocks_artemis_block_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_brand_slider_brand_logo product_pages_blocks_brand_slider_brand_logo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_brand_slider_brand_logo
    ADD CONSTRAINT product_pages_blocks_brand_slider_brand_logo_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_brand_slider product_pages_blocks_brand_slider_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_brand_slider
    ADD CONSTRAINT product_pages_blocks_brand_slider_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_card product_pages_blocks_card_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_card
    ADD CONSTRAINT product_pages_blocks_card_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_card_showcase_card product_pages_blocks_card_showcase_card_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_card_showcase_card
    ADD CONSTRAINT product_pages_blocks_card_showcase_card_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_card_showcase product_pages_blocks_card_showcase_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_card_showcase
    ADD CONSTRAINT product_pages_blocks_card_showcase_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_categories_block product_pages_blocks_categories_block_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_categories_block
    ADD CONSTRAINT product_pages_blocks_categories_block_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_category_showcase product_pages_blocks_category_showcase_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_category_showcase
    ADD CONSTRAINT product_pages_blocks_category_showcase_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_daily_deal product_pages_blocks_daily_deal_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_daily_deal
    ADD CONSTRAINT product_pages_blocks_daily_deal_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_daily_deal_product product_pages_blocks_daily_deal_product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_daily_deal_product
    ADD CONSTRAINT product_pages_blocks_daily_deal_product_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_featured_products product_pages_blocks_featured_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_featured_products
    ADD CONSTRAINT product_pages_blocks_featured_products_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_featured_products_prod_id product_pages_blocks_featured_products_prod_id_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_featured_products_prod_id
    ADD CONSTRAINT product_pages_blocks_featured_products_prod_id_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_hero_carousel_heroslider product_pages_blocks_hero_carousel_heroslider_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hero_carousel_heroslider
    ADD CONSTRAINT product_pages_blocks_hero_carousel_heroslider_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_hero_carousel product_pages_blocks_hero_carousel_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hero_carousel
    ADD CONSTRAINT product_pages_blocks_hero_carousel_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_hero_grid_bottom_cards product_pages_blocks_hero_grid_bottom_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hero_grid_bottom_cards
    ADD CONSTRAINT product_pages_blocks_hero_grid_bottom_cards_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_hero_grid product_pages_blocks_hero_grid_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hero_grid
    ADD CONSTRAINT product_pages_blocks_hero_grid_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_hero_grid_side_cards product_pages_blocks_hero_grid_side_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hero_grid_side_cards
    ADD CONSTRAINT product_pages_blocks_hero_grid_side_cards_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_hot_deals_deals product_pages_blocks_hot_deals_deals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hot_deals_deals
    ADD CONSTRAINT product_pages_blocks_hot_deals_deals_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_hot_deals_deals_product product_pages_blocks_hot_deals_deals_product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hot_deals_deals_product
    ADD CONSTRAINT product_pages_blocks_hot_deals_deals_product_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_hot_deals product_pages_blocks_hot_deals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hot_deals
    ADD CONSTRAINT product_pages_blocks_hot_deals_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_icon_grid_icon_item product_pages_blocks_icon_grid_icon_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_icon_grid_icon_item
    ADD CONSTRAINT product_pages_blocks_icon_grid_icon_item_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_icon_grid product_pages_blocks_icon_grid_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_icon_grid
    ADD CONSTRAINT product_pages_blocks_icon_grid_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_image_features_items product_pages_blocks_image_features_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_image_features_items
    ADD CONSTRAINT product_pages_blocks_image_features_items_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_image_features product_pages_blocks_image_features_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_image_features
    ADD CONSTRAINT product_pages_blocks_image_features_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_marquee product_pages_blocks_marquee_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_marquee
    ADD CONSTRAINT product_pages_blocks_marquee_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_marquee_tags product_pages_blocks_marquee_tags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_marquee_tags
    ADD CONSTRAINT product_pages_blocks_marquee_tags_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_new_products product_pages_blocks_new_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_new_products
    ADD CONSTRAINT product_pages_blocks_new_products_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_new_products_products product_pages_blocks_new_products_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_new_products_products
    ADD CONSTRAINT product_pages_blocks_new_products_products_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_promotional_banner product_pages_blocks_promotional_banner_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_promotional_banner
    ADD CONSTRAINT product_pages_blocks_promotional_banner_pkey PRIMARY KEY (id);


--
-- Name: product_pages_blocks_searchbar product_pages_blocks_searchbar_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_searchbar
    ADD CONSTRAINT product_pages_blocks_searchbar_pkey PRIMARY KEY (id);


--
-- Name: product_pages product_pages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages
    ADD CONSTRAINT product_pages_pkey PRIMARY KEY (id);


--
-- Name: product_pages_rels product_pages_rels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_rels
    ADD CONSTRAINT product_pages_rels_pkey PRIMARY KEY (id);


--
-- Name: products_features products_features_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products_features
    ADD CONSTRAINT products_features_pkey PRIMARY KEY (id);


--
-- Name: products_gallery products_gallery_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products_gallery
    ADD CONSTRAINT products_gallery_pkey PRIMARY KEY (id);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- Name: tenants tenants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tenants
    ADD CONSTRAINT tenants_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users_sessions users_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users_sessions
    ADD CONSTRAINT users_sessions_pkey PRIMARY KEY (id);


--
-- Name: users_tenants users_tenants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users_tenants
    ADD CONSTRAINT users_tenants_pkey PRIMARY KEY (id);


--
-- Name: _animated_badges_v_autosave_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _animated_badges_v_autosave_idx ON public._animated_badges_v USING btree (autosave);


--
-- Name: _animated_badges_v_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _animated_badges_v_created_at_idx ON public._animated_badges_v USING btree (created_at);


--
-- Name: _animated_badges_v_latest_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _animated_badges_v_latest_idx ON public._animated_badges_v USING btree (latest);


--
-- Name: _animated_badges_v_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _animated_badges_v_parent_idx ON public._animated_badges_v USING btree (parent_id);


--
-- Name: _animated_badges_v_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _animated_badges_v_updated_at_idx ON public._animated_badges_v USING btree (updated_at);


--
-- Name: _animated_badges_v_version_version__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _animated_badges_v_version_version__status_idx ON public._animated_badges_v USING btree (version__status);


--
-- Name: _animated_badges_v_version_version_card_slug_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _animated_badges_v_version_version_card_slug_idx ON public._animated_badges_v USING btree (version_card_slug);


--
-- Name: _animated_badges_v_version_version_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _animated_badges_v_version_version_created_at_idx ON public._animated_badges_v USING btree (version_created_at);


--
-- Name: _animated_badges_v_version_version_lottie_file_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _animated_badges_v_version_version_lottie_file_idx ON public._animated_badges_v USING btree (version_lottie_file_id);


--
-- Name: _animated_badges_v_version_version_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _animated_badges_v_version_version_tenant_idx ON public._animated_badges_v USING btree (version_tenant_id);


--
-- Name: _animated_badges_v_version_version_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _animated_badges_v_version_version_updated_at_idx ON public._animated_badges_v USING btree (version_updated_at);


--
-- Name: _authors_v_autosave_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _authors_v_autosave_idx ON public._authors_v USING btree (autosave);


--
-- Name: _authors_v_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _authors_v_created_at_idx ON public._authors_v USING btree (created_at);


--
-- Name: _authors_v_latest_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _authors_v_latest_idx ON public._authors_v USING btree (latest);


--
-- Name: _authors_v_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _authors_v_parent_idx ON public._authors_v USING btree (parent_id);


--
-- Name: _authors_v_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _authors_v_updated_at_idx ON public._authors_v USING btree (updated_at);


--
-- Name: _authors_v_version_version__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _authors_v_version_version__status_idx ON public._authors_v USING btree (version__status);


--
-- Name: _authors_v_version_version_avatar_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _authors_v_version_version_avatar_idx ON public._authors_v USING btree (version_avatar_id);


--
-- Name: _authors_v_version_version_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _authors_v_version_version_created_at_idx ON public._authors_v USING btree (version_created_at);


--
-- Name: _authors_v_version_version_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _authors_v_version_version_tenant_idx ON public._authors_v USING btree (version_tenant_id);


--
-- Name: _authors_v_version_version_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _authors_v_version_version_updated_at_idx ON public._authors_v USING btree (version_updated_at);


--
-- Name: _category_overview_v_autosave_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_overview_v_autosave_idx ON public._category_overview_v USING btree (autosave);


--
-- Name: _category_overview_v_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_overview_v_created_at_idx ON public._category_overview_v USING btree (created_at);


--
-- Name: _category_overview_v_latest_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_overview_v_latest_idx ON public._category_overview_v USING btree (latest);


--
-- Name: _category_overview_v_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_overview_v_parent_idx ON public._category_overview_v USING btree (parent_id);


--
-- Name: _category_overview_v_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_overview_v_updated_at_idx ON public._category_overview_v USING btree (updated_at);


--
-- Name: _category_overview_v_version_version__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_overview_v_version_version__status_idx ON public._category_overview_v USING btree (version__status);


--
-- Name: _category_overview_v_version_version_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_overview_v_version_version_created_at_idx ON public._category_overview_v USING btree (version_created_at);


--
-- Name: _category_overview_v_version_version_hero_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_overview_v_version_version_hero_image_idx ON public._category_overview_v USING btree (version_hero_image_id);


--
-- Name: _category_overview_v_version_version_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_overview_v_version_version_tenant_idx ON public._category_overview_v USING btree (version_tenant_id);


--
-- Name: _category_overview_v_version_version_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_overview_v_version_version_updated_at_idx ON public._category_overview_v USING btree (version_updated_at);


--
-- Name: _category_pages_v_autosave_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_pages_v_autosave_idx ON public._category_pages_v USING btree (autosave);


--
-- Name: _category_pages_v_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_pages_v_created_at_idx ON public._category_pages_v USING btree (created_at);


--
-- Name: _category_pages_v_latest_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_pages_v_latest_idx ON public._category_pages_v USING btree (latest);


--
-- Name: _category_pages_v_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_pages_v_parent_idx ON public._category_pages_v USING btree (parent_id);


--
-- Name: _category_pages_v_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_pages_v_updated_at_idx ON public._category_pages_v USING btree (updated_at);


--
-- Name: _category_pages_v_version_version__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_pages_v_version_version__status_idx ON public._category_pages_v USING btree (version__status);


--
-- Name: _category_pages_v_version_version_category_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_pages_v_version_version_category_idx ON public._category_pages_v USING btree (version_category_id);


--
-- Name: _category_pages_v_version_version_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_pages_v_version_version_created_at_idx ON public._category_pages_v USING btree (version_created_at);


--
-- Name: _category_pages_v_version_version_hero_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_pages_v_version_version_hero_image_idx ON public._category_pages_v USING btree (version_hero_image_id);


--
-- Name: _category_pages_v_version_version_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_pages_v_version_version_tenant_idx ON public._category_pages_v USING btree (version_tenant_id);


--
-- Name: _category_pages_v_version_version_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _category_pages_v_version_version_updated_at_idx ON public._category_pages_v USING btree (version_updated_at);


--
-- Name: _cs_cats_v_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _cs_cats_v_order_idx ON public._cs_cats_v USING btree (_order);


--
-- Name: _cs_cats_v_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _cs_cats_v_parent_id_idx ON public._cs_cats_v USING btree (_parent_id);


--
-- Name: _fp_prods_v_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _fp_prods_v_order_idx ON public._fp_prods_v USING btree (_order);


--
-- Name: _fp_prods_v_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _fp_prods_v_parent_id_idx ON public._fp_prods_v USING btree (_parent_id);


--
-- Name: _information_pages_v_autosave_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _information_pages_v_autosave_idx ON public._information_pages_v USING btree (autosave);


--
-- Name: _information_pages_v_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _information_pages_v_created_at_idx ON public._information_pages_v USING btree (created_at);


--
-- Name: _information_pages_v_latest_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _information_pages_v_latest_idx ON public._information_pages_v USING btree (latest);


--
-- Name: _information_pages_v_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _information_pages_v_parent_idx ON public._information_pages_v USING btree (parent_id);


--
-- Name: _information_pages_v_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _information_pages_v_updated_at_idx ON public._information_pages_v USING btree (updated_at);


--
-- Name: _information_pages_v_version_version__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _information_pages_v_version_version__status_idx ON public._information_pages_v USING btree (version__status);


--
-- Name: _information_pages_v_version_version_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _information_pages_v_version_version_created_at_idx ON public._information_pages_v USING btree (version_created_at);


--
-- Name: _information_pages_v_version_version_slug_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _information_pages_v_version_version_slug_idx ON public._information_pages_v USING btree (version_slug);


--
-- Name: _information_pages_v_version_version_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _information_pages_v_version_version_tenant_idx ON public._information_pages_v USING btree (version_tenant_id);


--
-- Name: _information_pages_v_version_version_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _information_pages_v_version_version_updated_at_idx ON public._information_pages_v USING btree (version_updated_at);


--
-- Name: _pages_v_autosave_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_autosave_idx ON public._pages_v USING btree (autosave);


--
-- Name: _pages_v_blocks_artemis_block_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_artemis_block_order_idx ON public._pages_v_blocks_artemis_block USING btree (_order);


--
-- Name: _pages_v_blocks_artemis_block_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_artemis_block_parent_id_idx ON public._pages_v_blocks_artemis_block USING btree (_parent_id);


--
-- Name: _pages_v_blocks_artemis_block_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_artemis_block_path_idx ON public._pages_v_blocks_artemis_block USING btree (_path);


--
-- Name: _pages_v_blocks_brand_slider_brand_logo_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_brand_slider_brand_logo_order_idx ON public._pages_v_blocks_brand_slider_brand_logo USING btree (_order);


--
-- Name: _pages_v_blocks_brand_slider_brand_logo_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_brand_slider_brand_logo_parent_id_idx ON public._pages_v_blocks_brand_slider_brand_logo USING btree (_parent_id);


--
-- Name: _pages_v_blocks_brand_slider_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_brand_slider_order_idx ON public._pages_v_blocks_brand_slider USING btree (_order);


--
-- Name: _pages_v_blocks_brand_slider_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_brand_slider_parent_id_idx ON public._pages_v_blocks_brand_slider USING btree (_parent_id);


--
-- Name: _pages_v_blocks_brand_slider_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_brand_slider_path_idx ON public._pages_v_blocks_brand_slider USING btree (_path);


--
-- Name: _pages_v_blocks_card_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_card_order_idx ON public._pages_v_blocks_card USING btree (_order);


--
-- Name: _pages_v_blocks_card_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_card_parent_id_idx ON public._pages_v_blocks_card USING btree (_parent_id);


--
-- Name: _pages_v_blocks_card_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_card_path_idx ON public._pages_v_blocks_card USING btree (_path);


--
-- Name: _pages_v_blocks_card_showcase_card_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_card_showcase_card_order_idx ON public._pages_v_blocks_card_showcase_card USING btree (_order);


--
-- Name: _pages_v_blocks_card_showcase_card_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_card_showcase_card_parent_id_idx ON public._pages_v_blocks_card_showcase_card USING btree (_parent_id);


--
-- Name: _pages_v_blocks_card_showcase_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_card_showcase_order_idx ON public._pages_v_blocks_card_showcase USING btree (_order);


--
-- Name: _pages_v_blocks_card_showcase_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_card_showcase_parent_id_idx ON public._pages_v_blocks_card_showcase USING btree (_parent_id);


--
-- Name: _pages_v_blocks_card_showcase_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_card_showcase_path_idx ON public._pages_v_blocks_card_showcase USING btree (_path);


--
-- Name: _pages_v_blocks_categories_block_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_categories_block_order_idx ON public._pages_v_blocks_categories_block USING btree (_order);


--
-- Name: _pages_v_blocks_categories_block_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_categories_block_parent_id_idx ON public._pages_v_blocks_categories_block USING btree (_parent_id);


--
-- Name: _pages_v_blocks_categories_block_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_categories_block_path_idx ON public._pages_v_blocks_categories_block USING btree (_path);


--
-- Name: _pages_v_blocks_category_showcase_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_category_showcase_order_idx ON public._pages_v_blocks_category_showcase USING btree (_order);


--
-- Name: _pages_v_blocks_category_showcase_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_category_showcase_parent_id_idx ON public._pages_v_blocks_category_showcase USING btree (_parent_id);


--
-- Name: _pages_v_blocks_category_showcase_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_category_showcase_path_idx ON public._pages_v_blocks_category_showcase USING btree (_path);


--
-- Name: _pages_v_blocks_daily_deal_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_daily_deal_order_idx ON public._pages_v_blocks_daily_deal USING btree (_order);


--
-- Name: _pages_v_blocks_daily_deal_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_daily_deal_parent_id_idx ON public._pages_v_blocks_daily_deal USING btree (_parent_id);


--
-- Name: _pages_v_blocks_daily_deal_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_daily_deal_path_idx ON public._pages_v_blocks_daily_deal USING btree (_path);


--
-- Name: _pages_v_blocks_daily_deal_product_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_daily_deal_product_order_idx ON public._pages_v_blocks_daily_deal_product USING btree (_order);


--
-- Name: _pages_v_blocks_daily_deal_product_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_daily_deal_product_parent_id_idx ON public._pages_v_blocks_daily_deal_product USING btree (_parent_id);


--
-- Name: _pages_v_blocks_featured_products_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_featured_products_order_idx ON public._pages_v_blocks_featured_products USING btree (_order);


--
-- Name: _pages_v_blocks_featured_products_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_featured_products_parent_id_idx ON public._pages_v_blocks_featured_products USING btree (_parent_id);


--
-- Name: _pages_v_blocks_featured_products_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_featured_products_path_idx ON public._pages_v_blocks_featured_products USING btree (_path);


--
-- Name: _pages_v_blocks_featured_products_prod_id_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_featured_products_prod_id_order_idx ON public._pages_v_blocks_featured_products_prod_id USING btree (_order);


--
-- Name: _pages_v_blocks_featured_products_prod_id_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_featured_products_prod_id_parent_id_idx ON public._pages_v_blocks_featured_products_prod_id USING btree (_parent_id);


--
-- Name: _pages_v_blocks_hero_carousel_heroslider_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hero_carousel_heroslider_order_idx ON public._pages_v_blocks_hero_carousel_heroslider USING btree (_order);


--
-- Name: _pages_v_blocks_hero_carousel_heroslider_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hero_carousel_heroslider_parent_id_idx ON public._pages_v_blocks_hero_carousel_heroslider USING btree (_parent_id);


--
-- Name: _pages_v_blocks_hero_carousel_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hero_carousel_order_idx ON public._pages_v_blocks_hero_carousel USING btree (_order);


--
-- Name: _pages_v_blocks_hero_carousel_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hero_carousel_parent_id_idx ON public._pages_v_blocks_hero_carousel USING btree (_parent_id);


--
-- Name: _pages_v_blocks_hero_carousel_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hero_carousel_path_idx ON public._pages_v_blocks_hero_carousel USING btree (_path);


--
-- Name: _pages_v_blocks_hero_grid_bottom_cards_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hero_grid_bottom_cards_order_idx ON public._pages_v_blocks_hero_grid_bottom_cards USING btree (_order);


--
-- Name: _pages_v_blocks_hero_grid_bottom_cards_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hero_grid_bottom_cards_parent_id_idx ON public._pages_v_blocks_hero_grid_bottom_cards USING btree (_parent_id);


--
-- Name: _pages_v_blocks_hero_grid_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hero_grid_order_idx ON public._pages_v_blocks_hero_grid USING btree (_order);


--
-- Name: _pages_v_blocks_hero_grid_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hero_grid_parent_id_idx ON public._pages_v_blocks_hero_grid USING btree (_parent_id);


--
-- Name: _pages_v_blocks_hero_grid_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hero_grid_path_idx ON public._pages_v_blocks_hero_grid USING btree (_path);


--
-- Name: _pages_v_blocks_hero_grid_side_cards_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hero_grid_side_cards_order_idx ON public._pages_v_blocks_hero_grid_side_cards USING btree (_order);


--
-- Name: _pages_v_blocks_hero_grid_side_cards_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hero_grid_side_cards_parent_id_idx ON public._pages_v_blocks_hero_grid_side_cards USING btree (_parent_id);


--
-- Name: _pages_v_blocks_hot_deals_deals_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hot_deals_deals_order_idx ON public._pages_v_blocks_hot_deals_deals USING btree (_order);


--
-- Name: _pages_v_blocks_hot_deals_deals_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hot_deals_deals_parent_id_idx ON public._pages_v_blocks_hot_deals_deals USING btree (_parent_id);


--
-- Name: _pages_v_blocks_hot_deals_deals_product_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hot_deals_deals_product_order_idx ON public._pages_v_blocks_hot_deals_deals_product USING btree (_order);


--
-- Name: _pages_v_blocks_hot_deals_deals_product_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hot_deals_deals_product_parent_id_idx ON public._pages_v_blocks_hot_deals_deals_product USING btree (_parent_id);


--
-- Name: _pages_v_blocks_hot_deals_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hot_deals_order_idx ON public._pages_v_blocks_hot_deals USING btree (_order);


--
-- Name: _pages_v_blocks_hot_deals_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hot_deals_parent_id_idx ON public._pages_v_blocks_hot_deals USING btree (_parent_id);


--
-- Name: _pages_v_blocks_hot_deals_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_hot_deals_path_idx ON public._pages_v_blocks_hot_deals USING btree (_path);


--
-- Name: _pages_v_blocks_icon_grid_icon_item_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_icon_grid_icon_item_order_idx ON public._pages_v_blocks_icon_grid_icon_item USING btree (_order);


--
-- Name: _pages_v_blocks_icon_grid_icon_item_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_icon_grid_icon_item_parent_id_idx ON public._pages_v_blocks_icon_grid_icon_item USING btree (_parent_id);


--
-- Name: _pages_v_blocks_icon_grid_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_icon_grid_order_idx ON public._pages_v_blocks_icon_grid USING btree (_order);


--
-- Name: _pages_v_blocks_icon_grid_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_icon_grid_parent_id_idx ON public._pages_v_blocks_icon_grid USING btree (_parent_id);


--
-- Name: _pages_v_blocks_icon_grid_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_icon_grid_path_idx ON public._pages_v_blocks_icon_grid USING btree (_path);


--
-- Name: _pages_v_blocks_image_features_items_icon_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_image_features_items_icon_idx ON public._pages_v_blocks_image_features_items USING btree (icon_id);


--
-- Name: _pages_v_blocks_image_features_items_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_image_features_items_order_idx ON public._pages_v_blocks_image_features_items USING btree (_order);


--
-- Name: _pages_v_blocks_image_features_items_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_image_features_items_parent_id_idx ON public._pages_v_blocks_image_features_items USING btree (_parent_id);


--
-- Name: _pages_v_blocks_image_features_main_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_image_features_main_image_idx ON public._pages_v_blocks_image_features USING btree (main_image_id);


--
-- Name: _pages_v_blocks_image_features_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_image_features_order_idx ON public._pages_v_blocks_image_features USING btree (_order);


--
-- Name: _pages_v_blocks_image_features_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_image_features_parent_id_idx ON public._pages_v_blocks_image_features USING btree (_parent_id);


--
-- Name: _pages_v_blocks_image_features_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_image_features_path_idx ON public._pages_v_blocks_image_features USING btree (_path);


--
-- Name: _pages_v_blocks_marquee_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_marquee_order_idx ON public._pages_v_blocks_marquee USING btree (_order);


--
-- Name: _pages_v_blocks_marquee_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_marquee_parent_id_idx ON public._pages_v_blocks_marquee USING btree (_parent_id);


--
-- Name: _pages_v_blocks_marquee_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_marquee_path_idx ON public._pages_v_blocks_marquee USING btree (_path);


--
-- Name: _pages_v_blocks_marquee_tags_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_marquee_tags_order_idx ON public._pages_v_blocks_marquee_tags USING btree (_order);


--
-- Name: _pages_v_blocks_marquee_tags_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_marquee_tags_parent_id_idx ON public._pages_v_blocks_marquee_tags USING btree (_parent_id);


--
-- Name: _pages_v_blocks_new_products_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_new_products_order_idx ON public._pages_v_blocks_new_products USING btree (_order);


--
-- Name: _pages_v_blocks_new_products_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_new_products_parent_id_idx ON public._pages_v_blocks_new_products USING btree (_parent_id);


--
-- Name: _pages_v_blocks_new_products_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_new_products_path_idx ON public._pages_v_blocks_new_products USING btree (_path);


--
-- Name: _pages_v_blocks_new_products_products_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_new_products_products_order_idx ON public._pages_v_blocks_new_products_products USING btree (_order);


--
-- Name: _pages_v_blocks_new_products_products_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_new_products_products_parent_id_idx ON public._pages_v_blocks_new_products_products USING btree (_parent_id);


--
-- Name: _pages_v_blocks_promotional_banner_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_promotional_banner_order_idx ON public._pages_v_blocks_promotional_banner USING btree (_order);


--
-- Name: _pages_v_blocks_promotional_banner_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_promotional_banner_parent_id_idx ON public._pages_v_blocks_promotional_banner USING btree (_parent_id);


--
-- Name: _pages_v_blocks_promotional_banner_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_promotional_banner_path_idx ON public._pages_v_blocks_promotional_banner USING btree (_path);


--
-- Name: _pages_v_blocks_searchbar_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_searchbar_order_idx ON public._pages_v_blocks_searchbar USING btree (_order);


--
-- Name: _pages_v_blocks_searchbar_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_searchbar_parent_id_idx ON public._pages_v_blocks_searchbar USING btree (_parent_id);


--
-- Name: _pages_v_blocks_searchbar_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_blocks_searchbar_path_idx ON public._pages_v_blocks_searchbar USING btree (_path);


--
-- Name: _pages_v_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_created_at_idx ON public._pages_v USING btree (created_at);


--
-- Name: _pages_v_latest_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_latest_idx ON public._pages_v USING btree (latest);


--
-- Name: _pages_v_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_parent_idx ON public._pages_v USING btree (parent_id);


--
-- Name: _pages_v_rels_media_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_rels_media_id_idx ON public._pages_v_rels USING btree (media_id);


--
-- Name: _pages_v_rels_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_rels_order_idx ON public._pages_v_rels USING btree ("order");


--
-- Name: _pages_v_rels_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_rels_parent_idx ON public._pages_v_rels USING btree (parent_id);


--
-- Name: _pages_v_rels_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_rels_path_idx ON public._pages_v_rels USING btree (path);


--
-- Name: _pages_v_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_updated_at_idx ON public._pages_v USING btree (updated_at);


--
-- Name: _pages_v_version_seo_version_seo_og_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_version_seo_version_seo_og_image_idx ON public._pages_v USING btree (version_seo_og_image_id);


--
-- Name: _pages_v_version_version__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_version_version__status_idx ON public._pages_v USING btree (version__status);


--
-- Name: _pages_v_version_version_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_version_version_created_at_idx ON public._pages_v USING btree (version_created_at);


--
-- Name: _pages_v_version_version_slug_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_version_version_slug_idx ON public._pages_v USING btree (version_slug);


--
-- Name: _pages_v_version_version_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_version_version_tenant_idx ON public._pages_v USING btree (version_tenant_id);


--
-- Name: _pages_v_version_version_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _pages_v_version_version_updated_at_idx ON public._pages_v USING btree (version_updated_at);


--
-- Name: _posts_v_autosave_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_autosave_idx ON public._posts_v USING btree (autosave);


--
-- Name: _posts_v_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_created_at_idx ON public._posts_v USING btree (created_at);


--
-- Name: _posts_v_latest_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_latest_idx ON public._posts_v USING btree (latest);


--
-- Name: _posts_v_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_parent_idx ON public._posts_v USING btree (parent_id);


--
-- Name: _posts_v_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_updated_at_idx ON public._posts_v USING btree (updated_at);


--
-- Name: _posts_v_version_cover_image_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_version_cover_image_image_idx ON public._posts_v_version_cover_image USING btree (image_id);


--
-- Name: _posts_v_version_cover_image_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_version_cover_image_order_idx ON public._posts_v_version_cover_image USING btree (_order);


--
-- Name: _posts_v_version_cover_image_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_version_cover_image_parent_id_idx ON public._posts_v_version_cover_image USING btree (_parent_id);


--
-- Name: _posts_v_version_tags_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_version_tags_order_idx ON public._posts_v_version_tags USING btree (_order);


--
-- Name: _posts_v_version_tags_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_version_tags_parent_id_idx ON public._posts_v_version_tags USING btree (_parent_id);


--
-- Name: _posts_v_version_version__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_version_version__status_idx ON public._posts_v USING btree (version__status);


--
-- Name: _posts_v_version_version_author_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_version_version_author_idx ON public._posts_v USING btree (version_author_id);


--
-- Name: _posts_v_version_version_category_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_version_version_category_idx ON public._posts_v USING btree (version_category_id);


--
-- Name: _posts_v_version_version_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_version_version_created_at_idx ON public._posts_v USING btree (version_created_at);


--
-- Name: _posts_v_version_version_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_version_version_tenant_idx ON public._posts_v USING btree (version_tenant_id);


--
-- Name: _posts_v_version_version_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _posts_v_version_version_updated_at_idx ON public._posts_v USING btree (version_updated_at);


--
-- Name: _product_pages_v_autosave_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_autosave_idx ON public._product_pages_v USING btree (autosave);


--
-- Name: _product_pages_v_blocks_artemis_block_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_artemis_block_order_idx ON public._product_pages_v_blocks_artemis_block USING btree (_order);


--
-- Name: _product_pages_v_blocks_artemis_block_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_artemis_block_parent_id_idx ON public._product_pages_v_blocks_artemis_block USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_artemis_block_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_artemis_block_path_idx ON public._product_pages_v_blocks_artemis_block USING btree (_path);


--
-- Name: _product_pages_v_blocks_brand_slider_brand_logo_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_brand_slider_brand_logo_order_idx ON public._product_pages_v_blocks_brand_slider_brand_logo USING btree (_order);


--
-- Name: _product_pages_v_blocks_brand_slider_brand_logo_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_brand_slider_brand_logo_parent_id_idx ON public._product_pages_v_blocks_brand_slider_brand_logo USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_brand_slider_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_brand_slider_order_idx ON public._product_pages_v_blocks_brand_slider USING btree (_order);


--
-- Name: _product_pages_v_blocks_brand_slider_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_brand_slider_parent_id_idx ON public._product_pages_v_blocks_brand_slider USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_brand_slider_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_brand_slider_path_idx ON public._product_pages_v_blocks_brand_slider USING btree (_path);


--
-- Name: _product_pages_v_blocks_card_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_card_order_idx ON public._product_pages_v_blocks_card USING btree (_order);


--
-- Name: _product_pages_v_blocks_card_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_card_parent_id_idx ON public._product_pages_v_blocks_card USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_card_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_card_path_idx ON public._product_pages_v_blocks_card USING btree (_path);


--
-- Name: _product_pages_v_blocks_card_showcase_card_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_card_showcase_card_order_idx ON public._product_pages_v_blocks_card_showcase_card USING btree (_order);


--
-- Name: _product_pages_v_blocks_card_showcase_card_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_card_showcase_card_parent_id_idx ON public._product_pages_v_blocks_card_showcase_card USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_card_showcase_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_card_showcase_order_idx ON public._product_pages_v_blocks_card_showcase USING btree (_order);


--
-- Name: _product_pages_v_blocks_card_showcase_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_card_showcase_parent_id_idx ON public._product_pages_v_blocks_card_showcase USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_card_showcase_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_card_showcase_path_idx ON public._product_pages_v_blocks_card_showcase USING btree (_path);


--
-- Name: _product_pages_v_blocks_categories_block_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_categories_block_order_idx ON public._product_pages_v_blocks_categories_block USING btree (_order);


--
-- Name: _product_pages_v_blocks_categories_block_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_categories_block_parent_id_idx ON public._product_pages_v_blocks_categories_block USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_categories_block_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_categories_block_path_idx ON public._product_pages_v_blocks_categories_block USING btree (_path);


--
-- Name: _product_pages_v_blocks_category_showcase_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_category_showcase_order_idx ON public._product_pages_v_blocks_category_showcase USING btree (_order);


--
-- Name: _product_pages_v_blocks_category_showcase_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_category_showcase_parent_id_idx ON public._product_pages_v_blocks_category_showcase USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_category_showcase_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_category_showcase_path_idx ON public._product_pages_v_blocks_category_showcase USING btree (_path);


--
-- Name: _product_pages_v_blocks_daily_deal_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_daily_deal_order_idx ON public._product_pages_v_blocks_daily_deal USING btree (_order);


--
-- Name: _product_pages_v_blocks_daily_deal_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_daily_deal_parent_id_idx ON public._product_pages_v_blocks_daily_deal USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_daily_deal_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_daily_deal_path_idx ON public._product_pages_v_blocks_daily_deal USING btree (_path);


--
-- Name: _product_pages_v_blocks_daily_deal_product_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_daily_deal_product_order_idx ON public._product_pages_v_blocks_daily_deal_product USING btree (_order);


--
-- Name: _product_pages_v_blocks_daily_deal_product_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_daily_deal_product_parent_id_idx ON public._product_pages_v_blocks_daily_deal_product USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_featured_products_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_featured_products_order_idx ON public._product_pages_v_blocks_featured_products USING btree (_order);


--
-- Name: _product_pages_v_blocks_featured_products_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_featured_products_parent_id_idx ON public._product_pages_v_blocks_featured_products USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_featured_products_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_featured_products_path_idx ON public._product_pages_v_blocks_featured_products USING btree (_path);


--
-- Name: _product_pages_v_blocks_featured_products_prod_id_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_featured_products_prod_id_order_idx ON public._product_pages_v_blocks_featured_products_prod_id USING btree (_order);


--
-- Name: _product_pages_v_blocks_featured_products_prod_id_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_featured_products_prod_id_parent_id_idx ON public._product_pages_v_blocks_featured_products_prod_id USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_hero_carousel_heroslider_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hero_carousel_heroslider_order_idx ON public._product_pages_v_blocks_hero_carousel_heroslider USING btree (_order);


--
-- Name: _product_pages_v_blocks_hero_carousel_heroslider_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hero_carousel_heroslider_parent_id_idx ON public._product_pages_v_blocks_hero_carousel_heroslider USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_hero_carousel_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hero_carousel_order_idx ON public._product_pages_v_blocks_hero_carousel USING btree (_order);


--
-- Name: _product_pages_v_blocks_hero_carousel_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hero_carousel_parent_id_idx ON public._product_pages_v_blocks_hero_carousel USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_hero_carousel_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hero_carousel_path_idx ON public._product_pages_v_blocks_hero_carousel USING btree (_path);


--
-- Name: _product_pages_v_blocks_hero_grid_bottom_cards_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hero_grid_bottom_cards_order_idx ON public._product_pages_v_blocks_hero_grid_bottom_cards USING btree (_order);


--
-- Name: _product_pages_v_blocks_hero_grid_bottom_cards_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hero_grid_bottom_cards_parent_id_idx ON public._product_pages_v_blocks_hero_grid_bottom_cards USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_hero_grid_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hero_grid_order_idx ON public._product_pages_v_blocks_hero_grid USING btree (_order);


--
-- Name: _product_pages_v_blocks_hero_grid_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hero_grid_parent_id_idx ON public._product_pages_v_blocks_hero_grid USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_hero_grid_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hero_grid_path_idx ON public._product_pages_v_blocks_hero_grid USING btree (_path);


--
-- Name: _product_pages_v_blocks_hero_grid_side_cards_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hero_grid_side_cards_order_idx ON public._product_pages_v_blocks_hero_grid_side_cards USING btree (_order);


--
-- Name: _product_pages_v_blocks_hero_grid_side_cards_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hero_grid_side_cards_parent_id_idx ON public._product_pages_v_blocks_hero_grid_side_cards USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_hot_deals_deals_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hot_deals_deals_order_idx ON public._product_pages_v_blocks_hot_deals_deals USING btree (_order);


--
-- Name: _product_pages_v_blocks_hot_deals_deals_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hot_deals_deals_parent_id_idx ON public._product_pages_v_blocks_hot_deals_deals USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_hot_deals_deals_product_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hot_deals_deals_product_order_idx ON public._product_pages_v_blocks_hot_deals_deals_product USING btree (_order);


--
-- Name: _product_pages_v_blocks_hot_deals_deals_product_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hot_deals_deals_product_parent_id_idx ON public._product_pages_v_blocks_hot_deals_deals_product USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_hot_deals_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hot_deals_order_idx ON public._product_pages_v_blocks_hot_deals USING btree (_order);


--
-- Name: _product_pages_v_blocks_hot_deals_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hot_deals_parent_id_idx ON public._product_pages_v_blocks_hot_deals USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_hot_deals_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_hot_deals_path_idx ON public._product_pages_v_blocks_hot_deals USING btree (_path);


--
-- Name: _product_pages_v_blocks_icon_grid_icon_item_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_icon_grid_icon_item_order_idx ON public._product_pages_v_blocks_icon_grid_icon_item USING btree (_order);


--
-- Name: _product_pages_v_blocks_icon_grid_icon_item_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_icon_grid_icon_item_parent_id_idx ON public._product_pages_v_blocks_icon_grid_icon_item USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_icon_grid_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_icon_grid_order_idx ON public._product_pages_v_blocks_icon_grid USING btree (_order);


--
-- Name: _product_pages_v_blocks_icon_grid_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_icon_grid_parent_id_idx ON public._product_pages_v_blocks_icon_grid USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_icon_grid_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_icon_grid_path_idx ON public._product_pages_v_blocks_icon_grid USING btree (_path);


--
-- Name: _product_pages_v_blocks_image_features_items_icon_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_image_features_items_icon_idx ON public._product_pages_v_blocks_image_features_items USING btree (icon_id);


--
-- Name: _product_pages_v_blocks_image_features_items_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_image_features_items_order_idx ON public._product_pages_v_blocks_image_features_items USING btree (_order);


--
-- Name: _product_pages_v_blocks_image_features_items_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_image_features_items_parent_id_idx ON public._product_pages_v_blocks_image_features_items USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_image_features_main_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_image_features_main_image_idx ON public._product_pages_v_blocks_image_features USING btree (main_image_id);


--
-- Name: _product_pages_v_blocks_image_features_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_image_features_order_idx ON public._product_pages_v_blocks_image_features USING btree (_order);


--
-- Name: _product_pages_v_blocks_image_features_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_image_features_parent_id_idx ON public._product_pages_v_blocks_image_features USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_image_features_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_image_features_path_idx ON public._product_pages_v_blocks_image_features USING btree (_path);


--
-- Name: _product_pages_v_blocks_marquee_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_marquee_order_idx ON public._product_pages_v_blocks_marquee USING btree (_order);


--
-- Name: _product_pages_v_blocks_marquee_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_marquee_parent_id_idx ON public._product_pages_v_blocks_marquee USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_marquee_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_marquee_path_idx ON public._product_pages_v_blocks_marquee USING btree (_path);


--
-- Name: _product_pages_v_blocks_marquee_tags_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_marquee_tags_order_idx ON public._product_pages_v_blocks_marquee_tags USING btree (_order);


--
-- Name: _product_pages_v_blocks_marquee_tags_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_marquee_tags_parent_id_idx ON public._product_pages_v_blocks_marquee_tags USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_new_products_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_new_products_order_idx ON public._product_pages_v_blocks_new_products USING btree (_order);


--
-- Name: _product_pages_v_blocks_new_products_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_new_products_parent_id_idx ON public._product_pages_v_blocks_new_products USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_new_products_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_new_products_path_idx ON public._product_pages_v_blocks_new_products USING btree (_path);


--
-- Name: _product_pages_v_blocks_new_products_products_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_new_products_products_order_idx ON public._product_pages_v_blocks_new_products_products USING btree (_order);


--
-- Name: _product_pages_v_blocks_new_products_products_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_new_products_products_parent_id_idx ON public._product_pages_v_blocks_new_products_products USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_promotional_banner_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_promotional_banner_order_idx ON public._product_pages_v_blocks_promotional_banner USING btree (_order);


--
-- Name: _product_pages_v_blocks_promotional_banner_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_promotional_banner_parent_id_idx ON public._product_pages_v_blocks_promotional_banner USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_promotional_banner_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_promotional_banner_path_idx ON public._product_pages_v_blocks_promotional_banner USING btree (_path);


--
-- Name: _product_pages_v_blocks_searchbar_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_searchbar_order_idx ON public._product_pages_v_blocks_searchbar USING btree (_order);


--
-- Name: _product_pages_v_blocks_searchbar_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_searchbar_parent_id_idx ON public._product_pages_v_blocks_searchbar USING btree (_parent_id);


--
-- Name: _product_pages_v_blocks_searchbar_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_blocks_searchbar_path_idx ON public._product_pages_v_blocks_searchbar USING btree (_path);


--
-- Name: _product_pages_v_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_created_at_idx ON public._product_pages_v USING btree (created_at);


--
-- Name: _product_pages_v_latest_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_latest_idx ON public._product_pages_v USING btree (latest);


--
-- Name: _product_pages_v_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_parent_idx ON public._product_pages_v USING btree (parent_id);


--
-- Name: _product_pages_v_rels_media_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_rels_media_id_idx ON public._product_pages_v_rels USING btree (media_id);


--
-- Name: _product_pages_v_rels_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_rels_order_idx ON public._product_pages_v_rels USING btree ("order");


--
-- Name: _product_pages_v_rels_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_rels_parent_idx ON public._product_pages_v_rels USING btree (parent_id);


--
-- Name: _product_pages_v_rels_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_rels_path_idx ON public._product_pages_v_rels USING btree (path);


--
-- Name: _product_pages_v_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_updated_at_idx ON public._product_pages_v USING btree (updated_at);


--
-- Name: _product_pages_v_version_version__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_version_version__status_idx ON public._product_pages_v USING btree (version__status);


--
-- Name: _product_pages_v_version_version_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_version_version_created_at_idx ON public._product_pages_v USING btree (version_created_at);


--
-- Name: _product_pages_v_version_version_slug_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_version_version_slug_idx ON public._product_pages_v USING btree (version_slug);


--
-- Name: _product_pages_v_version_version_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_version_version_tenant_idx ON public._product_pages_v USING btree (version_tenant_id);


--
-- Name: _product_pages_v_version_version_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX _product_pages_v_version_version_updated_at_idx ON public._product_pages_v USING btree (version_updated_at);


--
-- Name: animated_badges__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX animated_badges__status_idx ON public.animated_badges USING btree (_status);


--
-- Name: animated_badges_card_slug_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX animated_badges_card_slug_idx ON public.animated_badges USING btree (card_slug);


--
-- Name: animated_badges_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX animated_badges_created_at_idx ON public.animated_badges USING btree (created_at);


--
-- Name: animated_badges_lottie_file_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX animated_badges_lottie_file_idx ON public.animated_badges USING btree (lottie_file_id);


--
-- Name: animated_badges_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX animated_badges_tenant_idx ON public.animated_badges USING btree (tenant_id);


--
-- Name: animated_badges_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX animated_badges_updated_at_idx ON public.animated_badges USING btree (updated_at);


--
-- Name: authors__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX authors__status_idx ON public.authors USING btree (_status);


--
-- Name: authors_avatar_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX authors_avatar_idx ON public.authors USING btree (avatar_id);


--
-- Name: authors_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX authors_created_at_idx ON public.authors USING btree (created_at);


--
-- Name: authors_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX authors_tenant_idx ON public.authors USING btree (tenant_id);


--
-- Name: authors_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX authors_updated_at_idx ON public.authors USING btree (updated_at);


--
-- Name: banners_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX banners_created_at_idx ON public.banners USING btree (created_at);


--
-- Name: banners_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX banners_image_idx ON public.banners USING btree (image_id);


--
-- Name: banners_image_mobile_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX banners_image_mobile_idx ON public.banners USING btree (image_mobile_id);


--
-- Name: banners_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX banners_tenant_idx ON public.banners USING btree (tenant_id);


--
-- Name: banners_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX banners_updated_at_idx ON public.banners USING btree (updated_at);


--
-- Name: categories_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX categories_created_at_idx ON public.categories USING btree (created_at);


--
-- Name: categories_icon_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX categories_icon_image_idx ON public.categories USING btree (icon_image_id);


--
-- Name: categories_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX categories_image_idx ON public.categories USING btree (image_id);


--
-- Name: categories_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX categories_parent_idx ON public.categories USING btree (parent_id);


--
-- Name: categories_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX categories_tenant_idx ON public.categories USING btree (tenant_id);


--
-- Name: categories_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX categories_updated_at_idx ON public.categories USING btree (updated_at);


--
-- Name: category_overview__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX category_overview__status_idx ON public.category_overview USING btree (_status);


--
-- Name: category_overview_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX category_overview_created_at_idx ON public.category_overview USING btree (created_at);


--
-- Name: category_overview_hero_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX category_overview_hero_image_idx ON public.category_overview USING btree (hero_image_id);


--
-- Name: category_overview_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX category_overview_tenant_idx ON public.category_overview USING btree (tenant_id);


--
-- Name: category_overview_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX category_overview_updated_at_idx ON public.category_overview USING btree (updated_at);


--
-- Name: category_pages__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX category_pages__status_idx ON public.category_pages USING btree (_status);


--
-- Name: category_pages_category_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX category_pages_category_idx ON public.category_pages USING btree (category_id);


--
-- Name: category_pages_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX category_pages_created_at_idx ON public.category_pages USING btree (created_at);


--
-- Name: category_pages_hero_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX category_pages_hero_image_idx ON public.category_pages USING btree (hero_image_id);


--
-- Name: category_pages_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX category_pages_tenant_idx ON public.category_pages USING btree (tenant_id);


--
-- Name: category_pages_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX category_pages_updated_at_idx ON public.category_pages USING btree (updated_at);


--
-- Name: cs_cats_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cs_cats_order_idx ON public.cs_cats USING btree (_order);


--
-- Name: cs_cats_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cs_cats_parent_id_idx ON public.cs_cats USING btree (_parent_id);


--
-- Name: fp_prods_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX fp_prods_order_idx ON public.fp_prods USING btree (_order);


--
-- Name: fp_prods_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX fp_prods_parent_id_idx ON public.fp_prods USING btree (_parent_id);


--
-- Name: information_pages__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX information_pages__status_idx ON public.information_pages USING btree (_status);


--
-- Name: information_pages_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX information_pages_created_at_idx ON public.information_pages USING btree (created_at);


--
-- Name: information_pages_slug_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX information_pages_slug_idx ON public.information_pages USING btree (slug);


--
-- Name: information_pages_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX information_pages_tenant_idx ON public.information_pages USING btree (tenant_id);


--
-- Name: information_pages_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX information_pages_updated_at_idx ON public.information_pages USING btree (updated_at);


--
-- Name: media_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX media_created_at_idx ON public.media USING btree (created_at);


--
-- Name: media_filename_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX media_filename_idx ON public.media USING btree (filename);


--
-- Name: media_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX media_tenant_idx ON public.media USING btree (tenant_id);


--
-- Name: media_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX media_updated_at_idx ON public.media USING btree (updated_at);


--
-- Name: menus_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX menus_created_at_idx ON public.menus USING btree (created_at);


--
-- Name: menus_identifier_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX menus_identifier_idx ON public.menus USING btree (identifier);


--
-- Name: menus_items_children_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX menus_items_children_order_idx ON public.menus_items_children USING btree (_order);


--
-- Name: menus_items_children_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX menus_items_children_parent_id_idx ON public.menus_items_children USING btree (_parent_id);


--
-- Name: menus_items_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX menus_items_order_idx ON public.menus_items USING btree (_order);


--
-- Name: menus_items_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX menus_items_parent_id_idx ON public.menus_items USING btree (_parent_id);


--
-- Name: menus_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX menus_tenant_idx ON public.menus USING btree (tenant_id);


--
-- Name: menus_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX menus_updated_at_idx ON public.menus USING btree (updated_at);


--
-- Name: pages__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages__status_idx ON public.pages USING btree (_status);


--
-- Name: pages_blocks_artemis_block_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_artemis_block_order_idx ON public.pages_blocks_artemis_block USING btree (_order);


--
-- Name: pages_blocks_artemis_block_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_artemis_block_parent_id_idx ON public.pages_blocks_artemis_block USING btree (_parent_id);


--
-- Name: pages_blocks_artemis_block_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_artemis_block_path_idx ON public.pages_blocks_artemis_block USING btree (_path);


--
-- Name: pages_blocks_brand_slider_brand_logo_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_brand_slider_brand_logo_order_idx ON public.pages_blocks_brand_slider_brand_logo USING btree (_order);


--
-- Name: pages_blocks_brand_slider_brand_logo_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_brand_slider_brand_logo_parent_id_idx ON public.pages_blocks_brand_slider_brand_logo USING btree (_parent_id);


--
-- Name: pages_blocks_brand_slider_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_brand_slider_order_idx ON public.pages_blocks_brand_slider USING btree (_order);


--
-- Name: pages_blocks_brand_slider_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_brand_slider_parent_id_idx ON public.pages_blocks_brand_slider USING btree (_parent_id);


--
-- Name: pages_blocks_brand_slider_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_brand_slider_path_idx ON public.pages_blocks_brand_slider USING btree (_path);


--
-- Name: pages_blocks_card_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_card_order_idx ON public.pages_blocks_card USING btree (_order);


--
-- Name: pages_blocks_card_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_card_parent_id_idx ON public.pages_blocks_card USING btree (_parent_id);


--
-- Name: pages_blocks_card_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_card_path_idx ON public.pages_blocks_card USING btree (_path);


--
-- Name: pages_blocks_card_showcase_card_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_card_showcase_card_order_idx ON public.pages_blocks_card_showcase_card USING btree (_order);


--
-- Name: pages_blocks_card_showcase_card_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_card_showcase_card_parent_id_idx ON public.pages_blocks_card_showcase_card USING btree (_parent_id);


--
-- Name: pages_blocks_card_showcase_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_card_showcase_order_idx ON public.pages_blocks_card_showcase USING btree (_order);


--
-- Name: pages_blocks_card_showcase_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_card_showcase_parent_id_idx ON public.pages_blocks_card_showcase USING btree (_parent_id);


--
-- Name: pages_blocks_card_showcase_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_card_showcase_path_idx ON public.pages_blocks_card_showcase USING btree (_path);


--
-- Name: pages_blocks_categories_block_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_categories_block_order_idx ON public.pages_blocks_categories_block USING btree (_order);


--
-- Name: pages_blocks_categories_block_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_categories_block_parent_id_idx ON public.pages_blocks_categories_block USING btree (_parent_id);


--
-- Name: pages_blocks_categories_block_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_categories_block_path_idx ON public.pages_blocks_categories_block USING btree (_path);


--
-- Name: pages_blocks_category_showcase_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_category_showcase_order_idx ON public.pages_blocks_category_showcase USING btree (_order);


--
-- Name: pages_blocks_category_showcase_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_category_showcase_parent_id_idx ON public.pages_blocks_category_showcase USING btree (_parent_id);


--
-- Name: pages_blocks_category_showcase_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_category_showcase_path_idx ON public.pages_blocks_category_showcase USING btree (_path);


--
-- Name: pages_blocks_daily_deal_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_daily_deal_order_idx ON public.pages_blocks_daily_deal USING btree (_order);


--
-- Name: pages_blocks_daily_deal_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_daily_deal_parent_id_idx ON public.pages_blocks_daily_deal USING btree (_parent_id);


--
-- Name: pages_blocks_daily_deal_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_daily_deal_path_idx ON public.pages_blocks_daily_deal USING btree (_path);


--
-- Name: pages_blocks_daily_deal_product_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_daily_deal_product_order_idx ON public.pages_blocks_daily_deal_product USING btree (_order);


--
-- Name: pages_blocks_daily_deal_product_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_daily_deal_product_parent_id_idx ON public.pages_blocks_daily_deal_product USING btree (_parent_id);


--
-- Name: pages_blocks_featured_products_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_featured_products_order_idx ON public.pages_blocks_featured_products USING btree (_order);


--
-- Name: pages_blocks_featured_products_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_featured_products_parent_id_idx ON public.pages_blocks_featured_products USING btree (_parent_id);


--
-- Name: pages_blocks_featured_products_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_featured_products_path_idx ON public.pages_blocks_featured_products USING btree (_path);


--
-- Name: pages_blocks_featured_products_prod_id_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_featured_products_prod_id_order_idx ON public.pages_blocks_featured_products_prod_id USING btree (_order);


--
-- Name: pages_blocks_featured_products_prod_id_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_featured_products_prod_id_parent_id_idx ON public.pages_blocks_featured_products_prod_id USING btree (_parent_id);


--
-- Name: pages_blocks_hero_carousel_heroslider_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hero_carousel_heroslider_order_idx ON public.pages_blocks_hero_carousel_heroslider USING btree (_order);


--
-- Name: pages_blocks_hero_carousel_heroslider_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hero_carousel_heroslider_parent_id_idx ON public.pages_blocks_hero_carousel_heroslider USING btree (_parent_id);


--
-- Name: pages_blocks_hero_carousel_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hero_carousel_order_idx ON public.pages_blocks_hero_carousel USING btree (_order);


--
-- Name: pages_blocks_hero_carousel_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hero_carousel_parent_id_idx ON public.pages_blocks_hero_carousel USING btree (_parent_id);


--
-- Name: pages_blocks_hero_carousel_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hero_carousel_path_idx ON public.pages_blocks_hero_carousel USING btree (_path);


--
-- Name: pages_blocks_hero_grid_bottom_cards_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hero_grid_bottom_cards_order_idx ON public.pages_blocks_hero_grid_bottom_cards USING btree (_order);


--
-- Name: pages_blocks_hero_grid_bottom_cards_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hero_grid_bottom_cards_parent_id_idx ON public.pages_blocks_hero_grid_bottom_cards USING btree (_parent_id);


--
-- Name: pages_blocks_hero_grid_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hero_grid_order_idx ON public.pages_blocks_hero_grid USING btree (_order);


--
-- Name: pages_blocks_hero_grid_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hero_grid_parent_id_idx ON public.pages_blocks_hero_grid USING btree (_parent_id);


--
-- Name: pages_blocks_hero_grid_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hero_grid_path_idx ON public.pages_blocks_hero_grid USING btree (_path);


--
-- Name: pages_blocks_hero_grid_side_cards_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hero_grid_side_cards_order_idx ON public.pages_blocks_hero_grid_side_cards USING btree (_order);


--
-- Name: pages_blocks_hero_grid_side_cards_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hero_grid_side_cards_parent_id_idx ON public.pages_blocks_hero_grid_side_cards USING btree (_parent_id);


--
-- Name: pages_blocks_hot_deals_deals_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hot_deals_deals_order_idx ON public.pages_blocks_hot_deals_deals USING btree (_order);


--
-- Name: pages_blocks_hot_deals_deals_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hot_deals_deals_parent_id_idx ON public.pages_blocks_hot_deals_deals USING btree (_parent_id);


--
-- Name: pages_blocks_hot_deals_deals_product_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hot_deals_deals_product_order_idx ON public.pages_blocks_hot_deals_deals_product USING btree (_order);


--
-- Name: pages_blocks_hot_deals_deals_product_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hot_deals_deals_product_parent_id_idx ON public.pages_blocks_hot_deals_deals_product USING btree (_parent_id);


--
-- Name: pages_blocks_hot_deals_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hot_deals_order_idx ON public.pages_blocks_hot_deals USING btree (_order);


--
-- Name: pages_blocks_hot_deals_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hot_deals_parent_id_idx ON public.pages_blocks_hot_deals USING btree (_parent_id);


--
-- Name: pages_blocks_hot_deals_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_hot_deals_path_idx ON public.pages_blocks_hot_deals USING btree (_path);


--
-- Name: pages_blocks_icon_grid_icon_item_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_icon_grid_icon_item_order_idx ON public.pages_blocks_icon_grid_icon_item USING btree (_order);


--
-- Name: pages_blocks_icon_grid_icon_item_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_icon_grid_icon_item_parent_id_idx ON public.pages_blocks_icon_grid_icon_item USING btree (_parent_id);


--
-- Name: pages_blocks_icon_grid_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_icon_grid_order_idx ON public.pages_blocks_icon_grid USING btree (_order);


--
-- Name: pages_blocks_icon_grid_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_icon_grid_parent_id_idx ON public.pages_blocks_icon_grid USING btree (_parent_id);


--
-- Name: pages_blocks_icon_grid_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_icon_grid_path_idx ON public.pages_blocks_icon_grid USING btree (_path);


--
-- Name: pages_blocks_image_features_items_icon_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_image_features_items_icon_idx ON public.pages_blocks_image_features_items USING btree (icon_id);


--
-- Name: pages_blocks_image_features_items_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_image_features_items_order_idx ON public.pages_blocks_image_features_items USING btree (_order);


--
-- Name: pages_blocks_image_features_items_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_image_features_items_parent_id_idx ON public.pages_blocks_image_features_items USING btree (_parent_id);


--
-- Name: pages_blocks_image_features_main_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_image_features_main_image_idx ON public.pages_blocks_image_features USING btree (main_image_id);


--
-- Name: pages_blocks_image_features_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_image_features_order_idx ON public.pages_blocks_image_features USING btree (_order);


--
-- Name: pages_blocks_image_features_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_image_features_parent_id_idx ON public.pages_blocks_image_features USING btree (_parent_id);


--
-- Name: pages_blocks_image_features_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_image_features_path_idx ON public.pages_blocks_image_features USING btree (_path);


--
-- Name: pages_blocks_marquee_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_marquee_order_idx ON public.pages_blocks_marquee USING btree (_order);


--
-- Name: pages_blocks_marquee_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_marquee_parent_id_idx ON public.pages_blocks_marquee USING btree (_parent_id);


--
-- Name: pages_blocks_marquee_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_marquee_path_idx ON public.pages_blocks_marquee USING btree (_path);


--
-- Name: pages_blocks_marquee_tags_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_marquee_tags_order_idx ON public.pages_blocks_marquee_tags USING btree (_order);


--
-- Name: pages_blocks_marquee_tags_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_marquee_tags_parent_id_idx ON public.pages_blocks_marquee_tags USING btree (_parent_id);


--
-- Name: pages_blocks_new_products_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_new_products_order_idx ON public.pages_blocks_new_products USING btree (_order);


--
-- Name: pages_blocks_new_products_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_new_products_parent_id_idx ON public.pages_blocks_new_products USING btree (_parent_id);


--
-- Name: pages_blocks_new_products_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_new_products_path_idx ON public.pages_blocks_new_products USING btree (_path);


--
-- Name: pages_blocks_new_products_products_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_new_products_products_order_idx ON public.pages_blocks_new_products_products USING btree (_order);


--
-- Name: pages_blocks_new_products_products_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_new_products_products_parent_id_idx ON public.pages_blocks_new_products_products USING btree (_parent_id);


--
-- Name: pages_blocks_promotional_banner_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_promotional_banner_order_idx ON public.pages_blocks_promotional_banner USING btree (_order);


--
-- Name: pages_blocks_promotional_banner_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_promotional_banner_parent_id_idx ON public.pages_blocks_promotional_banner USING btree (_parent_id);


--
-- Name: pages_blocks_promotional_banner_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_promotional_banner_path_idx ON public.pages_blocks_promotional_banner USING btree (_path);


--
-- Name: pages_blocks_searchbar_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_searchbar_order_idx ON public.pages_blocks_searchbar USING btree (_order);


--
-- Name: pages_blocks_searchbar_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_searchbar_parent_id_idx ON public.pages_blocks_searchbar USING btree (_parent_id);


--
-- Name: pages_blocks_searchbar_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_blocks_searchbar_path_idx ON public.pages_blocks_searchbar USING btree (_path);


--
-- Name: pages_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_created_at_idx ON public.pages USING btree (created_at);


--
-- Name: pages_rels_media_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_rels_media_id_idx ON public.pages_rels USING btree (media_id);


--
-- Name: pages_rels_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_rels_order_idx ON public.pages_rels USING btree ("order");


--
-- Name: pages_rels_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_rels_parent_idx ON public.pages_rels USING btree (parent_id);


--
-- Name: pages_rels_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_rels_path_idx ON public.pages_rels USING btree (path);


--
-- Name: pages_seo_seo_og_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_seo_seo_og_image_idx ON public.pages USING btree (seo_og_image_id);


--
-- Name: pages_slug_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX pages_slug_idx ON public.pages USING btree (slug);


--
-- Name: pages_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_tenant_idx ON public.pages USING btree (tenant_id);


--
-- Name: pages_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pages_updated_at_idx ON public.pages USING btree (updated_at);


--
-- Name: payload_kv_key_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX payload_kv_key_idx ON public.payload_kv USING btree (key);


--
-- Name: payload_locked_documents_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_created_at_idx ON public.payload_locked_documents USING btree (created_at);


--
-- Name: payload_locked_documents_global_slug_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_global_slug_idx ON public.payload_locked_documents USING btree (global_slug);


--
-- Name: payload_locked_documents_rels_animated_badges_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_animated_badges_id_idx ON public.payload_locked_documents_rels USING btree (animated_badges_id);


--
-- Name: payload_locked_documents_rels_authors_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_authors_id_idx ON public.payload_locked_documents_rels USING btree (authors_id);


--
-- Name: payload_locked_documents_rels_banners_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_banners_id_idx ON public.payload_locked_documents_rels USING btree (banners_id);


--
-- Name: payload_locked_documents_rels_categories_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_categories_id_idx ON public.payload_locked_documents_rels USING btree (categories_id);


--
-- Name: payload_locked_documents_rels_category_overview_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_category_overview_id_idx ON public.payload_locked_documents_rels USING btree (category_overview_id);


--
-- Name: payload_locked_documents_rels_category_pages_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_category_pages_id_idx ON public.payload_locked_documents_rels USING btree (category_pages_id);


--
-- Name: payload_locked_documents_rels_information_pages_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_information_pages_id_idx ON public.payload_locked_documents_rels USING btree (information_pages_id);


--
-- Name: payload_locked_documents_rels_media_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_media_id_idx ON public.payload_locked_documents_rels USING btree (media_id);


--
-- Name: payload_locked_documents_rels_menus_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_menus_id_idx ON public.payload_locked_documents_rels USING btree (menus_id);


--
-- Name: payload_locked_documents_rels_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_order_idx ON public.payload_locked_documents_rels USING btree ("order");


--
-- Name: payload_locked_documents_rels_pages_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_pages_id_idx ON public.payload_locked_documents_rels USING btree (pages_id);


--
-- Name: payload_locked_documents_rels_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_parent_idx ON public.payload_locked_documents_rels USING btree (parent_id);


--
-- Name: payload_locked_documents_rels_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_path_idx ON public.payload_locked_documents_rels USING btree (path);


--
-- Name: payload_locked_documents_rels_posts_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_posts_id_idx ON public.payload_locked_documents_rels USING btree (posts_id);


--
-- Name: payload_locked_documents_rels_product_pages_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_product_pages_id_idx ON public.payload_locked_documents_rels USING btree (product_pages_id);


--
-- Name: payload_locked_documents_rels_products_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_products_id_idx ON public.payload_locked_documents_rels USING btree (products_id);


--
-- Name: payload_locked_documents_rels_tenants_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_tenants_id_idx ON public.payload_locked_documents_rels USING btree (tenants_id);


--
-- Name: payload_locked_documents_rels_users_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_rels_users_id_idx ON public.payload_locked_documents_rels USING btree (users_id);


--
-- Name: payload_locked_documents_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_locked_documents_updated_at_idx ON public.payload_locked_documents USING btree (updated_at);


--
-- Name: payload_migrations_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_migrations_created_at_idx ON public.payload_migrations USING btree (created_at);


--
-- Name: payload_migrations_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_migrations_updated_at_idx ON public.payload_migrations USING btree (updated_at);


--
-- Name: payload_preferences_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_preferences_created_at_idx ON public.payload_preferences USING btree (created_at);


--
-- Name: payload_preferences_key_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_preferences_key_idx ON public.payload_preferences USING btree (key);


--
-- Name: payload_preferences_rels_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_preferences_rels_order_idx ON public.payload_preferences_rels USING btree ("order");


--
-- Name: payload_preferences_rels_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_preferences_rels_parent_idx ON public.payload_preferences_rels USING btree (parent_id);


--
-- Name: payload_preferences_rels_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_preferences_rels_path_idx ON public.payload_preferences_rels USING btree (path);


--
-- Name: payload_preferences_rels_users_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_preferences_rels_users_id_idx ON public.payload_preferences_rels USING btree (users_id);


--
-- Name: payload_preferences_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payload_preferences_updated_at_idx ON public.payload_preferences USING btree (updated_at);


--
-- Name: posts__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX posts__status_idx ON public.posts USING btree (_status);


--
-- Name: posts_author_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX posts_author_idx ON public.posts USING btree (author_id);


--
-- Name: posts_category_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX posts_category_idx ON public.posts USING btree (category_id);


--
-- Name: posts_cover_image_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX posts_cover_image_image_idx ON public.posts_cover_image USING btree (image_id);


--
-- Name: posts_cover_image_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX posts_cover_image_order_idx ON public.posts_cover_image USING btree (_order);


--
-- Name: posts_cover_image_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX posts_cover_image_parent_id_idx ON public.posts_cover_image USING btree (_parent_id);


--
-- Name: posts_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX posts_created_at_idx ON public.posts USING btree (created_at);


--
-- Name: posts_tags_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX posts_tags_order_idx ON public.posts_tags USING btree (_order);


--
-- Name: posts_tags_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX posts_tags_parent_id_idx ON public.posts_tags USING btree (_parent_id);


--
-- Name: posts_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX posts_tenant_idx ON public.posts USING btree (tenant_id);


--
-- Name: posts_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX posts_updated_at_idx ON public.posts USING btree (updated_at);


--
-- Name: product_pages__status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages__status_idx ON public.product_pages USING btree (_status);


--
-- Name: product_pages_blocks_artemis_block_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_artemis_block_order_idx ON public.product_pages_blocks_artemis_block USING btree (_order);


--
-- Name: product_pages_blocks_artemis_block_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_artemis_block_parent_id_idx ON public.product_pages_blocks_artemis_block USING btree (_parent_id);


--
-- Name: product_pages_blocks_artemis_block_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_artemis_block_path_idx ON public.product_pages_blocks_artemis_block USING btree (_path);


--
-- Name: product_pages_blocks_brand_slider_brand_logo_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_brand_slider_brand_logo_order_idx ON public.product_pages_blocks_brand_slider_brand_logo USING btree (_order);


--
-- Name: product_pages_blocks_brand_slider_brand_logo_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_brand_slider_brand_logo_parent_id_idx ON public.product_pages_blocks_brand_slider_brand_logo USING btree (_parent_id);


--
-- Name: product_pages_blocks_brand_slider_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_brand_slider_order_idx ON public.product_pages_blocks_brand_slider USING btree (_order);


--
-- Name: product_pages_blocks_brand_slider_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_brand_slider_parent_id_idx ON public.product_pages_blocks_brand_slider USING btree (_parent_id);


--
-- Name: product_pages_blocks_brand_slider_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_brand_slider_path_idx ON public.product_pages_blocks_brand_slider USING btree (_path);


--
-- Name: product_pages_blocks_card_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_card_order_idx ON public.product_pages_blocks_card USING btree (_order);


--
-- Name: product_pages_blocks_card_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_card_parent_id_idx ON public.product_pages_blocks_card USING btree (_parent_id);


--
-- Name: product_pages_blocks_card_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_card_path_idx ON public.product_pages_blocks_card USING btree (_path);


--
-- Name: product_pages_blocks_card_showcase_card_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_card_showcase_card_order_idx ON public.product_pages_blocks_card_showcase_card USING btree (_order);


--
-- Name: product_pages_blocks_card_showcase_card_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_card_showcase_card_parent_id_idx ON public.product_pages_blocks_card_showcase_card USING btree (_parent_id);


--
-- Name: product_pages_blocks_card_showcase_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_card_showcase_order_idx ON public.product_pages_blocks_card_showcase USING btree (_order);


--
-- Name: product_pages_blocks_card_showcase_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_card_showcase_parent_id_idx ON public.product_pages_blocks_card_showcase USING btree (_parent_id);


--
-- Name: product_pages_blocks_card_showcase_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_card_showcase_path_idx ON public.product_pages_blocks_card_showcase USING btree (_path);


--
-- Name: product_pages_blocks_categories_block_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_categories_block_order_idx ON public.product_pages_blocks_categories_block USING btree (_order);


--
-- Name: product_pages_blocks_categories_block_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_categories_block_parent_id_idx ON public.product_pages_blocks_categories_block USING btree (_parent_id);


--
-- Name: product_pages_blocks_categories_block_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_categories_block_path_idx ON public.product_pages_blocks_categories_block USING btree (_path);


--
-- Name: product_pages_blocks_category_showcase_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_category_showcase_order_idx ON public.product_pages_blocks_category_showcase USING btree (_order);


--
-- Name: product_pages_blocks_category_showcase_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_category_showcase_parent_id_idx ON public.product_pages_blocks_category_showcase USING btree (_parent_id);


--
-- Name: product_pages_blocks_category_showcase_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_category_showcase_path_idx ON public.product_pages_blocks_category_showcase USING btree (_path);


--
-- Name: product_pages_blocks_daily_deal_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_daily_deal_order_idx ON public.product_pages_blocks_daily_deal USING btree (_order);


--
-- Name: product_pages_blocks_daily_deal_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_daily_deal_parent_id_idx ON public.product_pages_blocks_daily_deal USING btree (_parent_id);


--
-- Name: product_pages_blocks_daily_deal_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_daily_deal_path_idx ON public.product_pages_blocks_daily_deal USING btree (_path);


--
-- Name: product_pages_blocks_daily_deal_product_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_daily_deal_product_order_idx ON public.product_pages_blocks_daily_deal_product USING btree (_order);


--
-- Name: product_pages_blocks_daily_deal_product_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_daily_deal_product_parent_id_idx ON public.product_pages_blocks_daily_deal_product USING btree (_parent_id);


--
-- Name: product_pages_blocks_featured_products_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_featured_products_order_idx ON public.product_pages_blocks_featured_products USING btree (_order);


--
-- Name: product_pages_blocks_featured_products_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_featured_products_parent_id_idx ON public.product_pages_blocks_featured_products USING btree (_parent_id);


--
-- Name: product_pages_blocks_featured_products_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_featured_products_path_idx ON public.product_pages_blocks_featured_products USING btree (_path);


--
-- Name: product_pages_blocks_featured_products_prod_id_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_featured_products_prod_id_order_idx ON public.product_pages_blocks_featured_products_prod_id USING btree (_order);


--
-- Name: product_pages_blocks_featured_products_prod_id_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_featured_products_prod_id_parent_id_idx ON public.product_pages_blocks_featured_products_prod_id USING btree (_parent_id);


--
-- Name: product_pages_blocks_hero_carousel_heroslider_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hero_carousel_heroslider_order_idx ON public.product_pages_blocks_hero_carousel_heroslider USING btree (_order);


--
-- Name: product_pages_blocks_hero_carousel_heroslider_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hero_carousel_heroslider_parent_id_idx ON public.product_pages_blocks_hero_carousel_heroslider USING btree (_parent_id);


--
-- Name: product_pages_blocks_hero_carousel_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hero_carousel_order_idx ON public.product_pages_blocks_hero_carousel USING btree (_order);


--
-- Name: product_pages_blocks_hero_carousel_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hero_carousel_parent_id_idx ON public.product_pages_blocks_hero_carousel USING btree (_parent_id);


--
-- Name: product_pages_blocks_hero_carousel_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hero_carousel_path_idx ON public.product_pages_blocks_hero_carousel USING btree (_path);


--
-- Name: product_pages_blocks_hero_grid_bottom_cards_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hero_grid_bottom_cards_order_idx ON public.product_pages_blocks_hero_grid_bottom_cards USING btree (_order);


--
-- Name: product_pages_blocks_hero_grid_bottom_cards_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hero_grid_bottom_cards_parent_id_idx ON public.product_pages_blocks_hero_grid_bottom_cards USING btree (_parent_id);


--
-- Name: product_pages_blocks_hero_grid_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hero_grid_order_idx ON public.product_pages_blocks_hero_grid USING btree (_order);


--
-- Name: product_pages_blocks_hero_grid_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hero_grid_parent_id_idx ON public.product_pages_blocks_hero_grid USING btree (_parent_id);


--
-- Name: product_pages_blocks_hero_grid_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hero_grid_path_idx ON public.product_pages_blocks_hero_grid USING btree (_path);


--
-- Name: product_pages_blocks_hero_grid_side_cards_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hero_grid_side_cards_order_idx ON public.product_pages_blocks_hero_grid_side_cards USING btree (_order);


--
-- Name: product_pages_blocks_hero_grid_side_cards_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hero_grid_side_cards_parent_id_idx ON public.product_pages_blocks_hero_grid_side_cards USING btree (_parent_id);


--
-- Name: product_pages_blocks_hot_deals_deals_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hot_deals_deals_order_idx ON public.product_pages_blocks_hot_deals_deals USING btree (_order);


--
-- Name: product_pages_blocks_hot_deals_deals_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hot_deals_deals_parent_id_idx ON public.product_pages_blocks_hot_deals_deals USING btree (_parent_id);


--
-- Name: product_pages_blocks_hot_deals_deals_product_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hot_deals_deals_product_order_idx ON public.product_pages_blocks_hot_deals_deals_product USING btree (_order);


--
-- Name: product_pages_blocks_hot_deals_deals_product_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hot_deals_deals_product_parent_id_idx ON public.product_pages_blocks_hot_deals_deals_product USING btree (_parent_id);


--
-- Name: product_pages_blocks_hot_deals_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hot_deals_order_idx ON public.product_pages_blocks_hot_deals USING btree (_order);


--
-- Name: product_pages_blocks_hot_deals_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hot_deals_parent_id_idx ON public.product_pages_blocks_hot_deals USING btree (_parent_id);


--
-- Name: product_pages_blocks_hot_deals_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_hot_deals_path_idx ON public.product_pages_blocks_hot_deals USING btree (_path);


--
-- Name: product_pages_blocks_icon_grid_icon_item_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_icon_grid_icon_item_order_idx ON public.product_pages_blocks_icon_grid_icon_item USING btree (_order);


--
-- Name: product_pages_blocks_icon_grid_icon_item_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_icon_grid_icon_item_parent_id_idx ON public.product_pages_blocks_icon_grid_icon_item USING btree (_parent_id);


--
-- Name: product_pages_blocks_icon_grid_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_icon_grid_order_idx ON public.product_pages_blocks_icon_grid USING btree (_order);


--
-- Name: product_pages_blocks_icon_grid_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_icon_grid_parent_id_idx ON public.product_pages_blocks_icon_grid USING btree (_parent_id);


--
-- Name: product_pages_blocks_icon_grid_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_icon_grid_path_idx ON public.product_pages_blocks_icon_grid USING btree (_path);


--
-- Name: product_pages_blocks_image_features_items_icon_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_image_features_items_icon_idx ON public.product_pages_blocks_image_features_items USING btree (icon_id);


--
-- Name: product_pages_blocks_image_features_items_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_image_features_items_order_idx ON public.product_pages_blocks_image_features_items USING btree (_order);


--
-- Name: product_pages_blocks_image_features_items_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_image_features_items_parent_id_idx ON public.product_pages_blocks_image_features_items USING btree (_parent_id);


--
-- Name: product_pages_blocks_image_features_main_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_image_features_main_image_idx ON public.product_pages_blocks_image_features USING btree (main_image_id);


--
-- Name: product_pages_blocks_image_features_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_image_features_order_idx ON public.product_pages_blocks_image_features USING btree (_order);


--
-- Name: product_pages_blocks_image_features_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_image_features_parent_id_idx ON public.product_pages_blocks_image_features USING btree (_parent_id);


--
-- Name: product_pages_blocks_image_features_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_image_features_path_idx ON public.product_pages_blocks_image_features USING btree (_path);


--
-- Name: product_pages_blocks_marquee_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_marquee_order_idx ON public.product_pages_blocks_marquee USING btree (_order);


--
-- Name: product_pages_blocks_marquee_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_marquee_parent_id_idx ON public.product_pages_blocks_marquee USING btree (_parent_id);


--
-- Name: product_pages_blocks_marquee_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_marquee_path_idx ON public.product_pages_blocks_marquee USING btree (_path);


--
-- Name: product_pages_blocks_marquee_tags_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_marquee_tags_order_idx ON public.product_pages_blocks_marquee_tags USING btree (_order);


--
-- Name: product_pages_blocks_marquee_tags_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_marquee_tags_parent_id_idx ON public.product_pages_blocks_marquee_tags USING btree (_parent_id);


--
-- Name: product_pages_blocks_new_products_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_new_products_order_idx ON public.product_pages_blocks_new_products USING btree (_order);


--
-- Name: product_pages_blocks_new_products_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_new_products_parent_id_idx ON public.product_pages_blocks_new_products USING btree (_parent_id);


--
-- Name: product_pages_blocks_new_products_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_new_products_path_idx ON public.product_pages_blocks_new_products USING btree (_path);


--
-- Name: product_pages_blocks_new_products_products_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_new_products_products_order_idx ON public.product_pages_blocks_new_products_products USING btree (_order);


--
-- Name: product_pages_blocks_new_products_products_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_new_products_products_parent_id_idx ON public.product_pages_blocks_new_products_products USING btree (_parent_id);


--
-- Name: product_pages_blocks_promotional_banner_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_promotional_banner_order_idx ON public.product_pages_blocks_promotional_banner USING btree (_order);


--
-- Name: product_pages_blocks_promotional_banner_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_promotional_banner_parent_id_idx ON public.product_pages_blocks_promotional_banner USING btree (_parent_id);


--
-- Name: product_pages_blocks_promotional_banner_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_promotional_banner_path_idx ON public.product_pages_blocks_promotional_banner USING btree (_path);


--
-- Name: product_pages_blocks_searchbar_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_searchbar_order_idx ON public.product_pages_blocks_searchbar USING btree (_order);


--
-- Name: product_pages_blocks_searchbar_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_searchbar_parent_id_idx ON public.product_pages_blocks_searchbar USING btree (_parent_id);


--
-- Name: product_pages_blocks_searchbar_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_blocks_searchbar_path_idx ON public.product_pages_blocks_searchbar USING btree (_path);


--
-- Name: product_pages_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_created_at_idx ON public.product_pages USING btree (created_at);


--
-- Name: product_pages_rels_media_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_rels_media_id_idx ON public.product_pages_rels USING btree (media_id);


--
-- Name: product_pages_rels_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_rels_order_idx ON public.product_pages_rels USING btree ("order");


--
-- Name: product_pages_rels_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_rels_parent_idx ON public.product_pages_rels USING btree (parent_id);


--
-- Name: product_pages_rels_path_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_rels_path_idx ON public.product_pages_rels USING btree (path);


--
-- Name: product_pages_slug_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX product_pages_slug_idx ON public.product_pages USING btree (slug);


--
-- Name: product_pages_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_tenant_idx ON public.product_pages USING btree (tenant_id);


--
-- Name: product_pages_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_pages_updated_at_idx ON public.product_pages USING btree (updated_at);


--
-- Name: products_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX products_created_at_idx ON public.products USING btree (created_at);


--
-- Name: products_features_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX products_features_order_idx ON public.products_features USING btree (_order);


--
-- Name: products_features_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX products_features_parent_id_idx ON public.products_features USING btree (_parent_id);


--
-- Name: products_gallery_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX products_gallery_image_idx ON public.products_gallery USING btree (image_id);


--
-- Name: products_gallery_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX products_gallery_order_idx ON public.products_gallery USING btree (_order);


--
-- Name: products_gallery_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX products_gallery_parent_id_idx ON public.products_gallery USING btree (_parent_id);


--
-- Name: products_seo_seo_og_image_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX products_seo_seo_og_image_idx ON public.products USING btree (seo_og_image_id);


--
-- Name: products_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX products_tenant_idx ON public.products USING btree (tenant_id);


--
-- Name: products_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX products_updated_at_idx ON public.products USING btree (updated_at);


--
-- Name: tenants_branding_branding_favicon_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tenants_branding_branding_favicon_idx ON public.tenants USING btree (branding_favicon_id);


--
-- Name: tenants_branding_branding_logo_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tenants_branding_branding_logo_idx ON public.tenants USING btree (branding_logo_id);


--
-- Name: tenants_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tenants_created_at_idx ON public.tenants USING btree (created_at);


--
-- Name: tenants_slug_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX tenants_slug_idx ON public.tenants USING btree (slug);


--
-- Name: tenants_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tenants_updated_at_idx ON public.tenants USING btree (updated_at);


--
-- Name: users_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_created_at_idx ON public.users USING btree (created_at);


--
-- Name: users_email_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_email_idx ON public.users USING btree (email);


--
-- Name: users_sessions_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_sessions_order_idx ON public.users_sessions USING btree (_order);


--
-- Name: users_sessions_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_sessions_parent_id_idx ON public.users_sessions USING btree (_parent_id);


--
-- Name: users_tenants_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_tenants_order_idx ON public.users_tenants USING btree (_order);


--
-- Name: users_tenants_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_tenants_parent_id_idx ON public.users_tenants USING btree (_parent_id);


--
-- Name: users_tenants_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_tenants_tenant_idx ON public.users_tenants USING btree (tenant_id);


--
-- Name: users_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_updated_at_idx ON public.users USING btree (updated_at);


--
-- Name: _animated_badges_v _animated_badges_v_parent_id_animated_badges_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._animated_badges_v
    ADD CONSTRAINT _animated_badges_v_parent_id_animated_badges_id_fk FOREIGN KEY (parent_id) REFERENCES public.animated_badges(id) ON DELETE SET NULL;


--
-- Name: _animated_badges_v _animated_badges_v_version_lottie_file_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._animated_badges_v
    ADD CONSTRAINT _animated_badges_v_version_lottie_file_id_media_id_fk FOREIGN KEY (version_lottie_file_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: _animated_badges_v _animated_badges_v_version_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._animated_badges_v
    ADD CONSTRAINT _animated_badges_v_version_tenant_id_tenants_id_fk FOREIGN KEY (version_tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: _authors_v _authors_v_parent_id_authors_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._authors_v
    ADD CONSTRAINT _authors_v_parent_id_authors_id_fk FOREIGN KEY (parent_id) REFERENCES public.authors(id) ON DELETE SET NULL;


--
-- Name: _authors_v _authors_v_version_avatar_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._authors_v
    ADD CONSTRAINT _authors_v_version_avatar_id_media_id_fk FOREIGN KEY (version_avatar_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: _authors_v _authors_v_version_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._authors_v
    ADD CONSTRAINT _authors_v_version_tenant_id_tenants_id_fk FOREIGN KEY (version_tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: _category_overview_v _category_overview_v_parent_id_category_overview_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._category_overview_v
    ADD CONSTRAINT _category_overview_v_parent_id_category_overview_id_fk FOREIGN KEY (parent_id) REFERENCES public.category_overview(id) ON DELETE SET NULL;


--
-- Name: _category_overview_v _category_overview_v_version_hero_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._category_overview_v
    ADD CONSTRAINT _category_overview_v_version_hero_image_id_media_id_fk FOREIGN KEY (version_hero_image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: _category_overview_v _category_overview_v_version_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._category_overview_v
    ADD CONSTRAINT _category_overview_v_version_tenant_id_tenants_id_fk FOREIGN KEY (version_tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: _category_pages_v _category_pages_v_parent_id_category_pages_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._category_pages_v
    ADD CONSTRAINT _category_pages_v_parent_id_category_pages_id_fk FOREIGN KEY (parent_id) REFERENCES public.category_pages(id) ON DELETE SET NULL;


--
-- Name: _category_pages_v _category_pages_v_version_category_id_categories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._category_pages_v
    ADD CONSTRAINT _category_pages_v_version_category_id_categories_id_fk FOREIGN KEY (version_category_id) REFERENCES public.categories(id) ON DELETE SET NULL;


--
-- Name: _category_pages_v _category_pages_v_version_hero_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._category_pages_v
    ADD CONSTRAINT _category_pages_v_version_hero_image_id_media_id_fk FOREIGN KEY (version_hero_image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: _category_pages_v _category_pages_v_version_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._category_pages_v
    ADD CONSTRAINT _category_pages_v_version_tenant_id_tenants_id_fk FOREIGN KEY (version_tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: _cs_cats_v _cs_cats_v_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._cs_cats_v
    ADD CONSTRAINT _cs_cats_v_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_category_showcase(id) ON DELETE CASCADE;


--
-- Name: _fp_prods_v _fp_prods_v_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._fp_prods_v
    ADD CONSTRAINT _fp_prods_v_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._category_pages_v(id) ON DELETE CASCADE;


--
-- Name: _information_pages_v _information_pages_v_parent_id_information_pages_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._information_pages_v
    ADD CONSTRAINT _information_pages_v_parent_id_information_pages_id_fk FOREIGN KEY (parent_id) REFERENCES public.information_pages(id) ON DELETE SET NULL;


--
-- Name: _information_pages_v _information_pages_v_version_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._information_pages_v
    ADD CONSTRAINT _information_pages_v_version_tenant_id_tenants_id_fk FOREIGN KEY (version_tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: _pages_v_blocks_artemis_block _pages_v_blocks_artemis_block_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_artemis_block
    ADD CONSTRAINT _pages_v_blocks_artemis_block_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_brand_slider_brand_logo _pages_v_blocks_brand_slider_brand_logo_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_brand_slider_brand_logo
    ADD CONSTRAINT _pages_v_blocks_brand_slider_brand_logo_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v_blocks_brand_slider(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_brand_slider _pages_v_blocks_brand_slider_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_brand_slider
    ADD CONSTRAINT _pages_v_blocks_brand_slider_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_card _pages_v_blocks_card_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_card
    ADD CONSTRAINT _pages_v_blocks_card_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_card_showcase_card _pages_v_blocks_card_showcase_card_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_card_showcase_card
    ADD CONSTRAINT _pages_v_blocks_card_showcase_card_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v_blocks_card_showcase(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_card_showcase _pages_v_blocks_card_showcase_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_card_showcase
    ADD CONSTRAINT _pages_v_blocks_card_showcase_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_categories_block _pages_v_blocks_categories_block_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_categories_block
    ADD CONSTRAINT _pages_v_blocks_categories_block_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_category_showcase _pages_v_blocks_category_showcase_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_category_showcase
    ADD CONSTRAINT _pages_v_blocks_category_showcase_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_daily_deal _pages_v_blocks_daily_deal_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_daily_deal
    ADD CONSTRAINT _pages_v_blocks_daily_deal_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_daily_deal_product _pages_v_blocks_daily_deal_product_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_daily_deal_product
    ADD CONSTRAINT _pages_v_blocks_daily_deal_product_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v_blocks_daily_deal(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_featured_products _pages_v_blocks_featured_products_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_featured_products
    ADD CONSTRAINT _pages_v_blocks_featured_products_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_featured_products_prod_id _pages_v_blocks_featured_products_prod_id_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_featured_products_prod_id
    ADD CONSTRAINT _pages_v_blocks_featured_products_prod_id_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v_blocks_featured_products(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_hero_carousel_heroslider _pages_v_blocks_hero_carousel_heroslider_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_carousel_heroslider
    ADD CONSTRAINT _pages_v_blocks_hero_carousel_heroslider_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v_blocks_hero_carousel(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_hero_carousel _pages_v_blocks_hero_carousel_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_carousel
    ADD CONSTRAINT _pages_v_blocks_hero_carousel_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_hero_grid_bottom_cards _pages_v_blocks_hero_grid_bottom_cards_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_grid_bottom_cards
    ADD CONSTRAINT _pages_v_blocks_hero_grid_bottom_cards_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v_blocks_hero_grid(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_hero_grid _pages_v_blocks_hero_grid_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_grid
    ADD CONSTRAINT _pages_v_blocks_hero_grid_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_hero_grid_side_cards _pages_v_blocks_hero_grid_side_cards_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hero_grid_side_cards
    ADD CONSTRAINT _pages_v_blocks_hero_grid_side_cards_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v_blocks_hero_grid(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_hot_deals_deals _pages_v_blocks_hot_deals_deals_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hot_deals_deals
    ADD CONSTRAINT _pages_v_blocks_hot_deals_deals_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v_blocks_hot_deals(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_hot_deals_deals_product _pages_v_blocks_hot_deals_deals_product_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hot_deals_deals_product
    ADD CONSTRAINT _pages_v_blocks_hot_deals_deals_product_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v_blocks_hot_deals_deals(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_hot_deals _pages_v_blocks_hot_deals_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_hot_deals
    ADD CONSTRAINT _pages_v_blocks_hot_deals_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_icon_grid_icon_item _pages_v_blocks_icon_grid_icon_item_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_icon_grid_icon_item
    ADD CONSTRAINT _pages_v_blocks_icon_grid_icon_item_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v_blocks_icon_grid(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_icon_grid _pages_v_blocks_icon_grid_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_icon_grid
    ADD CONSTRAINT _pages_v_blocks_icon_grid_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_image_features_items _pages_v_blocks_image_features_items_icon_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_image_features_items
    ADD CONSTRAINT _pages_v_blocks_image_features_items_icon_id_media_id_fk FOREIGN KEY (icon_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: _pages_v_blocks_image_features_items _pages_v_blocks_image_features_items_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_image_features_items
    ADD CONSTRAINT _pages_v_blocks_image_features_items_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v_blocks_image_features(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_image_features _pages_v_blocks_image_features_main_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_image_features
    ADD CONSTRAINT _pages_v_blocks_image_features_main_image_id_media_id_fk FOREIGN KEY (main_image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: _pages_v_blocks_image_features _pages_v_blocks_image_features_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_image_features
    ADD CONSTRAINT _pages_v_blocks_image_features_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_marquee _pages_v_blocks_marquee_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_marquee
    ADD CONSTRAINT _pages_v_blocks_marquee_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_marquee_tags _pages_v_blocks_marquee_tags_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_marquee_tags
    ADD CONSTRAINT _pages_v_blocks_marquee_tags_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v_blocks_marquee(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_new_products _pages_v_blocks_new_products_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_new_products
    ADD CONSTRAINT _pages_v_blocks_new_products_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_new_products_products _pages_v_blocks_new_products_products_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_new_products_products
    ADD CONSTRAINT _pages_v_blocks_new_products_products_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v_blocks_new_products(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_promotional_banner _pages_v_blocks_promotional_banner_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_promotional_banner
    ADD CONSTRAINT _pages_v_blocks_promotional_banner_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v_blocks_searchbar _pages_v_blocks_searchbar_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_blocks_searchbar
    ADD CONSTRAINT _pages_v_blocks_searchbar_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v _pages_v_parent_id_pages_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v
    ADD CONSTRAINT _pages_v_parent_id_pages_id_fk FOREIGN KEY (parent_id) REFERENCES public.pages(id) ON DELETE SET NULL;


--
-- Name: _pages_v_rels _pages_v_rels_media_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_rels
    ADD CONSTRAINT _pages_v_rels_media_fk FOREIGN KEY (media_id) REFERENCES public.media(id) ON DELETE CASCADE;


--
-- Name: _pages_v_rels _pages_v_rels_parent_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v_rels
    ADD CONSTRAINT _pages_v_rels_parent_fk FOREIGN KEY (parent_id) REFERENCES public._pages_v(id) ON DELETE CASCADE;


--
-- Name: _pages_v _pages_v_version_seo_og_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v
    ADD CONSTRAINT _pages_v_version_seo_og_image_id_media_id_fk FOREIGN KEY (version_seo_og_image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: _pages_v _pages_v_version_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._pages_v
    ADD CONSTRAINT _pages_v_version_tenant_id_tenants_id_fk FOREIGN KEY (version_tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: _posts_v _posts_v_parent_id_posts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._posts_v
    ADD CONSTRAINT _posts_v_parent_id_posts_id_fk FOREIGN KEY (parent_id) REFERENCES public.posts(id) ON DELETE SET NULL;


--
-- Name: _posts_v _posts_v_version_author_id_authors_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._posts_v
    ADD CONSTRAINT _posts_v_version_author_id_authors_id_fk FOREIGN KEY (version_author_id) REFERENCES public.authors(id) ON DELETE SET NULL;


--
-- Name: _posts_v _posts_v_version_category_id_categories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._posts_v
    ADD CONSTRAINT _posts_v_version_category_id_categories_id_fk FOREIGN KEY (version_category_id) REFERENCES public.categories(id) ON DELETE SET NULL;


--
-- Name: _posts_v_version_cover_image _posts_v_version_cover_image_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._posts_v_version_cover_image
    ADD CONSTRAINT _posts_v_version_cover_image_image_id_media_id_fk FOREIGN KEY (image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: _posts_v_version_cover_image _posts_v_version_cover_image_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._posts_v_version_cover_image
    ADD CONSTRAINT _posts_v_version_cover_image_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._posts_v(id) ON DELETE CASCADE;


--
-- Name: _posts_v_version_tags _posts_v_version_tags_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._posts_v_version_tags
    ADD CONSTRAINT _posts_v_version_tags_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._posts_v(id) ON DELETE CASCADE;


--
-- Name: _posts_v _posts_v_version_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._posts_v
    ADD CONSTRAINT _posts_v_version_tenant_id_tenants_id_fk FOREIGN KEY (version_tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: _product_pages_v_blocks_artemis_block _product_pages_v_blocks_artemis_block_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_artemis_block
    ADD CONSTRAINT _product_pages_v_blocks_artemis_block_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_brand_slider_brand_logo _product_pages_v_blocks_brand_slider_brand_logo_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_brand_slider_brand_logo
    ADD CONSTRAINT _product_pages_v_blocks_brand_slider_brand_logo_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_brand_slider(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_brand_slider _product_pages_v_blocks_brand_slider_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_brand_slider
    ADD CONSTRAINT _product_pages_v_blocks_brand_slider_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_card _product_pages_v_blocks_card_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_card
    ADD CONSTRAINT _product_pages_v_blocks_card_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_card_showcase_card _product_pages_v_blocks_card_showcase_card_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_card_showcase_card
    ADD CONSTRAINT _product_pages_v_blocks_card_showcase_card_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_card_showcase(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_card_showcase _product_pages_v_blocks_card_showcase_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_card_showcase
    ADD CONSTRAINT _product_pages_v_blocks_card_showcase_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_categories_block _product_pages_v_blocks_categories_block_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_categories_block
    ADD CONSTRAINT _product_pages_v_blocks_categories_block_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_category_showcase _product_pages_v_blocks_category_showcase_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_category_showcase
    ADD CONSTRAINT _product_pages_v_blocks_category_showcase_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_daily_deal _product_pages_v_blocks_daily_deal_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_daily_deal
    ADD CONSTRAINT _product_pages_v_blocks_daily_deal_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_daily_deal_product _product_pages_v_blocks_daily_deal_product_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_daily_deal_product
    ADD CONSTRAINT _product_pages_v_blocks_daily_deal_product_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_daily_deal(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_featured_products _product_pages_v_blocks_featured_products_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_featured_products
    ADD CONSTRAINT _product_pages_v_blocks_featured_products_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_featured_products_prod_id _product_pages_v_blocks_featured_products_prod_id_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_featured_products_prod_id
    ADD CONSTRAINT _product_pages_v_blocks_featured_products_prod_id_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_featured_products(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_hero_carousel_heroslider _product_pages_v_blocks_hero_carousel_heroslider_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_carousel_heroslider
    ADD CONSTRAINT _product_pages_v_blocks_hero_carousel_heroslider_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_hero_carousel(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_hero_carousel _product_pages_v_blocks_hero_carousel_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_carousel
    ADD CONSTRAINT _product_pages_v_blocks_hero_carousel_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_hero_grid_bottom_cards _product_pages_v_blocks_hero_grid_bottom_cards_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_grid_bottom_cards
    ADD CONSTRAINT _product_pages_v_blocks_hero_grid_bottom_cards_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_hero_grid(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_hero_grid _product_pages_v_blocks_hero_grid_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_grid
    ADD CONSTRAINT _product_pages_v_blocks_hero_grid_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_hero_grid_side_cards _product_pages_v_blocks_hero_grid_side_cards_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hero_grid_side_cards
    ADD CONSTRAINT _product_pages_v_blocks_hero_grid_side_cards_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_hero_grid(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_hot_deals_deals _product_pages_v_blocks_hot_deals_deals_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hot_deals_deals
    ADD CONSTRAINT _product_pages_v_blocks_hot_deals_deals_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_hot_deals(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_hot_deals_deals_product _product_pages_v_blocks_hot_deals_deals_product_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hot_deals_deals_product
    ADD CONSTRAINT _product_pages_v_blocks_hot_deals_deals_product_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_hot_deals_deals(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_hot_deals _product_pages_v_blocks_hot_deals_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_hot_deals
    ADD CONSTRAINT _product_pages_v_blocks_hot_deals_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_icon_grid_icon_item _product_pages_v_blocks_icon_grid_icon_item_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_icon_grid_icon_item
    ADD CONSTRAINT _product_pages_v_blocks_icon_grid_icon_item_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_icon_grid(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_icon_grid _product_pages_v_blocks_icon_grid_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_icon_grid
    ADD CONSTRAINT _product_pages_v_blocks_icon_grid_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_image_features_items _product_pages_v_blocks_image_features_items_icon_id_media_id_f; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_image_features_items
    ADD CONSTRAINT _product_pages_v_blocks_image_features_items_icon_id_media_id_f FOREIGN KEY (icon_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: _product_pages_v_blocks_image_features_items _product_pages_v_blocks_image_features_items_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_image_features_items
    ADD CONSTRAINT _product_pages_v_blocks_image_features_items_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_image_features(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_image_features _product_pages_v_blocks_image_features_main_image_id_media_id_f; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_image_features
    ADD CONSTRAINT _product_pages_v_blocks_image_features_main_image_id_media_id_f FOREIGN KEY (main_image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: _product_pages_v_blocks_image_features _product_pages_v_blocks_image_features_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_image_features
    ADD CONSTRAINT _product_pages_v_blocks_image_features_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_marquee _product_pages_v_blocks_marquee_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_marquee
    ADD CONSTRAINT _product_pages_v_blocks_marquee_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_marquee_tags _product_pages_v_blocks_marquee_tags_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_marquee_tags
    ADD CONSTRAINT _product_pages_v_blocks_marquee_tags_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_marquee(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_new_products _product_pages_v_blocks_new_products_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_new_products
    ADD CONSTRAINT _product_pages_v_blocks_new_products_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_new_products_products _product_pages_v_blocks_new_products_products_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_new_products_products
    ADD CONSTRAINT _product_pages_v_blocks_new_products_products_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v_blocks_new_products(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_promotional_banner _product_pages_v_blocks_promotional_banner_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_promotional_banner
    ADD CONSTRAINT _product_pages_v_blocks_promotional_banner_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_blocks_searchbar _product_pages_v_blocks_searchbar_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_blocks_searchbar
    ADD CONSTRAINT _product_pages_v_blocks_searchbar_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v _product_pages_v_parent_id_product_pages_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v
    ADD CONSTRAINT _product_pages_v_parent_id_product_pages_id_fk FOREIGN KEY (parent_id) REFERENCES public.product_pages(id) ON DELETE SET NULL;


--
-- Name: _product_pages_v_rels _product_pages_v_rels_media_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_rels
    ADD CONSTRAINT _product_pages_v_rels_media_fk FOREIGN KEY (media_id) REFERENCES public.media(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v_rels _product_pages_v_rels_parent_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v_rels
    ADD CONSTRAINT _product_pages_v_rels_parent_fk FOREIGN KEY (parent_id) REFERENCES public._product_pages_v(id) ON DELETE CASCADE;


--
-- Name: _product_pages_v _product_pages_v_version_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._product_pages_v
    ADD CONSTRAINT _product_pages_v_version_tenant_id_tenants_id_fk FOREIGN KEY (version_tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: animated_badges animated_badges_lottie_file_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.animated_badges
    ADD CONSTRAINT animated_badges_lottie_file_id_media_id_fk FOREIGN KEY (lottie_file_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: animated_badges animated_badges_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.animated_badges
    ADD CONSTRAINT animated_badges_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: authors authors_avatar_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.authors
    ADD CONSTRAINT authors_avatar_id_media_id_fk FOREIGN KEY (avatar_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: authors authors_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.authors
    ADD CONSTRAINT authors_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: banners banners_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners
    ADD CONSTRAINT banners_image_id_media_id_fk FOREIGN KEY (image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: banners banners_image_mobile_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners
    ADD CONSTRAINT banners_image_mobile_id_media_id_fk FOREIGN KEY (image_mobile_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: banners banners_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners
    ADD CONSTRAINT banners_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: categories categories_icon_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_icon_image_id_media_id_fk FOREIGN KEY (icon_image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: categories categories_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_image_id_media_id_fk FOREIGN KEY (image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: categories categories_parent_id_categories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_parent_id_categories_id_fk FOREIGN KEY (parent_id) REFERENCES public.categories(id) ON DELETE SET NULL;


--
-- Name: categories categories_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: category_overview category_overview_hero_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_overview
    ADD CONSTRAINT category_overview_hero_image_id_media_id_fk FOREIGN KEY (hero_image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: category_overview category_overview_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_overview
    ADD CONSTRAINT category_overview_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: category_pages category_pages_category_id_categories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_pages
    ADD CONSTRAINT category_pages_category_id_categories_id_fk FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;


--
-- Name: category_pages category_pages_hero_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_pages
    ADD CONSTRAINT category_pages_hero_image_id_media_id_fk FOREIGN KEY (hero_image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: category_pages category_pages_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_pages
    ADD CONSTRAINT category_pages_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: cs_cats cs_cats_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cs_cats
    ADD CONSTRAINT cs_cats_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_category_showcase(id) ON DELETE CASCADE;


--
-- Name: fp_prods fp_prods_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fp_prods
    ADD CONSTRAINT fp_prods_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.category_pages(id) ON DELETE CASCADE;


--
-- Name: information_pages information_pages_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.information_pages
    ADD CONSTRAINT information_pages_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: media media_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media
    ADD CONSTRAINT media_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: menus_items_children menus_items_children_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menus_items_children
    ADD CONSTRAINT menus_items_children_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.menus_items(id) ON DELETE CASCADE;


--
-- Name: menus_items menus_items_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menus_items
    ADD CONSTRAINT menus_items_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.menus(id) ON DELETE CASCADE;


--
-- Name: menus menus_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menus
    ADD CONSTRAINT menus_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: pages_blocks_artemis_block pages_blocks_artemis_block_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_artemis_block
    ADD CONSTRAINT pages_blocks_artemis_block_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_brand_slider_brand_logo pages_blocks_brand_slider_brand_logo_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_brand_slider_brand_logo
    ADD CONSTRAINT pages_blocks_brand_slider_brand_logo_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages_blocks_brand_slider(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_brand_slider pages_blocks_brand_slider_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_brand_slider
    ADD CONSTRAINT pages_blocks_brand_slider_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_card pages_blocks_card_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_card
    ADD CONSTRAINT pages_blocks_card_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_card_showcase_card pages_blocks_card_showcase_card_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_card_showcase_card
    ADD CONSTRAINT pages_blocks_card_showcase_card_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages_blocks_card_showcase(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_card_showcase pages_blocks_card_showcase_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_card_showcase
    ADD CONSTRAINT pages_blocks_card_showcase_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_categories_block pages_blocks_categories_block_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_categories_block
    ADD CONSTRAINT pages_blocks_categories_block_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_category_showcase pages_blocks_category_showcase_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_category_showcase
    ADD CONSTRAINT pages_blocks_category_showcase_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_daily_deal pages_blocks_daily_deal_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_daily_deal
    ADD CONSTRAINT pages_blocks_daily_deal_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_daily_deal_product pages_blocks_daily_deal_product_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_daily_deal_product
    ADD CONSTRAINT pages_blocks_daily_deal_product_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages_blocks_daily_deal(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_featured_products pages_blocks_featured_products_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_featured_products
    ADD CONSTRAINT pages_blocks_featured_products_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_featured_products_prod_id pages_blocks_featured_products_prod_id_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_featured_products_prod_id
    ADD CONSTRAINT pages_blocks_featured_products_prod_id_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages_blocks_featured_products(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_hero_carousel_heroslider pages_blocks_hero_carousel_heroslider_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hero_carousel_heroslider
    ADD CONSTRAINT pages_blocks_hero_carousel_heroslider_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages_blocks_hero_carousel(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_hero_carousel pages_blocks_hero_carousel_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hero_carousel
    ADD CONSTRAINT pages_blocks_hero_carousel_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_hero_grid_bottom_cards pages_blocks_hero_grid_bottom_cards_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hero_grid_bottom_cards
    ADD CONSTRAINT pages_blocks_hero_grid_bottom_cards_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages_blocks_hero_grid(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_hero_grid pages_blocks_hero_grid_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hero_grid
    ADD CONSTRAINT pages_blocks_hero_grid_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_hero_grid_side_cards pages_blocks_hero_grid_side_cards_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hero_grid_side_cards
    ADD CONSTRAINT pages_blocks_hero_grid_side_cards_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages_blocks_hero_grid(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_hot_deals_deals pages_blocks_hot_deals_deals_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hot_deals_deals
    ADD CONSTRAINT pages_blocks_hot_deals_deals_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages_blocks_hot_deals(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_hot_deals_deals_product pages_blocks_hot_deals_deals_product_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hot_deals_deals_product
    ADD CONSTRAINT pages_blocks_hot_deals_deals_product_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages_blocks_hot_deals_deals(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_hot_deals pages_blocks_hot_deals_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_hot_deals
    ADD CONSTRAINT pages_blocks_hot_deals_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_icon_grid_icon_item pages_blocks_icon_grid_icon_item_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_icon_grid_icon_item
    ADD CONSTRAINT pages_blocks_icon_grid_icon_item_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages_blocks_icon_grid(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_icon_grid pages_blocks_icon_grid_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_icon_grid
    ADD CONSTRAINT pages_blocks_icon_grid_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_image_features_items pages_blocks_image_features_items_icon_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_image_features_items
    ADD CONSTRAINT pages_blocks_image_features_items_icon_id_media_id_fk FOREIGN KEY (icon_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: pages_blocks_image_features_items pages_blocks_image_features_items_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_image_features_items
    ADD CONSTRAINT pages_blocks_image_features_items_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages_blocks_image_features(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_image_features pages_blocks_image_features_main_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_image_features
    ADD CONSTRAINT pages_blocks_image_features_main_image_id_media_id_fk FOREIGN KEY (main_image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: pages_blocks_image_features pages_blocks_image_features_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_image_features
    ADD CONSTRAINT pages_blocks_image_features_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_marquee pages_blocks_marquee_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_marquee
    ADD CONSTRAINT pages_blocks_marquee_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_marquee_tags pages_blocks_marquee_tags_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_marquee_tags
    ADD CONSTRAINT pages_blocks_marquee_tags_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages_blocks_marquee(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_new_products pages_blocks_new_products_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_new_products
    ADD CONSTRAINT pages_blocks_new_products_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_new_products_products pages_blocks_new_products_products_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_new_products_products
    ADD CONSTRAINT pages_blocks_new_products_products_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages_blocks_new_products(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_promotional_banner pages_blocks_promotional_banner_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_promotional_banner
    ADD CONSTRAINT pages_blocks_promotional_banner_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_blocks_searchbar pages_blocks_searchbar_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_blocks_searchbar
    ADD CONSTRAINT pages_blocks_searchbar_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages_rels pages_rels_media_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_rels
    ADD CONSTRAINT pages_rels_media_fk FOREIGN KEY (media_id) REFERENCES public.media(id) ON DELETE CASCADE;


--
-- Name: pages_rels pages_rels_parent_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages_rels
    ADD CONSTRAINT pages_rels_parent_fk FOREIGN KEY (parent_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: pages pages_seo_og_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages
    ADD CONSTRAINT pages_seo_og_image_id_media_id_fk FOREIGN KEY (seo_og_image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: pages pages_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pages
    ADD CONSTRAINT pages_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_animated_badges_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_animated_badges_fk FOREIGN KEY (animated_badges_id) REFERENCES public.animated_badges(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_authors_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_authors_fk FOREIGN KEY (authors_id) REFERENCES public.authors(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_banners_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_banners_fk FOREIGN KEY (banners_id) REFERENCES public.banners(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_categories_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_categories_fk FOREIGN KEY (categories_id) REFERENCES public.categories(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_category_overview_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_category_overview_fk FOREIGN KEY (category_overview_id) REFERENCES public.category_overview(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_category_pages_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_category_pages_fk FOREIGN KEY (category_pages_id) REFERENCES public.category_pages(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_information_pages_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_information_pages_fk FOREIGN KEY (information_pages_id) REFERENCES public.information_pages(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_media_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_media_fk FOREIGN KEY (media_id) REFERENCES public.media(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_menus_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_menus_fk FOREIGN KEY (menus_id) REFERENCES public.menus(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_pages_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_pages_fk FOREIGN KEY (pages_id) REFERENCES public.pages(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_parent_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_parent_fk FOREIGN KEY (parent_id) REFERENCES public.payload_locked_documents(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_posts_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_posts_fk FOREIGN KEY (posts_id) REFERENCES public.posts(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_product_pages_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_product_pages_fk FOREIGN KEY (product_pages_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_products_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_products_fk FOREIGN KEY (products_id) REFERENCES public.products(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_tenants_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_tenants_fk FOREIGN KEY (tenants_id) REFERENCES public.tenants(id) ON DELETE CASCADE;


--
-- Name: payload_locked_documents_rels payload_locked_documents_rels_users_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_locked_documents_rels
    ADD CONSTRAINT payload_locked_documents_rels_users_fk FOREIGN KEY (users_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: payload_preferences_rels payload_preferences_rels_parent_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_preferences_rels
    ADD CONSTRAINT payload_preferences_rels_parent_fk FOREIGN KEY (parent_id) REFERENCES public.payload_preferences(id) ON DELETE CASCADE;


--
-- Name: payload_preferences_rels payload_preferences_rels_users_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payload_preferences_rels
    ADD CONSTRAINT payload_preferences_rels_users_fk FOREIGN KEY (users_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: posts posts_author_id_authors_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts
    ADD CONSTRAINT posts_author_id_authors_id_fk FOREIGN KEY (author_id) REFERENCES public.authors(id) ON DELETE SET NULL;


--
-- Name: posts posts_category_id_categories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts
    ADD CONSTRAINT posts_category_id_categories_id_fk FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;


--
-- Name: posts_cover_image posts_cover_image_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts_cover_image
    ADD CONSTRAINT posts_cover_image_image_id_media_id_fk FOREIGN KEY (image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: posts_cover_image posts_cover_image_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts_cover_image
    ADD CONSTRAINT posts_cover_image_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.posts(id) ON DELETE CASCADE;


--
-- Name: posts_tags posts_tags_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts_tags
    ADD CONSTRAINT posts_tags_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.posts(id) ON DELETE CASCADE;


--
-- Name: posts posts_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts
    ADD CONSTRAINT posts_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: product_pages_blocks_artemis_block product_pages_blocks_artemis_block_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_artemis_block
    ADD CONSTRAINT product_pages_blocks_artemis_block_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_brand_slider_brand_logo product_pages_blocks_brand_slider_brand_logo_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_brand_slider_brand_logo
    ADD CONSTRAINT product_pages_blocks_brand_slider_brand_logo_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_brand_slider(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_brand_slider product_pages_blocks_brand_slider_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_brand_slider
    ADD CONSTRAINT product_pages_blocks_brand_slider_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_card product_pages_blocks_card_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_card
    ADD CONSTRAINT product_pages_blocks_card_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_card_showcase_card product_pages_blocks_card_showcase_card_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_card_showcase_card
    ADD CONSTRAINT product_pages_blocks_card_showcase_card_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_card_showcase(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_card_showcase product_pages_blocks_card_showcase_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_card_showcase
    ADD CONSTRAINT product_pages_blocks_card_showcase_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_categories_block product_pages_blocks_categories_block_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_categories_block
    ADD CONSTRAINT product_pages_blocks_categories_block_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_category_showcase product_pages_blocks_category_showcase_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_category_showcase
    ADD CONSTRAINT product_pages_blocks_category_showcase_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_daily_deal product_pages_blocks_daily_deal_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_daily_deal
    ADD CONSTRAINT product_pages_blocks_daily_deal_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_daily_deal_product product_pages_blocks_daily_deal_product_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_daily_deal_product
    ADD CONSTRAINT product_pages_blocks_daily_deal_product_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_daily_deal(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_featured_products product_pages_blocks_featured_products_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_featured_products
    ADD CONSTRAINT product_pages_blocks_featured_products_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_featured_products_prod_id product_pages_blocks_featured_products_prod_id_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_featured_products_prod_id
    ADD CONSTRAINT product_pages_blocks_featured_products_prod_id_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_featured_products(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_hero_carousel_heroslider product_pages_blocks_hero_carousel_heroslider_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hero_carousel_heroslider
    ADD CONSTRAINT product_pages_blocks_hero_carousel_heroslider_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_hero_carousel(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_hero_carousel product_pages_blocks_hero_carousel_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hero_carousel
    ADD CONSTRAINT product_pages_blocks_hero_carousel_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_hero_grid_bottom_cards product_pages_blocks_hero_grid_bottom_cards_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hero_grid_bottom_cards
    ADD CONSTRAINT product_pages_blocks_hero_grid_bottom_cards_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_hero_grid(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_hero_grid product_pages_blocks_hero_grid_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hero_grid
    ADD CONSTRAINT product_pages_blocks_hero_grid_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_hero_grid_side_cards product_pages_blocks_hero_grid_side_cards_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hero_grid_side_cards
    ADD CONSTRAINT product_pages_blocks_hero_grid_side_cards_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_hero_grid(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_hot_deals_deals product_pages_blocks_hot_deals_deals_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hot_deals_deals
    ADD CONSTRAINT product_pages_blocks_hot_deals_deals_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_hot_deals(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_hot_deals_deals_product product_pages_blocks_hot_deals_deals_product_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hot_deals_deals_product
    ADD CONSTRAINT product_pages_blocks_hot_deals_deals_product_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_hot_deals_deals(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_hot_deals product_pages_blocks_hot_deals_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_hot_deals
    ADD CONSTRAINT product_pages_blocks_hot_deals_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_icon_grid_icon_item product_pages_blocks_icon_grid_icon_item_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_icon_grid_icon_item
    ADD CONSTRAINT product_pages_blocks_icon_grid_icon_item_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_icon_grid(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_icon_grid product_pages_blocks_icon_grid_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_icon_grid
    ADD CONSTRAINT product_pages_blocks_icon_grid_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_image_features_items product_pages_blocks_image_features_items_icon_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_image_features_items
    ADD CONSTRAINT product_pages_blocks_image_features_items_icon_id_media_id_fk FOREIGN KEY (icon_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: product_pages_blocks_image_features_items product_pages_blocks_image_features_items_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_image_features_items
    ADD CONSTRAINT product_pages_blocks_image_features_items_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_image_features(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_image_features product_pages_blocks_image_features_main_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_image_features
    ADD CONSTRAINT product_pages_blocks_image_features_main_image_id_media_id_fk FOREIGN KEY (main_image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: product_pages_blocks_image_features product_pages_blocks_image_features_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_image_features
    ADD CONSTRAINT product_pages_blocks_image_features_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_marquee product_pages_blocks_marquee_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_marquee
    ADD CONSTRAINT product_pages_blocks_marquee_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_marquee_tags product_pages_blocks_marquee_tags_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_marquee_tags
    ADD CONSTRAINT product_pages_blocks_marquee_tags_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_marquee(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_new_products product_pages_blocks_new_products_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_new_products
    ADD CONSTRAINT product_pages_blocks_new_products_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_new_products_products product_pages_blocks_new_products_products_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_new_products_products
    ADD CONSTRAINT product_pages_blocks_new_products_products_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages_blocks_new_products(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_promotional_banner product_pages_blocks_promotional_banner_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_promotional_banner
    ADD CONSTRAINT product_pages_blocks_promotional_banner_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_blocks_searchbar product_pages_blocks_searchbar_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_blocks_searchbar
    ADD CONSTRAINT product_pages_blocks_searchbar_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages_rels product_pages_rels_media_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_rels
    ADD CONSTRAINT product_pages_rels_media_fk FOREIGN KEY (media_id) REFERENCES public.media(id) ON DELETE CASCADE;


--
-- Name: product_pages_rels product_pages_rels_parent_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages_rels
    ADD CONSTRAINT product_pages_rels_parent_fk FOREIGN KEY (parent_id) REFERENCES public.product_pages(id) ON DELETE CASCADE;


--
-- Name: product_pages product_pages_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_pages
    ADD CONSTRAINT product_pages_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: products_features products_features_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products_features
    ADD CONSTRAINT products_features_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.products(id) ON DELETE CASCADE;


--
-- Name: products_gallery products_gallery_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products_gallery
    ADD CONSTRAINT products_gallery_image_id_media_id_fk FOREIGN KEY (image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: products_gallery products_gallery_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products_gallery
    ADD CONSTRAINT products_gallery_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.products(id) ON DELETE CASCADE;


--
-- Name: products products_seo_og_image_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_seo_og_image_id_media_id_fk FOREIGN KEY (seo_og_image_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: products products_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- Name: tenants tenants_branding_favicon_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tenants
    ADD CONSTRAINT tenants_branding_favicon_id_media_id_fk FOREIGN KEY (branding_favicon_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: tenants tenants_branding_logo_id_media_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tenants
    ADD CONSTRAINT tenants_branding_logo_id_media_id_fk FOREIGN KEY (branding_logo_id) REFERENCES public.media(id) ON DELETE SET NULL;


--
-- Name: users_sessions users_sessions_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users_sessions
    ADD CONSTRAINT users_sessions_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: users_tenants users_tenants_parent_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users_tenants
    ADD CONSTRAINT users_tenants_parent_id_fk FOREIGN KEY (_parent_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: users_tenants users_tenants_tenant_id_tenants_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users_tenants
    ADD CONSTRAINT users_tenants_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--

\unrestrict 0GOW12xmbn8GYmV6BpQKn9Wdchoo9DpmUl2iiF8OLuZc1kRFHno1vsUHv5wSUYM

