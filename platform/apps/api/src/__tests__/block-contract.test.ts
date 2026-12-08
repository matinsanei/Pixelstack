// Block registry contract: api mapper <-> web block manifest.
//
// The web manifest (platform/apps/web/src/modules/cms/registry/block-manifest.ts,
// BLOCK_SLUGS payloadSlug -> componentKey) is the single source of truth.
// This test mirrors its component keys below (separate repo, no cross-import)
// and asserts the api mapper stays a subset of it with matching slugs.
import { describe, it, expect } from "vitest";
import {
  BLOCK_TYPE_TO_COMPONENT,
  toStrapiBlock,
} from "../utils/payload-block-mapper.js";

// Mirror of web BLOCK_SLUGS values (keep in sync with block-manifest.ts).
const MANIFEST_COMPONENT_KEYS = [
  "blocks.hero-carousel",
  "blocks.hero-grid",
  "blocks.promotional-banner",
  "blocks.icon-grid",
  "blocks.marquee",
  "blocks.brand-slider",
  "blocks.featured-products",
  "blocks.new-products",
  "blocks.daily-deal",
  "blocks.hot-deals",
  "blocks.card-showcase",
  "blocks.card",
  "blocks.category-showcase",
  "blocks.categories",
  "blocks.artemis-block",
  "mock-blocks.image-features",
  "product-listing.searchbar",
];

// Mirror of web BLOCK_SLUGS keys (Payload block slugs).
const MANIFEST_PAYLOAD_SLUGS = [
  "heroCarousel",
  "heroGrid",
  "promotionalBanner",
  "iconGrid",
  "marquee",
  "brandSlider",
  "featuredProducts",
  "newProducts",
  "dailyDeal",
  "hotDeals",
  "cardShowcase",
  "card",
  "categoryShowcase",
  "categoriesBlock",
  "artemisBlock",
  "imageFeatures",
  "searchbar",
];

describe("block registry contract (api mapper vs web manifest)", () => {
  it("every mapper component key exists in the manifest", () => {
    for (const component of Object.values(BLOCK_TYPE_TO_COMPONENT)) {
      expect(MANIFEST_COMPONENT_KEYS).toContain(component);
    }
  });

  it("every mapper payload slug exists in the manifest", () => {
    for (const slug of Object.keys(BLOCK_TYPE_TO_COMPONENT)) {
      expect(MANIFEST_PAYLOAD_SLUGS).toContain(slug);
    }
  });

  it("mapper covers all manifest slugs (no missing block)", () => {
    for (const slug of MANIFEST_PAYLOAD_SLUGS) {
      expect(Object.keys(BLOCK_TYPE_TO_COMPONENT)).toContain(slug);
    }
  });

  it("drift fixes: card and categoriesBlock map to renderable keys", () => {
    expect(
      (BLOCK_TYPE_TO_COMPONENT as Record<string, string>).card,
    ).toBe("blocks.card");
    expect(
      (BLOCK_TYPE_TO_COMPONENT as Record<string, string>).categoriesBlock,
    ).toBe("blocks.categories");
  });

  it("toStrapiBlock emits __component for card / categoriesBlock", () => {
    expect(
      (toStrapiBlock({ blockType: "card", title: "T" }) as Record<string, unknown>)
        .__component,
    ).toBe("blocks.card");
    expect(
      (
        toStrapiBlock({ blockType: "categoriesBlock", title: "C" }) as Record<string, unknown>
      ).__component,
    ).toBe("blocks.categories");
  });

  it("unknown block types pass through without __component", () => {
    const out = toStrapiBlock({ blockType: "nope", title: "X" }) as Record<string, unknown>;
    expect(out.__component).toBeUndefined();
    expect(out.blockType).toBe("nope");
  });
});
