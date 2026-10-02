import type { CollectionConfig } from 'payload'
import { lexicalEditor } from '@payloadcms/richtext-lexical'

export const Posts: CollectionConfig = {
    slug: 'posts',
    admin: {
        useAsTitle: 'title',
        defaultColumns: ['title', 'slug', 'category', 'status', 'publishedAt'],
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
            label: 'عنوان مقاله',
            required: true,
        },
        {
            name: 'slug',
            type: 'text',
            label: 'آدرس (Slug)',
            required: true,
        },
        {
            name: 'excerpt',
            type: 'textarea',
            label: 'خلاصه',
        },
        {
            name: 'coverImage',
            type: 'upload',
            label: 'تصویر شاخص',
            relationTo: 'media',
        },
        {
            name: 'content',
            type: 'richText',
            label: 'محتوا',
            editor: lexicalEditor({}),
        },
        {
            name: 'category',
            type: 'relationship',
            label: 'دسته‌بندی',
            relationTo: 'categories',
        },
        {
            name: 'tags',
            type: 'array',
            label: 'برچسب‌ها',
            fields: [
                {
                    name: 'tag',
                    type: 'text',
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
        {
            name: 'publishedAt',
            type: 'date',
            label: 'تاریخ انتشار',
        },
    ],
}
