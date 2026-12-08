// Single source of truth: Payload block slug -> storefront component key.
//
// The custom-api mapper (platform/apps/api/src/utils/payload-block-mapper.js,
// BLOCK_TYPE_TO_COMPONENT) MUST emit exactly the component keys listed here.
// ComponentMap.tsx builds from this manifest; api-side contract is enforced
// by src/__tests__/block-contract.test.ts in the api repo (mirrored values).
//
// Additive rule: only append entries. Never rename an existing key.

export const BLOCK_SLUGS: Record<string, string> = {
  heroCarousel: 'blocks.hero-carousel',
  heroGrid: 'blocks.hero-grid',
  promotionalBanner: 'blocks.promotional-banner',
  iconGrid: 'blocks.icon-grid',
  marquee: 'blocks.marquee',
  brandSlider: 'blocks.brand-slider',
  featuredProducts: 'blocks.featured-products',
  newProducts: 'blocks.new-products',
  dailyDeal: 'blocks.daily-deal',
  hotDeals: 'blocks.hot-deals',
  cardShowcase: 'blocks.card-showcase',
  card: 'blocks.card',
  categoryShowcase: 'blocks.category-showcase',
  categoriesBlock: 'blocks.categories',
  artemisBlock: 'blocks.artemis-block',
  imageFeatures: 'mock-blocks.image-features',
  searchbar: 'product-listing.searchbar',
};

// Component keys the storefront can render (manifest values).
export const COMPONENT_KEYS: string[] = Object.values(BLOCK_SLUGS);
