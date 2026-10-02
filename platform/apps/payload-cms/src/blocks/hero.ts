import type { ArrayField, Block } from 'payload'
import { l } from '../i18n/labels'
import { multiUpload } from './shared'
import type { FieldLabel } from './shared'

// ─── Mirrors Strapi `blocks.hero-carousel` + `blocks.slide` ─────────────────
export const HeroCarousel: Block = {
    slug: 'heroCarousel',
    labels: {
        singular: l('Hero Carousel', 'اسلایدر بزرگ'),
        plural: l('Hero Carousels', 'اسلایدرهای بزرگ'),
    },
    fields: [
        {
            name: 'heroslider',
            type: 'array',
            label: 'Slides',
            fields: [
                { name: 'title', type: 'text', label: 'Title' },
                { name: 'subtitle', type: 'text', label: 'Subtitle' },
                { name: 'link', type: 'text', label: 'Link' },
                multiUpload('image', 'Image'),
            ],
        },
    ],
}

// ─── Mirrors Strapi `blocks.hero-grid` + `blocks.promo-card` ─────────────────
const promoCardFields = (prefix: string, label: FieldLabel): ArrayField => ({
    name: prefix,
    type: 'array',
    label,
    minRows: 4,
    maxRows: 4,
    fields: [
        { name: 'tag', type: 'text', label: 'Tag' },
        { name: 'title', type: 'text', label: 'Title' },
        { name: 'subtitle', type: 'text', label: 'Subtitle' },
        { name: 'link', type: 'text', label: 'Link' },
        multiUpload('image', 'Image'),
    ],
})

export const HeroGrid: Block = {
    slug: 'heroGrid',
    labels: {
        singular: l('Hero Grid', 'گرید هیرو'),
        plural: l('Hero Grids', 'گریدهای هیرو'),
    },
    fields: [
        { name: 'main_eyebrow', type: 'text', label: 'Main Eyebrow' },
        { name: 'main_title', type: 'text', label: 'Main Title' },
        { name: 'main_subtitle', type: 'text', label: 'Main Subtitle' },
        { name: 'main_description', type: 'text', label: 'Main Description' },
        { name: 'main_button_text', type: 'text', label: 'Main Button Text' },
        { name: 'main_button_link', type: 'text', label: 'Main Button Link' },
        multiUpload('main_image', 'Main Image', { required: true }),
        promoCardFields('side_cards', 'Side Cards (exactly 4)'),
        promoCardFields('bottom_cards', 'Bottom Cards (exactly 4)'),
    ],
}
