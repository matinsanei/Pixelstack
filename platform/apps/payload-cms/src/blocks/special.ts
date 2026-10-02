import type { Block } from 'payload'
import { l } from '../i18n/labels'
import { multiUpload } from './shared'

// ─── Mirrors Strapi `blocks.artemis-block` (server-driven UI) ─────────────────
// Only stores the component key; Artemis serves the pre-transpiled React code.
export const ArtemisBlock: Block = {
    slug: 'artemisBlock',
    labels: {
        singular: l('Artemis Block', 'بلوک آرتیمس'),
        plural: l('Artemis Blocks', 'بلوک‌های آرتیمس'),
    },
    fields: [
        {
            name: 'componentId',
            type: 'text',
            label: 'Component ID',
            required: true,
            admin: {
                description: 'Server-driven UI key resolved via the Artemis API',
            },
        },
    ],
}

// ─── Mirrors Strapi `mock-blocks.image-features` + `feature-item` ─────────────
export const ImageFeatures: Block = {
    slug: 'imageFeatures',
    labels: {
        singular: l('Image Features', 'ویژگی‌های تصویری'),
        plural: l('Image Features', 'ویژگی‌های تصویری'),
    },
    fields: [
        {
            name: 'main_image',
            type: 'upload',
            label: 'Main Image',
            relationTo: 'media',
        },
        {
            name: 'items',
            type: 'array',
            label: 'Feature Items',
            fields: [
                {
                    name: 'icon',
                    type: 'upload',
                    label: 'Icon',
                    relationTo: 'media',
                },
                { name: 'title', type: 'text', label: 'Title' },
                { name: 'description', type: 'text', label: 'Description' },
            ],
        },
    ],
}
