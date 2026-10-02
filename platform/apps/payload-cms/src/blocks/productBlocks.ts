import type { Block } from 'payload'
import { l } from '../i18n/labels'
import { productReferenceArray } from './shared'

// ─── Mirrors Strapi `blocks.featured-products` ───────────────────────────────
export const FeaturedProducts: Block = {
    slug: 'featuredProducts',
    labels: {
        singular: l('Featured Products', 'محصولات ویژه'),
        plural: l('Featured Products', 'محصولات ویژه'),
    },
    fields: [
        { name: 'title', type: 'text', label: 'Title' },
        { name: 'subtitle', type: 'text', label: 'Subtitle' },
        productReferenceArray('prod_id', 'Products'),
    ],
}

// ─── Mirrors Strapi `blocks.new-products` ─────────────────────────────────────
export const NewProducts: Block = {
    slug: 'newProducts',
    labels: {
        singular: l('New Products', 'محصولات جدید'),
        plural: l('New Products', 'محصولات جدید'),
    },
    fields: [
        { name: 'title', type: 'text', label: 'Title' },
        productReferenceArray('products', 'Products'),
    ],
}
