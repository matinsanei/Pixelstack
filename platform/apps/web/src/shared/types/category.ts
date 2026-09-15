// src/shared/types/category.ts
//
// Types for the real Strapi category world (NOT bento).
// Shapes mirror platform/apps/api/src/services/category-tree.service.js.

export interface TreeMedia {
  url: string;
  alternativeText?: string | null;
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
  saleor: SaleorRef | null;
}

/** L2 — leaf chip, no children. */
export interface CategoryL2 extends TreeNodeBase {}

/** L1 — island card: icon + L2 chips. */
export interface CategoryL1 extends TreeNodeBase {
  icon: TreeMedia | null;
  children: CategoryL2[];
}

/** L0 — rail entry: icon + L1 islands. */
export interface CategoryL0 extends TreeNodeBase {
  icon: TreeMedia | null;
  children: CategoryL1[];
}

export interface CategoryTreeResponse {
  data: CategoryL0[];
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

/** Full hub node: GET /api/category-tree/:slug */
export interface CategoryNodeDetail extends TreeNodeBase {
  icon: TreeMedia | null;
  breadcrumb: CategoryCrumb[];
  page: CategoryPageData | null;
  children: CategoryL1[];
}
