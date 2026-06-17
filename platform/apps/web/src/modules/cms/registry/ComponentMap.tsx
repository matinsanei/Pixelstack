import React, { FC } from "react";
import dynamic from "next/dynamic";
import Loader from "@/modules/cms/blocks/Loader";

// ------------------------------------------------------------
// Fallback component for unknown block types
// ------------------------------------------------------------
interface FallbackComponentProps {
  componentName: string;
}

export const FallbackComponent: FC<FallbackComponentProps> = ({ componentName }) => (
  <div className="text-center py-10 bg-red-100 text-red-700">
    Component "{componentName}" was not found or has not been implemented yet.
  </div>
);

// ------------------------------------------------------------
// CMS Component Registry — all blocks are code-split via dynamic()
// Each block is only downloaded when it actually appears on a page.
// ------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const COMPONENT_MAP: Record<string, React.ComponentType<any>> = {
  "blocks.hero-carousel": dynamic(() => import("@/modules/cms/blocks/HeroSection"), {
    loading: () => (
      <div className="w-full aspect-[16/9] md:aspect-[21/9] lg:aspect-[3/1] xl:aspect-[3.5/1] 2xl:aspect-[4/1] bg-gray-100 animate-pulse" />
    ),
  }),

  "blocks.featured-products": dynamic(() => import("@/modules/cms/blocks/FeaturedProducts"), {
    loading: () => <Loader />,
  }),

  "blocks.icon-grid": dynamic(() => import("@/modules/cms/blocks/CategoryGrid"), {
    loading: () => <Loader />,
  }),

  "blocks.marquee": dynamic(() => import("@/modules/cms/blocks/Marquee"), {
    loading: () => <div className="w-full h-14 bg-gray-50 animate-pulse" />,
  }),

  "blocks.hero-grid": dynamic(() => import("@/modules/cms/blocks/HeroGrid"), {
    loading: () => <Loader />,
  }),

  "blocks.promotional-banner": dynamic(() => import("@/modules/cms/blocks/PromotionalBanner"), {
    loading: () => <div className="w-full h-32 bg-gray-100 animate-pulse rounded-2xl mx-4" />,
  }),

  "blocks.brand-slider": dynamic(() => import("@/modules/cms/blocks/BrandSlider"), {
    loading: () => <div className="w-full h-24 bg-gray-50 animate-pulse rounded-3xl" />,
  }),

  "blocks.hot-deals": dynamic(() => import("@/modules/cms/blocks/HotDeals"), {
    loading: () => <Loader />,
  }),

  "blocks.daily-deal": dynamic(() => import("@/modules/cms/blocks/DailyDeals"), {
    loading: () => <Loader />,
  }),

  "blocks.new-products": dynamic(() => import("@/modules/cms/blocks/NewProducts"), {
    loading: () => <Loader />,
  }),

  "blocks.card-showcase": dynamic(() => import("@/modules/cms/blocks/CardShowcase"), {
    loading: () => <Loader />,
  }),

  "blocks.blog-section": dynamic(() => import("@/modules/cms/blocks/BlogSection"), {
    loading: () => <Loader />,
  }),

  "blocks.category-showcase": dynamic(() => import("@/modules/cms/blocks/CategoryShowcase"), {
    loading: () => <Loader />,
  }),

  "mock-blocks.image-features": dynamic(() => import("@/modules/cms/blocks/ImageFeaturesSection"), {
    loading: () => <Loader />,
  }),

  "product-listing.searchbar": dynamic(() => import("@/modules/cms/blocks/SearchHeroBlock"), {
    loading: () => <div className="w-full h-20 bg-gray-100 animate-pulse" />,
  }),

  "blocks.artemis-block": dynamic(() => import("@/modules/artemis/components/ArtemisComponentHost"), {
    loading: () => <Loader />,
  }),
};
