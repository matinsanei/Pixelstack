import type { CollectionConfig } from 'payload'
import { l } from '../i18n/labels'

// ─── Mirrors Strapi `api::animated-badge.animated-badge` ─────────────────────
// `lottie_file` is a Lottie JSON uploaded as a regular file.
export const AnimatedBadges: CollectionConfig = {
    slug: 'animated-badges',
    admin: {
        useAsTitle: 'titleh1',
        defaultColumns: ['titleh1', 'card_slug', 'updatedAt'],
    },
    labels: {
        singular: l('Animated Badge', 'نشان متحرک'),
        plural: l('Animated Badges', 'نشان‌های متحرک'),
    },
    versions: {
        drafts: {
            autosave: true,
        },
    },
    fields: [
        {
            name: 'titleh1',
            type: 'text',
            label: 'Title H1',
        },
        {
            name: 'titleh2',
            type: 'text',
            label: 'Title H2',
        },
        {
            name: 'titleh3',
            type: 'text',
            label: 'Title H3',
        },
        {
            name: 'lottie_file',
            type: 'upload',
            label: 'Lottie File',
            relationTo: 'media',
            admin: {
                description: 'Lottie animation JSON uploaded as a file',
            },
        },
        {
            name: 'card_slug',
            type: 'text',
            label: 'Card Slug',
            unique: true,
            admin: {
                description: 'UID derived from titleh1 (mirrors Strapi uid)',
            },
        },
    ],
}
