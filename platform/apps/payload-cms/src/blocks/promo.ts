import type { Block } from 'payload'
import { l } from '../i18n/labels'
import { multiUpload, productReferenceArray } from './shared'

// ─── Mirrors Strapi `blocks.promotional-banner` ─────────────────────────────
export const PromotionalBanner: Block = {
    slug: 'promotionalBanner',
    labels: {
        singular: l('Promotional Banner', 'بنر تبلیغاتی'),
        plural: l('Promotional Banners', 'بنرهای تبلیغاتی'),
    },
    fields: [
        multiUpload('background_image', 'Background Image'),
        { name: 'title', type: 'text', label: 'Title' },
        { name: 'subtitle', type: 'text', label: 'Subtitle' },
        { name: 'button_text', type: 'text', label: 'Button Text' },
        { name: 'button_link', type: 'text', label: 'Button Link' },
    ],
}

// ─── Mirrors Strapi `blocks.daily-deal` ──────────────────────────────────────
export const DailyDeal: Block = {
    slug: 'dailyDeal',
    labels: {
        singular: l('Daily Deal', 'پیشنهاد روز'),
        plural: l('Daily Deals', 'پیشنهادهای روز'),
    },
    fields: [
        { name: 'title', type: 'text', label: 'Title' },
        {
            name: 'end_date',
            type: 'text',
            label: 'End Date',
            admin: { description: 'Stored as plain string (mirrors Strapi)' },
        },
        productReferenceArray('product', 'Products'),
    ],
}

// ─── Mirrors Strapi `blocks.hot-deals` + `blocks.hot-deal-item` ───────────────
export const HotDeals: Block = {
    slug: 'hotDeals',
    labels: {
        singular: l('Hot Deals', 'پیشنهادهای داغ'),
        plural: l('Hot Deals', 'پیشنهادهای داغ'),
    },
    fields: [
        { name: 'title', type: 'text', label: 'Title' },
        multiUpload('icon', 'Icon'),
        {
            name: 'deals',
            type: 'array',
            label: 'Deals',
            fields: [
                productReferenceArray('product', 'Products'),
                { name: 'rank_text', type: 'text', label: 'Rank Text' },
                { name: 'deal_info', type: 'text', label: 'Deal Info' },
            ],
        },
    ],
}
