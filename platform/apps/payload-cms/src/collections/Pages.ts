import type { CollectionConfig } from 'payload'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { LAYOUT_BLOCKS } from '../blocks/index'
import { l } from '../i18n/labels'
import { pageLivePreview } from '../preview/livePreview'

export const Pages: CollectionConfig = {
    slug: 'pages',
    admin: {
        useAsTitle: 'title',
        defaultColumns: ['title', 'slug', 'status', 'updatedAt'],
        livePreview: pageLivePreview('pages'),
    },
    labels: {
        singular: l('Page', 'صفحه'),
        plural: l('Pages', 'صفحات'),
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
            label: 'Page Title',
            required: true,
        },
        {
            name: 'slug',
            type: 'text',
            label: 'Slug',
            required: true,
            unique: true,
            admin: {
                description: 'Page URL slug (e.g. about-us)',
            },
        },
        {
            name: 'content',
            type: 'richText',
            label: 'Content',
            editor: lexicalEditor({}),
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
        {
            name: 'seo',
            type: 'group',
            label: 'SEO Settings',
            fields: [
                {
                    name: 'metaTitle',
                    type: 'text',
                    label: 'Meta Title',
                },
                {
                    name: 'metaDescription',
                    type: 'textarea',
                    label: 'Meta Description',
                },
                {
                    name: 'ogImage',
                    type: 'upload',
                    label: 'Open Graph Image',
                    relationTo: 'media',
                },
            ],
        },
        {
            name: 'status',
            type: 'select',
            label: 'Status',
            options: [
                { label: 'Draft', value: 'draft' },
                { label: 'Published', value: 'published' },
            ],
            defaultValue: 'draft',
        },
    ],
}
