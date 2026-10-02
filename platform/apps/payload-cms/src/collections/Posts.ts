import type { CollectionConfig } from 'payload'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { l } from '../i18n/labels'

export const Posts: CollectionConfig = {
    slug: 'posts',
    admin: {
        useAsTitle: 'title',
        defaultColumns: ['title', 'slug', 'category', 'status', 'publishedAt'],
    },
    labels: {
        singular: l('Post', 'نوشته'),
        plural: l('Posts', 'نوشته‌ها'),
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
            label: 'Post Title',
            required: true,
        },
        {
            name: 'slug',
            type: 'text',
            label: 'Slug',
            required: true,
        },
        {
            name: 'excerpt',
            type: 'textarea',
            label: 'Excerpt',
        },
        {
            name: 'coverImage',
            type: 'array',
            label: 'Cover Images',
            admin: {
                description: 'Mirrors Strapi coverImage (multiple)',
            },
            fields: [
                {
                    name: 'image',
                    type: 'upload',
                    label: 'Image',
                    relationTo: 'media',
                    required: true,
                },
            ],
        },
        {
            name: 'content',
            type: 'richText',
            label: 'Content',
            editor: lexicalEditor({}),
        },
        {
            name: 'category',
            type: 'relationship',
            label: 'Category',
            relationTo: 'categories',
        },
        {
            name: 'author',
            type: 'relationship',
            label: 'Author',
            relationTo: 'authors',
            admin: {
                description: 'Mirrors Strapi post.author (manyToOne)',
            },
        },
        {
            name: 'tags',
            type: 'array',
            label: 'Tags',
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
            label: 'Status',
            options: [
                { label: 'Draft', value: 'draft' },
                { label: 'Published', value: 'published' },
            ],
            defaultValue: 'draft',
        },
        {
            name: 'publishedAt',
            type: 'date',
            label: 'Publish Date',
        },
    ],
}
