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
import PromoCard from "@/modules/cms/blocks/PromoCard";
import MacroStitchSpotlight from "@/modules/cms/blocks/MacroStitchSpotlight";
import ArtemisComponentHost from "@/modules/artemis/components/ArtemisComponentHost";
import { BLOCK_SLUGS } from "@/modules/cms/registry/block-manifest";

interface FallbackComponentProps {
  componentName: string;
}

export const FallbackComponent: FC<FallbackComponentProps> = ({ componentName }) => (
  <div className="text-center py-10 bg-red-100 text-red-700">
    Component "{componentName}" was not found or has not been implemented yet.
  </div>
);

// Adapter: a standalone `blocks.card` layout block carries flat Card fields
// (title/link/buttonText/backgroundColor/image) while PromoCard expects a
// nested `card` prop. Blocks that already nest `card` pass through untouched.
const CardBlockAdapter: FC<Record<string, unknown>> = (props) => {
  const nested = (props as { card?: unknown }).card;
  if (nested && typeof nested === "object") {
    return <PromoCard card={nested as React.ComponentProps<typeof PromoCard>["card"]} />;
  }
  const flat = (props ?? {}) as {
    title?: string;
    subtitle?: string;
    link?: string;
    buttonText?: string;
    backgroundColor?: string;
    image?: React.ComponentProps<typeof PromoCard>["card"]["image"];
  };
  const card = {
    title: flat.title ?? "",
    subtitle: flat.subtitle,
    link: flat.link,
    tag: flat.buttonText,
    image: flat.image,
  };
  const style = flat.backgroundColor ? { backgroundColor: flat.backgroundColor } : undefined;
  return (
    <div style={style}>
      <PromoCard card={card} />
    </div>
  );
};

// Adapter: `blocks.categories` may arrive as a flat single-category block
// (title/link/image) or with a `categories` array. CategoryGrid renders the
// list form, so flat blocks are wrapped into a one-item list.
const CategoriesBlockAdapter: FC<Record<string, unknown>> = (props) => {
  const p = (props ?? {}) as {
    title?: string;
    subtitle?: string;
    categories?: Array<{ title?: string; link?: string; image?: unknown }>;
    IconItem?: Array<{ id?: string | number; label?: string; link?: string; icon?: unknown }>;
    link?: string;
    image?: unknown;
    layout?: "carousel" | "grid";
    viewAllLink?: string;
  };
  const fromArray = Array.isArray(p.categories)
    ? p.categories.map((c, i) => ({
        id: i,
        label: c.title ?? "",
        link: c.link,
        icon: c.image as never,
      }))
    : null;
  const items =
    fromArray && fromArray.length
      ? fromArray
      : p.title || p.image
        ? [{ id: "single", label: p.title ?? "", link: p.link, icon: p.image as never }]
        : [];
  return (
    <CategoryGrid
      title={p.title ?? ""}
      subtitle={p.subtitle}
      categories={items as never}
      IconItem={p.IconItem as never}
      layout={p.layout}
      viewAllLink={p.viewAllLink}
    />
  );
};

// Renderer per component key. Keys MUST stay in sync with block-manifest.ts
// (and the api BLOCK_TYPE_TO_COMPONENT values). Static imports only.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const RENDERERS: Record<string, React.ComponentType<any>> = {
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
  "blocks.card": CardBlockAdapter,
  "blocks.category-showcase": CategoryShowcase,
  "blocks.categories": CategoriesBlockAdapter,
  "mock-blocks.image-features": ImageFeaturesSection,
  "product-listing.searchbar": SearchHeroBlock,
  "blocks.artemis-block": ArtemisComponentHost,
};

// Legacy renderer with no Payload slug: no layout path emits
// `blocks.blog-section` (no payload block maps to it, verified against
// payload-cms LAYOUT_BLOCKS + api BLOCK_TYPE_TO_COMPONENT), but stored or
// seeded layouts may still reference it, so the key is kept so those pages
// render instead of falling back to an error.
const LEGACY_RENDERERS: Record<string, React.ComponentType<any>> = {
  "blocks.blog-section": BlogSection,
  "blocks.macro-stitch-spotlight": MacroStitchSpotlight,
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const COMPONENT_MAP: Record<string, React.ComponentType<any>> = Object.fromEntries(
  Object.values(BLOCK_SLUGS).map((key) => [key, RENDERERS[key] ?? FallbackComponent]),
);
Object.assign(COMPONENT_MAP, LEGACY_RENDERERS);
