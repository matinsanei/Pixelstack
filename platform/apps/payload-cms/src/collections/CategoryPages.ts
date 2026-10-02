import type { CollectionConfig } from 'payload'
import { componentGroup } from '../blocks/shared'
import { l } from '../i18n/labels'
import { pageLivePreview } from '../preview/livePreview'

// ─── Mirrors Strapi `api::category-page.category-page` ───────────────────────
export const CategoryPages: CollectionConfig = {
    slug: 'category-pages',
    admin: {
        useAsTitle: 'hero_title',
        defaultColumns: ['category', 'hero_title', 'updatedAt'],
        livePreview: pageLivePreview('category-pages'),
    },
    labels: {
        singular: l('Category Page', 'صفحه دسته‌بندی'),
        plural: l('Category Pages', 'صفحات دسته‌بندی'),
    },
    versions: {
        drafts: {
            autosave: true,
        },
    },
    fields: [
        {
            name: 'category',
            type: 'relationship',
            label: 'Category',
            relationTo: 'categories',
            hasMany: false,
            admin: {
                description: 'Owning side of the Category <-> CategoryPage one-to-one pair',
            },
        },
        {
            name: 'hero_title',
            type: 'text',
            label: 'Hero Title',
        },
        {
            name: 'hero_subtitle',
            type: 'text',
            label: 'Hero Subtitle',
        },
        {
            name: 'hero_image',
            type: 'upload',
            label: 'Hero Image',
            relationTo: 'media',
        },
        // Mirrors Strapi single (non-repeatable) `blocks.featured-products` component
        componentGroup('featured_products', 'Featured Products', [
            { name: 'title', type: 'text', label: 'Title' },
            { name: 'subtitle', type: 'text', label: 'Subtitle' },
            {
                name: 'prod_id',
                type: 'array',
                label: 'Products',
                // Short table-name segment: full path exceeds Postgres 63-char limit
                dbName: 'fp_prods',
                fields: [
                    {
                        name: 'saleor_id',
                        type: 'text',
                        label: 'Saleor Product ID',
                    },
                ],
            },
        ]),
    ],
}
