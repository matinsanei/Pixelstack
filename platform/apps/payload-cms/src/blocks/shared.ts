import type { ArrayField, Field, GroupField } from 'payload'

export type BilingualLabel = Record<string, string>
export type FieldLabel = string | BilingualLabel

// ─── Mirrors Strapi `blocks.product-reference` ──────────────────────────────
// Scalar FK to Saleor (by product ID). Not a Payload relationship because
// products live in Saleor, not in this CMS.
export const productReferenceFields: Field[] = [
    {
        name: 'saleor_id',
        type: 'text',
        label: 'Saleor Product ID',
        admin: {
            description: 'Product ID in Saleor (source of truth for catalog data)',
        },
    },
]

export const productReferenceArray = (name: string, label: FieldLabel): ArrayField => ({
    name,
    type: 'array',
    label,
    fields: productReferenceFields,
})

// ─── Multi-upload helper (Strapi `media: multiple: true`) ───────────────────
export const multiUpload = (
    name: string,
    label: FieldLabel,
    opts: { required?: boolean } = {},
): Field => ({
    name,
    type: 'upload',
    label,
    relationTo: 'media',
    hasMany: true,
    required: opts.required ?? false,
})

// ─── Single component → Payload group ───────────────────────────────────────
export const componentGroup = (
    name: string,
    label: FieldLabel,
    fields: Field[],
): GroupField => ({
    name,
    type: 'group',
    label,
    fields,
})
