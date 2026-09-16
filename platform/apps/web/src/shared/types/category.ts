// src/shared/types/category.ts
//
// Types for the real Strapi category world (NOT bento).
// Shapes mirror platform/apps/api/src/services/category-tree.service.js.

export interface TreeMedia {
  url: string;
  alternativeText?: string | null;
  /** Strapi responsive formats (thumbnail/small/medium/large), when populated. */
  formats?: Record<string, { url: string; width?: number | null }>;
}

export interface SaleorRef {
  id: number;
  globalId: string;
  name: string;
  slug: string;
}

interface TreeNodeBase {
  id: number | string;
  title: string;
  slug: string;
  /** Explicit editor-set destination (absolute URL or site path). Null → derived. */
  link: string | null;
  saleor: SaleorRef | null;
  /** Products in this node's Saleor subtree (0 when unmatched/unavailable). */
  productCount: number;
}

/** L2 — leaf chip, no children. */
export interface CategoryL2 extends TreeNodeBase {}

/** L1 — island card: icon + L2 chips. */
export interface CategoryL1 extends TreeNodeBase {
  icon: TreeMedia | null;
  children: CategoryL2[];
}

/** L0 — rail entry: icon + L1 islands + product preview strip. */
export interface CategoryL0 extends TreeNodeBase {
  icon: TreeMedia | null;
  children: CategoryL1[];
  /** First products of the L0 subtree (backend-computed, cached). */
  preview: NodeProduct[];
}

export interface CategoryTreeResponse {
  data: CategoryL0[];
  /** Global /categories hero (Single Type). Null → translated fallback copy. */
  overview: {
    heroTitle: string;
    heroSubtitle: string;
    heroImage: TreeMedia | null;
  } | null;
}

export interface CategoryFeaturedProduct {
  id: string;
  name: string;
  slug: string;
  seoTitle?: string | null;
  thumbnail?: { url: string; alt?: string | null } | null;
  pricing?: {
    priceRange?: {
      start?: { gross?: { amount: number; currency: string } | null } | null;
    } | null;
  } | null;
}

export interface CategoryPageData {
  heroTitle: string;
  heroSubtitle: string;
  heroImage: TreeMedia | null;
  featuredTitle: string;
  featuredSubtitle: string;
  featuredIds: string[];
  featured: CategoryFeaturedProduct[];
}

export interface CategoryCrumb {
  id: number | string;
  title: string;
  slug: string;
}

/** Minimal enriched product for focus grids (backend-shaped, cached). */
export interface NodeProduct {
  id: number | string;
  globalId?: string | null;
  name: string;
  slug: string;
  price: number;
  originalPrice?: number | null;
  currency?: string | null;
  image?: string | null;
}

/** Full hub node: GET /api/category-tree/:slug */
export interface CategoryNodeDetail extends TreeNodeBase {
  icon: TreeMedia | null;
  breadcrumb: CategoryCrumb[];
  page: CategoryPageData | null;
  /** First products of the node's Saleor subtree (backend-enriched). */
  products: NodeProduct[];
  totalProducts: number;
  children: CategoryL1[];
}
