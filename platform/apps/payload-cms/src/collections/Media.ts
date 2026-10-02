import type { CollectionConfig } from 'payload'
import { l } from '../i18n/labels'

export const Media: CollectionConfig = {
    slug: 'media',
    upload: true,
    admin: {
        useAsTitle: 'alt',
    },
    labels: {
        singular: l('Media', 'رسانه'),
        plural: l('Media', 'رسانه‌ها'),
    },
    fields: [
        {
            name: 'alt',
            type: 'text',
            label: 'Alt Text',
            required: true,
        },
        {
            name: 'caption',
            type: 'text',
            label: 'Caption',
        },
    ],
}
