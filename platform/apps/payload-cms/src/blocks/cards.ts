import type { Block, Field } from 'payload'
import { l } from '../i18n/labels'
import { multiUpload } from './shared'

// ─── Shared shape of Strapi `blocks.card` ─────────────────────────────────────
const cardFields: Field[] = [
    { name: 'title', type: 'text', label: 'Title' },
    { name: 'link', type: 'text', label: 'Link' },
    { name: 'buttonText', type: 'text', label: 'Button Text' },
    { name: 'backgroundColor', type: 'text', label: 'Background Color' },
    multiUpload('image', 'Image'),
]

// ─── Mirrors Strapi `blocks.card` (also usable standalone in layouts) ─────────
export const Card: Block = {
    slug: 'card',
    labels: {
        singular: l('Card', 'کارت'),
        plural: l('Cards', 'کارت‌ها'),
    },
    fields: cardFields,
}

// ─── Mirrors Strapi `blocks.card-showcase` ────────────────────────────────────
export const CardShowcase: Block = {
    slug: 'cardShowcase',
    labels: {
        singular: l('Card Showcase', 'ویترین کارت‌ها'),
        plural: l('Card Showcases', 'ویترین‌های کارت'),
    },
    fields: [
        {
            name: 'Card',
            type: 'array',
            label: 'Cards',
            fields: cardFields,
        },
    ],
}

// ─── Shared shape of Strapi `blocks.categories` ───────────────────────────────
const categoriesItemFields: Field[] = [
    { name: 'title', type: 'text', label: 'Title' },
    { name: 'link', type: 'text', label: 'Link' },
    multiUpload('image', 'Image'),
]

// ─── Mirrors Strapi `blocks.categories` (also usable standalone) ─────────────
export const CategoriesBlock: Block = {
    slug: 'categoriesBlock',
    labels: {
        singular: l('Categories', 'دسته‌بندی‌ها'),
        plural: l('Categories Blocks', 'بلوک‌های دسته‌بندی'),
    },
    fields: categoriesItemFields,
}

// ─── Mirrors Strapi `blocks.category-showcase` ────────────────────────────────
export const CategoryShowcase: Block = {
    slug: 'categoryShowcase',
    labels: {
        singular: l('Category Showcase', 'ویترین دسته‌بندی'),
        plural: l('Category Showcases', 'ویترین‌های دسته‌بندی'),
    },
    fields: [
        {
            name: 'categories',
            type: 'array',
            label: 'Categories',
            // Short table-name segment: full path exceeds Postgres 63-char limit
            dbName: 'cs_cats',
            fields: categoriesItemFields,
        },
    ],
}

// ─── Mirrors Strapi `bento.category-item` ─────────────────────────────────────
// NOTE: orphan in Strapi — not allowed in any dynamiczone. Kept here for
// future use, NOT included in the page layout allow-list.
export const BentoCategoryItem: Block = {
    slug: 'bentoCategoryItem',
    labels: {
        singular: l('Bento Category Item', 'آیتم بنتوی دسته‌بندی'),
        plural: l('Bento Category Items', 'آیتم‌های بنتوی دسته‌بندی'),
    },
    fields: [
        {
            name: 'image',
            type: 'upload',
            label: 'Image',
            relationTo: 'media',
            required: true,
        },
        { name: 'title', type: 'text', label: 'Title', required: true },
        { name: 'subtitle', type: 'text', label: 'Subtitle' },
        { name: 'link', type: 'text', label: 'Link' },
        { name: 'icon', type: 'text', label: 'Icon' },
        { name: 'order', type: 'number', label: 'Order' },
    ],
}
