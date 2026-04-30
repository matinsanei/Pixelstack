// File: src/modules/cms/registry/ComponentMap.ts

import React, { FC } from "react";

// ------------------------------------------------------------
// Import all CMS block components
// ------------------------------------------------------------
import HeroSection from "@/modules/cms/blocks/HeroSection";
import FeaturedProducts from "@/modules/cms/blocks/FeaturedProducts";
import CategoryGrid from "@/modules/cms/blocks/CategoryGrid";
import Marquee from "@/modules/cms/blocks/Marquee";
import HeroGrid from "@/modules/cms/blocks/HeroGrid";
import PromotionalBanner from "@/modules/cms/blocks/PromotionalBanner";
import BrandSlider from "@/modules/cms/blocks/BrandSlider";
import NewProducts from "@/modules/cms/blocks/NewProducts";
import HotDeals from "@/modules/cms/blocks/HotDeals";
import BlogSection from "@/modules/cms/blocks/BlogSection";
import CategoryShowcase from "@/modules/cms/blocks/CategoryShowcase";
import CardShowcase from "@/modules/cms/blocks/CardShowcase";
import ImageFeaturesSection from "@/modules/cms/blocks/ImageFeaturesSection";
import DailyDeals from "@/modules/cms/blocks/DailyDeals";
import SearchHeroBlock from "../blocks/SearchHeroBlock";

// ------------------------------------------------------------
// ✔️ NEW: The new universal host for Artemis components
// ------------------------------------------------------------
import ArtemisComponentHost from "@/modules/artemis/components/ArtemisComponentHost";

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
// CMS Component Registry
// ------------------------------------------------------------
// This registry maps block type identifiers to React components.
// The CMS layout system reads a JSON layout from backend, and for
// each block, it uses this map to determine which React component
// must be rendered.
//
// IMPORTANT:
//  - blocks.artemis-block MUST point to ArtemisComponentHost
//  - All other CMS components stay unchanged
// ------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const COMPONENT_MAP: Record<string, FC<any>> = {
  "blocks.hero-carousel": HeroSection,
  "blocks.featured-products": FeaturedProducts,
  "blocks.icon-grid": CategoryGrid,
  "blocks.marquee": Marquee,
  "blocks.hero-grid": HeroGrid,
  "blocks.promotional-banner": PromotionalBanner,
  "blocks.brand-slider": BrandSlider,
  "blocks.hot-deals": HotDeals,
  "blocks.daily-deal": DailyDeals,
  "blocks.new-products": NewProducts,
  "blocks.card-showcase": CardShowcase,
  "blocks.blog-section": BlogSection,
  "blocks.category-showcase": CategoryShowcase,
  "mock-blocks.image-features": ImageFeaturesSection,
  "product-listing.searchbar": SearchHeroBlock,

  // ------------------------------------------------------------
  // ✔️ IMPORTANT:  // The Artemis runtime component renderer
  // ------------------------------------------------------------
  "blocks.artemis-block": ArtemisComponentHost,
};
