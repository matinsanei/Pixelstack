import React, { FC } from "react";

import HeroSection from "@/components/page-blocks/HeroSection";
import FeaturedProducts from "@/components/page-blocks/FeaturedProducts";
import CategoryGrid from "@/components/page-blocks/CategoryGrid";
import Marquee from "@/components/page-blocks/Marquee";
import HeroGrid from "@/components/page-blocks/HeroGrid";
import PromotionalBanner from "@/components/page-blocks/PromotionalBanner";
import BrandSlider from "@/components/page-blocks/BrandSlider";
import NewProducts from "@/components/page-blocks/NewProducts";
import HotDeals from "@/components/page-blocks/HotDeals";
import BlogSection from "@/components/page-blocks/BlogSection";
import CategoryShowcase from "@/components/page-blocks/CategoryShowcase";
import CardShowcase from "@/components/page-blocks/CardShowcase";
import ArtemisBlockRenderer from "@/components/page-blocks/ArtemisBlockRenderer";
import ImageFeaturesSection from "@/components/page-blocks/ImageFeaturesSection";
import DailyDeals from "@/components/page-blocks/DailyDeals"
/**
 * Fallback component rendered when a block type does not have
 * a registered renderer inside COMPONENT_MAP.
 */
interface FallbackComponentProps {
  componentName: string;
}

export const FallbackComponent: FC<FallbackComponentProps> = ({ componentName }) => (
  <div className="text-center py-10 bg-red-100 text-red-700">
    Component &quot;{componentName}&quot; was not found or has not been implemented yet.
  </div>
);

/**
 * Maps CMS block identifiers to their corresponding React components.
 * This registry allows dynamic rendering of page sections coming from CMS layouts.
 */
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
  "blocks.artemis-block": ArtemisBlockRenderer,
  "mock-blocks.image-features": ImageFeaturesSection,
};