import type { CollectionConfig } from 'payload'
import { l } from '../i18n/labels'

// ─── Mirrors Strapi `api::category-overview.category-overview` (single type) ─
// Registered as an `isGlobal` tenant collection: one document per tenant,
// rendered without a list view (behaves like a global).
export const CategoryOverview: CollectionConfig = {
    slug: 'category-overview',
    admin: {
        useAsTitle: 'hero_title',
        group: l('Site', 'سایت'),
    },
    labels: {
        singular: l('Category Overview', 'نمای کلی دسته‌بندی‌ها'),
        plural: l('Category Overview', 'نمای کلی دسته‌بندی‌ها'),
    },
    versions: {
        drafts: {
            autosave: true,
        },
    },
    fields: [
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
    ],
}
