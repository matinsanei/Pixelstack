import type { CollectionConfig } from 'payload'
import { l } from '../i18n/labels'

export const Banners: CollectionConfig = {
    slug: 'banners',
    admin: {
        useAsTitle: 'title',
        defaultColumns: ['title', 'position', 'isActive', 'startDate', 'endDate'],
    },
    labels: {
        singular: l('Banner', 'بنر'),
        plural: l('Banners', 'بنرها'),
    },
    fields: [
        {
            name: 'title',
            type: 'text',
            label: 'Banner Title',
            required: true,
        },
        {
            name: 'image',
            type: 'upload',
            label: 'Desktop Image',
            relationTo: 'media',
            required: true,
        },
        {
            name: 'imageMobile',
            type: 'upload',
            label: 'Mobile Image',
            relationTo: 'media',
        },
        {
            name: 'link',
            type: 'text',
            label: 'Banner Link',
        },
        {
            name: 'position',
            type: 'select',
            label: 'Display Position',
            options: [
                { label: 'Hero Slider', value: 'hero' },
                { label: 'Category Banner', value: 'category' },
                { label: 'Sidebar Banner', value: 'sidebar' },
                { label: 'Popup Banner', value: 'popup' },
            ],
            required: true,
        },
        {
            name: 'isActive',
            type: 'checkbox',
            label: 'Active',
            defaultValue: true,
        },
        {
            name: 'startDate',
            type: 'date',
            label: 'Start Date',
        },
        {
            name: 'endDate',
            type: 'date',
            label: 'End Date',
        },
        {
            name: 'priority',
            type: 'number',
            label: 'Display Priority',
            defaultValue: 0,
        },
    ],
}
