// Maps Payload CMS blocks (payload-cms) to the Strapi block shape consumed by
// the web storefront (COMPONENT_MAP keys + flat media + __component).
// Field names are identical on both sides by design (see payload-cms/src/blocks);
// this module only renames the block discriminator and normalizes uploads.
//
// Contract: every value here MUST equal one of COMPONENT_KEYS in
// platform/apps/web/src/modules/cms/registry/block-manifest.ts
// (the single source of truth). Enforced by src/__tests__/block-contract.test.ts.

export const BLOCK_TYPE_TO_COMPONENT = {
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

const S3_PUBLIC_FALLBACK = process.env.PAYLOAD_S3_PUBLIC_URL || '';

const isUploadDoc = (v) =>
    v !== null &&
    typeof v === 'object' &&
    !Array.isArray(v) &&
    typeof v.filename === 'string' &&
    typeof v.mimeType === 'string';

const toFlatMedia = (doc) => {
    const url =
        doc.url ||
        (S3_PUBLIC_FALLBACK && doc.filename ? `${S3_PUBLIC_FALLBACK}/${doc.filename}` : null);
    return {
        id: doc.id ?? null,
        url,
        alternativeText: doc.alt || '',
        mime: doc.mimeType || null,
        width: doc.width ?? null,
        height: doc.height ?? null,
        filename: doc.filename || null,
    };
};

// Deep-walks a block payload, converting Payload upload docs to flat
// web-compatible media objects. Scalars, product references and unknown
// structures pass through untouched.
export function normalizePayloadMedia(value) {
    if (Array.isArray(value)) {
        return value.map(normalizePayloadMedia);
    }
    if (isUploadDoc(value)) {
        return toFlatMedia(value);
    }
    if (value !== null && typeof value === 'object') {
        const out = {};
        for (const [k, v] of Object.entries(value)) {
            out[k] = normalizePayloadMedia(v);
        }
        return out;
    }
    return value;
}

export function toStrapiBlock(payloadBlock) {
    if (!payloadBlock || typeof payloadBlock !== 'object') return payloadBlock;
    const { blockType, blockName, ...fields } = payloadBlock;
    const __component = BLOCK_TYPE_TO_COMPONENT[blockType];
    if (!__component) {
        // Unknown block — pass through with original discriminator so the
        // storefront can ignore it instead of crashing enrichment.
        return { ...normalizePayloadMedia(fields), blockType };
    }
    return { ...normalizePayloadMedia(fields), __component };
}

export function toStrapiLayout(payloadLayout) {
    if (!Array.isArray(payloadLayout)) return [];
    return payloadLayout.map(toStrapiBlock);
}
