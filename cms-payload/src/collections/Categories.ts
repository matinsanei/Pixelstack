import type { CollectionConfig } from 'payload'

export const Categories: CollectionConfig = {
    slug: 'categories',
    admin: {
        useAsTitle: 'name',
    },
    fields: [
        {
            name: 'name',
            type: 'text',
            label: 'نام دسته‌بندی',
            required: true,
        },
        {
            name: 'slug',
            type: 'text',
            label: 'آدرس (Slug)',
            required: true,
        },
        {
            name: 'description',
            type: 'textarea',
            label: 'توضیحات',
        },
        {
            name: 'image',
            type: 'upload',
            label: 'تصویر',
            relationTo: 'media',
        },
        {
            name: 'parent',
            type: 'relationship',
            label: 'دسته پدر',
            relationTo: 'categories',
        },
    ],
}
