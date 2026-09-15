import type { Schema, Struct } from '@strapi/strapi';

export interface BentoCategoryItem extends Struct.ComponentSchema {
  collectionName: 'components_bento_category_items';
  info: {
    displayName: 'CategoryItem';
  };
  attributes: {
    icon: Schema.Attribute.String;
    image: Schema.Attribute.Media<'images' | 'files' | 'videos' | 'audios'> &
      Schema.Attribute.Required;
    link: Schema.Attribute.String;
    order: Schema.Attribute.Integer;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface BlocksArtemisBlock extends Struct.ComponentSchema {
  collectionName: 'components_blocks_artemis_blocks';
  info: {
    displayName: 'ArtemisBlock';
    icon: 'apps';
  };
  attributes: {
    componentId: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface BlocksBrandLogo extends Struct.ComponentSchema {
  collectionName: 'components_blocks_brand_logos';
  info: {
    displayName: 'BrandLogo';
  };
  attributes: {
    link: Schema.Attribute.String;
    logo: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios',
      true
    >;
    name: Schema.Attribute.String;
  };
}

export interface BlocksBrandSlider extends Struct.ComponentSchema {
  collectionName: 'components_blocks_brand_sliders';
  info: {
    displayName: 'BrandSlider';
  };
  attributes: {
    BrandLogo: Schema.Attribute.Component<'blocks.brand-logo', true>;
    title: Schema.Attribute.String;
  };
}

export interface BlocksCard extends Struct.ComponentSchema {
  collectionName: 'components_blocks_cards';
  info: {
    displayName: 'Card';
  };
  attributes: {
    backgroundColor: Schema.Attribute.String;
    buttonText: Schema.Attribute.String;
    image: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios',
      true
    >;
    link: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface BlocksCardShowcase extends Struct.ComponentSchema {
  collectionName: 'components_blocks_card_showcases';
  info: {
    displayName: 'CardShowcase';
  };
  attributes: {
    Card: Schema.Attribute.Component<'blocks.card', true>;
  };
}

export interface BlocksCategories extends Struct.ComponentSchema {
  collectionName: 'components_blocks_categories';
  info: {
    displayName: 'categories';
  };
  attributes: {
    image: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios',
      true
    >;
    link: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface BlocksCategoryShowcase extends Struct.ComponentSchema {
  collectionName: 'components_blocks_category_showcases';
  info: {
    displayName: 'CategoryShowcase';
  };
  attributes: {
    categories: Schema.Attribute.Component<'blocks.categories', true>;
  };
}

export interface BlocksDailyDeal extends Struct.ComponentSchema {
  collectionName: 'components_blocks_daily_deals';
  info: {
    displayName: 'DailyDeal';
  };
  attributes: {
    end_date: Schema.Attribute.String;
    product: Schema.Attribute.Component<'blocks.product-reference', true>;
    title: Schema.Attribute.String;
  };
}

export interface BlocksFeaturedProducts extends Struct.ComponentSchema {
  collectionName: 'components_blocks_featured_products';
  info: {
    displayName: 'FeaturedProducts';
  };
  attributes: {
    prod_id: Schema.Attribute.Component<'blocks.product-reference', true>;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface BlocksHeroCarousel extends Struct.ComponentSchema {
  collectionName: 'components_blocks_hero_carousels';
  info: {
    displayName: 'HeroCarousel';
  };
  attributes: {
    heroslider: Schema.Attribute.Component<'blocks.slide', true>;
  };
}

export interface BlocksHeroGrid extends Struct.ComponentSchema {
  collectionName: 'components_blocks_hero_grids';
  info: {
    displayName: 'HeroGrid';
  };
  attributes: {
    bottom_cards: Schema.Attribute.Component<'blocks.promo-card', true> &
      Schema.Attribute.SetMinMax<
        {
          max: 4;
          min: 4;
        },
        number
      >;
    main_button_link: Schema.Attribute.String;
    main_button_text: Schema.Attribute.String;
    main_description: Schema.Attribute.String;
    main_eyebrow: Schema.Attribute.String;
    main_image: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios',
      true
    > &
      Schema.Attribute.Required;
    main_subtitle: Schema.Attribute.String;
    main_title: Schema.Attribute.String;
    side_cards: Schema.Attribute.Component<'blocks.promo-card', true> &
      Schema.Attribute.SetMinMax<
        {
          max: 4;
          min: 4;
        },
        number
      >;
  };
}

export interface BlocksHotDealItem extends Struct.ComponentSchema {
  collectionName: 'components_blocks_hot_deal_items';
  info: {
    displayName: 'HotDealItem';
  };
  attributes: {
    deal_info: Schema.Attribute.String;
    product: Schema.Attribute.Component<'blocks.product-reference', true>;
    rank_text: Schema.Attribute.String;
  };
}

export interface BlocksHotDeals extends Struct.ComponentSchema {
  collectionName: 'components_blocks_hot_deals';
  info: {
    displayName: 'HotDeals';
  };
  attributes: {
    deals: Schema.Attribute.Component<'blocks.hot-deal-item', true>;
    icon: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios',
      true
    >;
    title: Schema.Attribute.String;
  };
}

export interface BlocksIconGrid extends Struct.ComponentSchema {
  collectionName: 'components_blocks_icon_grids';
  info: {
    displayName: 'IconGrid';
  };
  attributes: {
    IconItem: Schema.Attribute.Component<'blocks.icon-item', true>;
    title: Schema.Attribute.String;
  };
}

export interface BlocksIconItem extends Struct.ComponentSchema {
  collectionName: 'components_blocks_icon_items';
  info: {
    displayName: 'IconItem';
  };
  attributes: {
    icon: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios',
      true
    >;
    label: Schema.Attribute.String;
    link: Schema.Attribute.String;
  };
}

export interface BlocksMarquee extends Struct.ComponentSchema {
  collectionName: 'components_blocks_marquees';
  info: {
    displayName: 'Marquee';
  };
  attributes: {
    tags: Schema.Attribute.Component<'blocks.tag', true>;
  };
}

export interface BlocksNewProducts extends Struct.ComponentSchema {
  collectionName: 'components_blocks_new_products';
  info: {
    displayName: 'new-products';
  };
  attributes: {
    products: Schema.Attribute.Component<'blocks.product-reference', true>;
    title: Schema.Attribute.String;
  };
}

export interface BlocksProductReference extends Struct.ComponentSchema {
  collectionName: 'components_blocks_product_references';
  info: {
    displayName: 'ProductReference';
  };
  attributes: {
    saleor_id: Schema.Attribute.String;
  };
}

export interface BlocksPromoCard extends Struct.ComponentSchema {
  collectionName: 'components_blocks_promo_cards';
  info: {
    displayName: 'PromoCard';
  };
  attributes: {
    image: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios',
      true
    >;
    link: Schema.Attribute.String;
    subtitle: Schema.Attribute.String;
    tag: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface BlocksPromotionalBanner extends Struct.ComponentSchema {
  collectionName: 'components_blocks_promotional_banners';
  info: {
    displayName: 'PromotionalBanner';
  };
  attributes: {
    background_image: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios',
      true
    >;
    button_link: Schema.Attribute.String;
    button_text: Schema.Attribute.String;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface BlocksSlide extends Struct.ComponentSchema {
  collectionName: 'components_blocks_slide_s';
  info: {
    displayName: 'Slide ';
  };
  attributes: {
    image: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios',
      true
    >;
    link: Schema.Attribute.String;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface BlocksTag extends Struct.ComponentSchema {
  collectionName: 'components_blocks_tags';
  info: {
    displayName: 'Tag';
  };
  attributes: {
    link: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface MockBlocksFeatureItem extends Struct.ComponentSchema {
  collectionName: 'components_mock_blocks_feature_items';
  info: {
    displayName: 'Feature Item';
    icon: 'arrowDown';
  };
  attributes: {
    description: Schema.Attribute.String;
    icon: Schema.Attribute.Media<'images' | 'files' | 'videos' | 'audios'>;
    title: Schema.Attribute.String;
  };
}

export interface MockBlocksImageFeatures extends Struct.ComponentSchema {
  collectionName: 'components_mock_blocks_image_features';
  info: {
    displayName: 'Image Features';
    icon: 'filePdf';
  };
  attributes: {
    items: Schema.Attribute.Component<'mock-blocks.feature-item', true>;
    main_image: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios'
    >;
  };
}

export interface ProductListingSearchbar extends Struct.ComponentSchema {
  collectionName: 'components_product_listing_searchbars';
  info: {
    displayName: 'searchbar';
  };
  attributes: {
    backgroundClasses: Schema.Attribute.String;
    banner: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios',
      true
    >;
    initialQuery: Schema.Attribute.Text;
    showSubtitle: Schema.Attribute.Boolean;
    showTitle: Schema.Attribute.Boolean;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

declare module '@strapi/strapi' {
  export module Public {
    export interface ComponentSchemas {
      'bento.category-item': BentoCategoryItem;
      'blocks.artemis-block': BlocksArtemisBlock;
      'blocks.brand-logo': BlocksBrandLogo;
      'blocks.brand-slider': BlocksBrandSlider;
      'blocks.card': BlocksCard;
      'blocks.card-showcase': BlocksCardShowcase;
      'blocks.categories': BlocksCategories;
      'blocks.category-showcase': BlocksCategoryShowcase;
      'blocks.daily-deal': BlocksDailyDeal;
      'blocks.featured-products': BlocksFeaturedProducts;
      'blocks.hero-carousel': BlocksHeroCarousel;
      'blocks.hero-grid': BlocksHeroGrid;
      'blocks.hot-deal-item': BlocksHotDealItem;
      'blocks.hot-deals': BlocksHotDeals;
      'blocks.icon-grid': BlocksIconGrid;
      'blocks.icon-item': BlocksIconItem;
      'blocks.marquee': BlocksMarquee;
      'blocks.new-products': BlocksNewProducts;
      'blocks.product-reference': BlocksProductReference;
      'blocks.promo-card': BlocksPromoCard;
      'blocks.promotional-banner': BlocksPromotionalBanner;
      'blocks.slide': BlocksSlide;
      'blocks.tag': BlocksTag;
      'mock-blocks.feature-item': MockBlocksFeatureItem;
      'mock-blocks.image-features': MockBlocksImageFeatures;
      'product-listing.searchbar': ProductListingSearchbar;
    }
  }
}
