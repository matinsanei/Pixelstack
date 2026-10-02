import type { Block } from 'payload'
import { l } from '../i18n/labels'
import { multiUpload } from './shared'

// ─── Mirrors Strapi `blocks.icon-grid` + `blocks.icon-item` ─────────────────
export const IconGrid: Block = {
    slug: 'iconGrid',
    labels: {
        singular: l('Icon Grid', 'گرید آیکون'),
        plural: l('Icon Grids', 'گریدهای آیکون'),
    },
    fields: [
        { name: 'title', type: 'text', label: 'Title' },
        {
            name: 'IconItem',
            type: 'array',
            label: 'Icon Items',
            fields: [
                { name: 'label', type: 'text', label: 'Label' },
                { name: 'link', type: 'text', label: 'Link' },
                multiUpload('icon', 'Icon'),
            ],
        },
    ],
}

// ─── Mirrors Strapi `blocks.marquee` + `blocks.tag` ──────────────────────────
export const Marquee: Block = {
    slug: 'marquee',
    labels: {
        singular: l('Marquee', 'نوار متحرک'),
        plural: l('Marquees', 'نوارهای متحرک'),
    },
    fields: [
        {
            name: 'tags',
            type: 'array',
            label: 'Tags',
            fields: [
                { name: 'title', type: 'text', label: 'Title' },
                { name: 'link', type: 'text', label: 'Link' },
            ],
        },
    ],
}

// ─── Mirrors Strapi `blocks.brand-slider` + `blocks.brand-logo` ───────────────
export const BrandSlider: Block = {
    slug: 'brandSlider',
    labels: {
        singular: l('Brand Slider', 'اسلایدر برندها'),
        plural: l('Brand Sliders', 'اسلایدرهای برندها'),
    },
    fields: [
        { name: 'title', type: 'text', label: 'Title' },
        {
            name: 'BrandLogo',
            type: 'array',
            label: 'Brand Logos',
            fields: [
                { name: 'name', type: 'text', label: 'Name' },
                { name: 'link', type: 'text', label: 'Link' },
                multiUpload('logo', 'Logo'),
            ],
        },
    ],
}

// ─── Mirrors Strapi `product-listing.searchbar` ───────────────────────────────
export const Searchbar: Block = {
    slug: 'searchbar',
    labels: {
        singular: l('Searchbar', 'نوار جستجو'),
        plural: l('Searchbars', 'نوارهای جستجو'),
    },
    fields: [
        { name: 'title', type: 'text', label: 'Title' },
        { name: 'subtitle', type: 'text', label: 'Subtitle' },
        { name: 'backgroundClasses', type: 'text', label: 'Background Classes' },
        { name: 'showTitle', type: 'checkbox', label: 'Show Title' },
        { name: 'showSubtitle', type: 'checkbox', label: 'Show Subtitle' },
        { name: 'initialQuery', type: 'textarea', label: 'Initial Query' },
        multiUpload('banner', 'Banner'),
    ],
}
