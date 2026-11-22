import HeroSlider from './blocks/HeroSlider.astro';
import CategoriesGrid from './blocks/CategoriesGrid.astro';
import FeaturedProducts from './blocks/FeaturedProducts.astro';
import DailyDeals from './blocks/DailyDeals.astro';
import PromoBanner from './blocks/PromoBanner.astro';
import BrandsSlider from './blocks/BrandsSlider.astro';

export const COMPONENT_MAP: Record<string, any> = {
  'blocks.hero-slider': HeroSlider,
  'blocks.categories-grid': CategoriesGrid,
  'blocks.featured-products': FeaturedProducts,
  'blocks.daily-deals': DailyDeals,
  'blocks.promo-banner': PromoBanner,
  'blocks.brands-slider': BrandsSlider,
};
