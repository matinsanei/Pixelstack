import type { CollectionConfig } from 'payload'
import { LAYOUT_BLOCKS } from '../blocks/index'
import { l } from '../i18n/labels'
import { pageLivePreview } from '../preview/livePreview'

// ─── Mirrors Strapi `api::product-page.product-page` ─────────────────────────
export const ProductPages: CollectionConfig = {
    slug: 'product-pages',
    admin: {
        useAsTitle: 'title',
        defaultColumns: ['title', 'slug', 'updatedAt'],
        livePreview: pageLivePreview('product-pages'),
    },
    labels: {
        singular: l('Product Page', 'صفحه محصول'),
        plural: l('Product Pages', 'صفحات محصول'),
    },
    versions: {
        drafts: {
            autosave: true,
        },
    },
    fields: [
        {
            name: 'title',
            type: 'text',
            label: 'Title',
            required: false,
        },
        {
            name: 'slug',
            type: 'text',
            label: 'Slug',
            unique: true,
            admin: {
                description: 'URL slug auto-derived from title (mirrors Strapi uid)',
            },
        },
        {
            name: 'layout',
            type: 'blocks',
            label: 'Layout Builder',
            labels: {
                singular: l('Block', 'بلوک'),
                plural: l('Blocks', 'بلوک‌ها'),
            },
            admin: {
                description: 'Page layout composed of content blocks (mirrors Strapi dynamiczone)',
            },
            blocks: LAYOUT_BLOCKS,
        },
    ],
}
