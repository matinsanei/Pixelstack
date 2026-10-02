import type { Block } from 'payload'
import { BrandSlider, IconGrid, Marquee, Searchbar } from './discovery'
import { HeroCarousel, HeroGrid } from './hero'
import { DailyDeal, HotDeals, PromotionalBanner } from './promo'
import { FeaturedProducts, NewProducts } from './productBlocks'
import { Card, CardShowcase, CategoriesBlock, CategoryShowcase } from './cards'
import { ArtemisBlock, ImageFeatures } from './special'

// ─── Exact mirror of the Strapi `layout` dynamiczone allow-list ──────────────
// (api::page.page + api::product-page.product-page): 17 blocks.
export const LAYOUT_BLOCKS: Block[] = [
    PromotionalBanner,
    NewProducts,
    Marquee,
    IconGrid,
    HotDeals,
    HeroGrid,
    HeroCarousel,
    FeaturedProducts,
    DailyDeal,
    CategoryShowcase,
    CategoriesBlock,
    Card,
    CardShowcase,
    BrandSlider,
    ArtemisBlock,
    ImageFeatures,
    Searchbar,
]

export { BentoCategoryItem } from './cards'
