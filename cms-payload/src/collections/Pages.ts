import type { CollectionConfig } from 'payload'
import { lexicalEditor } from '@payloadcms/richtext-lexical'

export const Pages: CollectionConfig = {
    slug: 'pages',
    admin: {
        useAsTitle: 'title',
        defaultColumns: ['title', 'slug', 'status', 'updatedAt'],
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
            label: 'عنوان صفحه',
            required: true,
        },
        {
            name: 'slug',
            type: 'text',
            label: 'آدرس (Slug)',
            required: true,
            unique: true,
            admin: {
                description: 'آدرس URL صفحه را وارد کنید (مثال: درباره-ما)',
            },
        },
        {
            name: 'content',
            type: 'richText',
            label: 'محتوا',
            editor: lexicalEditor({}),
        },
        {
            name: 'seo',
            type: 'group',
            label: 'تنظیمات SEO',
            fields: [
                {
                    name: 'metaTitle',
                    type: 'text',
                    label: 'عنوان Meta',
                },
                {
                    name: 'metaDescription',
                    type: 'textarea',
                    label: 'توضیحات Meta',
                },
                {
                    name: 'ogImage',
                    type: 'upload',
                    label: 'تصویر Open Graph',
                    relationTo: 'media',
                },
            ],
        },
        {
            name: 'status',
            type: 'select',
            label: 'وضعیت',
            options: [
                { label: 'پیش‌نویس', value: 'draft' },
                { label: 'منتشرشده', value: 'published' },
            ],
            defaultValue: 'draft',
        },
    ],
}
