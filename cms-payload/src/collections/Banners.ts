import type { CollectionConfig } from 'payload'

export const Banners: CollectionConfig = {
    slug: 'banners',
    admin: {
        useAsTitle: 'title',
        defaultColumns: ['title', 'position', 'isActive', 'startDate', 'endDate'],
    },
    fields: [
        {
            name: 'title',
            type: 'text',
            label: 'عنوان بنر',
            required: true,
        },
        {
            name: 'image',
            type: 'upload',
            label: 'تصویر بنر (دسکتاپ)',
            relationTo: 'media',
            required: true,
        },
        {
            name: 'imageMobile',
            type: 'upload',
            label: 'تصویر بنر (موبایل)',
            relationTo: 'media',
        },
        {
            name: 'link',
            type: 'text',
            label: 'لینک بنر',
        },
        {
            name: 'position',
            type: 'select',
            label: 'موقعیت نمایش',
            options: [
                { label: 'اسلایدر اصلی', value: 'hero' },
                { label: 'بنر کتگوری', value: 'category' },
                { label: 'بنر جانبی', value: 'sidebar' },
                { label: 'بنر پاپ‌آپ', value: 'popup' },
            ],
            required: true,
        },
        {
            name: 'isActive',
            type: 'checkbox',
            label: 'فعال',
            defaultValue: true,
        },
        {
            name: 'startDate',
            type: 'date',
            label: 'تاریخ شروع',
        },
        {
            name: 'endDate',
            type: 'date',
            label: 'تاریخ پایان',
        },
        {
            name: 'priority',
            type: 'number',
            label: 'اولویت نمایش',
            defaultValue: 0,
        },
    ],
}
