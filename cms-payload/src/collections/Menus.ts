import type { CollectionConfig } from 'payload'

export const Menus: CollectionConfig = {
    slug: 'menus',
    admin: {
        useAsTitle: 'name',
    },
    fields: [
        {
            name: 'name',
            type: 'text',
            label: 'نام منو',
            required: true,
        },
        {
            name: 'identifier',
            type: 'text',
            label: 'شناسه منو',
            required: true,
            unique: true,
            admin: {
                description: 'مثال: main-menu, footer-menu, mobile-menu',
            },
        },
        {
            name: 'items',
            type: 'array',
            label: 'آیتم‌های منو',
            fields: [
                {
                    name: 'label',
                    type: 'text',
                    label: 'متن',
                    required: true,
                },
                {
                    name: 'link',
                    type: 'text',
                    label: 'لینک',
                    required: true,
                },
                {
                    name: 'icon',
                    type: 'text',
                    label: 'آیکون',
                },
                {
                    name: 'children',
                    type: 'array',
                    label: 'زیرمنو',
                    fields: [
                        {
                            name: 'label',
                            type: 'text',
                            label: 'متن',
                            required: true,
                        },
                        {
                            name: 'link',
                            type: 'text',
                            label: 'لینک',
                            required: true,
                        },
                    ],
                },
            ],
        },
    ],
}
