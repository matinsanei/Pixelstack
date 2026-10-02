import type { CollectionConfig } from 'payload'
import { l } from '../i18n/labels'

// ─── Mirrors Strapi `api::information-page.information-page` ─────────────────
// Strapi `content` is Blocks (structured richtext JSON) → stored raw as JSON.
export const InformationPages: CollectionConfig = {
    slug: 'information-pages',
    admin: {
        useAsTitle: 'title',
        defaultColumns: ['title', 'slug', 'updatedAt'],
    },
    labels: {
        singular: l('Information Page', 'صفحه اطلاع‌رسانی'),
        plural: l('Information Pages', 'صفحات اطلاع‌رسانی'),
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
            required: true,
        },
        {
            name: 'slug',
            type: 'text',
            label: 'Slug',
            required: true,
            unique: true,
        },
        {
            name: 'content',
            type: 'json',
            label: 'Content (Blocks JSON)',
            admin: {
                description: 'Structured richtext (mirrors Strapi Blocks type)',
            },
        },
        {
            name: 'seoTitle',
            type: 'text',
            label: 'SEO Title',
        },
        {
            name: 'seoDescription',
            type: 'textarea',
            label: 'SEO Description',
        },
    ],
}
