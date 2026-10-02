import type { CollectionConfig, Where } from 'payload'
import { l } from '../i18n/labels'
import { getUserTenantIds } from '../access/tenant'

const tenantFilter = (user: any): boolean | Where => {
    if (!user) return false
    if (user.role === 'super-admin') return true
    const ids = getUserTenantIds(user)
    if (!ids.length) return false
    return { tenant: { in: ids } } as Where
}

export const Products: CollectionConfig = {
    slug: 'products',
    admin: {
        useAsTitle: 'name',
        defaultColumns: ['name', 'saleorProductId', 'tenant', 'updatedAt'],
    },
    labels: {
        singular: l('Product', 'محصول'),
        plural: l('Products', 'محصولات'),
    },
    access: {
        read: () => true,
        create: ({ req: { user } }) => {
            if (!user) return false
            return ['super-admin', 'tenant-admin', 'editor'].includes(user.role as string)
        },
        update: ({ req: { user } }) => tenantFilter(user),
        delete: ({ req: { user } }) => tenantFilter(user),
    },
    fields: [
        {
            name: 'tenant',
            type: 'relationship',
            label: 'Tenant',
            relationTo: 'tenants',
            required: true,
            hooks: {
                beforeValidate: [
                    ({ value, req }) => {
                        // Default to the operator's single tenant; multi-tenant
                        // operators pick explicitly (enforced by the plugin hook).
                        if (!value) {
                            const ids = getUserTenantIds(req.user)
                            if (ids.length === 1) return ids[0]
                        }
                        return value
                    },
                ],
            },
        },
        {
            name: 'name',
            type: 'text',
            label: 'Product Name',
            required: true,
        },
        {
            name: 'saleorProductId',
            type: 'text',
            label: 'Saleor Product ID',
            admin: { description: 'Product ID in Saleor for sync' },
        },
        {
            name: 'saleorProductSlug',
            type: 'text',
            label: 'Saleor Product Slug',
        },
        {
            name: 'richDescription',
            type: 'richText',
            label: 'Full Description',
        },
        {
            name: 'features',
            type: 'array',
            label: 'Features',
            fields: [
                { name: 'title', type: 'text', label: 'Feature Title' },
                { name: 'value', type: 'text', label: 'Value' },
                { name: 'icon', type: 'text', label: 'Icon' },
            ],
        },
        {
            name: 'gallery',
            type: 'array',
            label: 'Additional Gallery Images',
            fields: [
                { name: 'image', type: 'upload', relationTo: 'media', required: true },
                { name: 'caption', type: 'text', label: 'Caption' },
            ],
        },
        {
            name: 'seo',
            type: 'group',
            label: 'SEO Settings',
            fields: [
                { name: 'metaTitle', type: 'text', label: 'Meta Title' },
                { name: 'metaDescription', type: 'textarea', label: 'Meta Description' },
                { name: 'ogImage', type: 'upload', relationTo: 'media', label: 'Open Graph Image' },
                { name: 'keywords', type: 'text', label: 'Keywords (comma-separated)' },
            ],
        },
    ],
}
