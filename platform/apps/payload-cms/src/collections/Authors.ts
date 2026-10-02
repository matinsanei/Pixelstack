import type { CollectionConfig } from 'payload'
import { l } from '../i18n/labels'

// ─── Mirrors Strapi `api::author.author` ─────────────────────────────────────
export const Authors: CollectionConfig = {
    slug: 'authors',
    admin: {
        useAsTitle: 'name',
        defaultColumns: ['name', 'updatedAt'],
    },
    labels: {
        singular: l('Author', 'نویسنده'),
        plural: l('Authors', 'نویسندگان'),
    },
    versions: {
        drafts: {
            autosave: true,
        },
    },
    fields: [
        {
            name: 'name',
            type: 'text',
            label: 'Name',
        },
        {
            name: 'avatar',
            type: 'upload',
            label: 'Avatar',
            relationTo: 'media',
        },
    ],
}
