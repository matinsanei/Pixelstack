import React, { FC } from "react";

import HeroSection from "@/modules/cms/blocks/HeroSection";
import FeaturedProducts from "@/modules/cms/blocks/FeaturedProducts";
import CategoryGrid from "@/modules/cms/blocks/CategoryGrid";
import Marquee from "@/modules/cms/blocks/Marquee";
import HeroGrid from "@/modules/cms/blocks/HeroGrid";
import PromotionalBanner from "@/modules/cms/blocks/PromotionalBanner";
import BrandSlider from "@/modules/cms/blocks/BrandSlider";
import HotDeals from "@/modules/cms/blocks/HotDeals";
import DailyDeals from "@/modules/cms/blocks/DailyDeals";
import NewProducts from "@/modules/cms/blocks/NewProducts";
import CardShowcase from "@/modules/cms/blocks/CardShowcase";
import BlogSection from "@/modules/cms/blocks/BlogSection";
import CategoryShowcase from "@/modules/cms/blocks/CategoryShowcase";
import ImageFeaturesSection from "@/modules/cms/blocks/ImageFeaturesSection";
import SearchHeroBlock from "@/modules/cms/blocks/SearchHeroBlock";
import ArtemisComponentHost from "@/modules/artemis/components/ArtemisComponentHost";

interface FallbackComponentProps {
  componentName: string;
}

export const FallbackComponent: FC<FallbackComponentProps> = ({ componentName }) => (
  <div className="text-center py-10 bg-red-100 text-red-700">
    Component "{componentName}" was not found or has not been implemented yet.
  </div>
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const COMPONENT_MAP: Record<string, React.ComponentType<any>> = {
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
  "blocks.artemis-block": ArtemisComponentHost,
};
