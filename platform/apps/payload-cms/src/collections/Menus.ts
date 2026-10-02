import type { CollectionConfig } from 'payload'
import { l } from '../i18n/labels'

export const Menus: CollectionConfig = {
    slug: 'menus',
    admin: {
        useAsTitle: 'name',
    },
    labels: {
        singular: l('Menu', 'منو'),
        plural: l('Menus', 'منوها'),
    },
    fields: [
        {
            name: 'name',
            type: 'text',
            label: 'Menu Name',
            required: true,
        },
        {
            name: 'identifier',
            type: 'text',
            label: 'Menu Identifier',
            required: true,
            unique: true,
            admin: {
                description: 'E.g. main-menu, footer-menu, mobile-menu',
            },
        },
        {
            name: 'items',
            type: 'array',
            label: 'Menu Items',
            fields: [
                {
                    name: 'label',
                    type: 'text',
                    label: 'Label',
                    required: true,
                },
                {
                    name: 'link',
                    type: 'text',
                    label: 'Link',
                    required: true,
                },
                {
                    name: 'icon',
                    type: 'text',
                    label: 'Icon',
                },
                {
                    name: 'children',
                    type: 'array',
                    label: 'Submenu',
                    fields: [
                        {
                            name: 'label',
                            type: 'text',
                            label: 'Label',
                            required: true,
                        },
                        {
                            name: 'link',
                            type: 'text',
                            label: 'Link',
                            required: true,
                        },
                    ],
                },
            ],
        },
    ],
}
