/**
 * ComponentMap — Lazy Registry
 *
 * WHY: All CMS blocks were statically imported, which caused Webpack to bundle
 * every block (HeroSection, FeaturedProducts, HotDeals, etc.) into a single
 * 984 KB chunk. This created a 4,987 ms Long Task that blocked the Main Thread.
 *
 * FIX: Each block is now a dynamic() import with ssr:true on above-fold blocks
 * and ssr:false on below-fold blocks. Next.js will code-split them into separate
 * on-demand chunks, dramatically reducing the initial parse/eval cost.
 *
 * NOTE: HeroSection is kept ssr:true + no loading placeholder so that the
 * server-rendered hero HTML is visible immediately (no CLS, no "flash").
 * All other blocks use ssr:true with a lightweight skeleton loader so the
 * page doesn't shift when they hydrate.
 */

import React, { FC } from 'react';
import dynamic from 'next/dynamic';

// ---------------------------------------------------------------------------
// Lightweight skeleton used while below-fold blocks load
// ---------------------------------------------------------------------------
const BlockSkeleton = () => (
  <div className="w-full py-8 px-4 animate-pulse">
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-40 bg-gray-100 dark:bg-gray-800 rounded-xl" />
        ))}
      </div>
    </div>
  </div>
);

// ---------------------------------------------------------------------------
// Fallback component — shown when a block type is not registered
// ---------------------------------------------------------------------------
interface FallbackComponentProps {
  componentName: string;
}

export const FallbackComponent: FC<FallbackComponentProps> = ({
  componentName,
}) => (
  <div className="text-center py-10 bg-red-100 text-red-700">
    Component &quot;{componentName}&quot; was not found or has not been
    implemented yet.
  </div>
);

// ---------------------------------------------------------------------------
// Dynamic imports — each block gets its own chunk
// Above-fold blocks: ssr:true, no loading placeholder (avoid layout shift)
// Below-fold blocks: ssr:true with skeleton (progressive enhancement)
// ---------------------------------------------------------------------------

// 1. Hero – critical, above the fold, SSR required for LCP
const HeroSection = dynamic(
  () => import('@/modules/cms/blocks/HeroSection'),
  { ssr: true }
);

// 2. Marquee – often right after hero, keep SSR
const Marquee = dynamic(
  () => import('@/modules/cms/blocks/Marquee'),
  { ssr: true }
);

// 3. Featured Products – typically second major section
const FeaturedProducts = dynamic(
  () => import('@/modules/cms/blocks/FeaturedProducts'),
  { ssr: true, loading: () => <BlockSkeleton /> }
);

// 4. Category Grid
const CategoryGrid = dynamic(
  () => import('@/modules/cms/blocks/CategoryGrid'),
  { ssr: true, loading: () => <BlockSkeleton /> }
);

// 5. Hero Grid (secondary hero)
const HeroGrid = dynamic(
  () => import('@/modules/cms/blocks/HeroGrid'),
  { ssr: true, loading: () => <BlockSkeleton /> }
);

// 6. Promotional Banner
const PromotionalBanner = dynamic(
  () => import('@/modules/cms/blocks/PromotionalBanner'),
  { ssr: true, loading: () => <BlockSkeleton /> }
);

// 7. Brand Slider — below fold, hydrate on client
const BrandSlider = dynamic(
  () => import('@/modules/cms/blocks/BrandSlider'),
  { ssr: false, loading: () => <BlockSkeleton /> }
);

// 8. Hot Deals — below fold
const HotDeals = dynamic(
  () => import('@/modules/cms/blocks/HotDeals'),
  { ssr: false, loading: () => <BlockSkeleton /> }
);

// 9. Daily Deals — below fold
const DailyDeals = dynamic(
  () => import('@/modules/cms/blocks/DailyDeals'),
  { ssr: false, loading: () => <BlockSkeleton /> }
);

// 10. New Products — below fold
const NewProducts = dynamic(
  () => import('@/modules/cms/blocks/NewProducts'),
  { ssr: false, loading: () => <BlockSkeleton /> }
);

// 11. Card Showcase — below fold
const CardShowcase = dynamic(
  () => import('@/modules/cms/blocks/CardShowcase'),
  { ssr: false, loading: () => <BlockSkeleton /> }
);

// 12. Blog Section — below fold
const BlogSection = dynamic(
  () => import('@/modules/cms/blocks/BlogSection'),
  { ssr: false, loading: () => <BlockSkeleton /> }
);

// 13. Category Showcase — below fold
const CategoryShowcase = dynamic(
  () => import('@/modules/cms/blocks/CategoryShowcase'),
  { ssr: false, loading: () => <BlockSkeleton /> }
);

// 14. Image Features — below fold
const ImageFeaturesSection = dynamic(
  () => import('@/modules/cms/blocks/ImageFeaturesSection'),
  { ssr: false, loading: () => <BlockSkeleton /> }
);

// 15. Search Hero Block — SSR needed for SEO
const SearchHeroBlock = dynamic(
  () => import('@/modules/cms/blocks/SearchHeroBlock'),
  { ssr: true }
);

// 16. Artemis Block — lazy loaded
const ArtemisComponentHost = dynamic(
  () => import('@/modules/artemis/components/ArtemisComponentHost'),
  { ssr: false, loading: () => <BlockSkeleton /> }
);

// ---------------------------------------------------------------------------
// Registry map — consumed by DynamicPageClient
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const COMPONENT_MAP: Record<string, React.ComponentType<any>> = {
  'blocks.hero-carousel': HeroSection,
  'blocks.featured-products': FeaturedProducts,
  'blocks.icon-grid': CategoryGrid,
  'blocks.marquee': Marquee,
  'blocks.hero-grid': HeroGrid,
  'blocks.promotional-banner': PromotionalBanner,
  'blocks.brand-slider': BrandSlider,
  'blocks.hot-deals': HotDeals,
  'blocks.daily-deal': DailyDeals,
  'blocks.new-products': NewProducts,
  'blocks.card-showcase': CardShowcase,
  'blocks.blog-section': BlogSection,
  'blocks.category-showcase': CategoryShowcase,
  'mock-blocks.image-features': ImageFeaturesSection,
  'product-listing.searchbar': SearchHeroBlock,
  'blocks.artemis-block': ArtemisComponentHost,
};
