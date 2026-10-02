import type { CollectionConfig } from 'payload'
import { l } from '../i18n/labels'

export const Categories: CollectionConfig = {
    slug: 'categories',
    admin: {
        useAsTitle: 'name',
    },
    labels: {
        singular: l('Category', 'دسته‌بندی'),
        plural: l('Categories', 'دسته‌بندی‌ها'),
    },
    fields: [
        {
            name: 'name',
            type: 'text',
            label: 'Category Name',
            required: true,
        },
        {
            name: 'slug',
            type: 'text',
            label: 'Slug',
            required: true,
        },
        {
            name: 'description',
            type: 'textarea',
            label: 'Description',
        },
        {
            name: 'image',
            type: 'upload',
            label: 'Image',
            relationTo: 'media',
        },
        {
            name: 'parent',
            type: 'relationship',
            label: 'Parent Category',
            relationTo: 'categories',
        },
        {
            name: 'iconImage',
            type: 'upload',
            label: 'Icon Image',
            relationTo: 'media',
            admin: {
                description: 'Mirrors Strapi icon_image',
            },
        },
        {
            name: 'link',
            type: 'text',
            label: 'Link',
        },
        {
            name: 'order',
            type: 'number',
            label: 'Order',
            admin: {
                description: 'Display ordering (mirrors Strapi order)',
            },
        },
    ],
}
