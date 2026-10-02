import type { CollectionConfig, Where } from 'payload'
import { l } from '../i18n/labels'
import { getUserTenantIds } from '../access/tenant'

export const Tenants: CollectionConfig = {
    slug: 'tenants',
    admin: {
        useAsTitle: 'name',
        defaultColumns: ['name', 'domain', 'plan', 'isActive'],
        group: l('Platform', 'پلتفرم'),
    },
    labels: {
        singular: l('Tenant', 'فروشگاه'),
        plural: l('Tenants', 'فروشگاه‌ها'),
    },
    access: {
        read: ({ req: { user } }) => {
            if (!user) return false
            if (user.role === 'super-admin') return true
            const ids = getUserTenantIds(user)
            if (!ids.length) return false
            return { id: { in: ids } } as Where
        },
        create: ({ req: { user } }) => user?.role === 'super-admin',
        update: ({ req: { user } }) => user?.role === 'super-admin',
        delete: ({ req: { user } }) => user?.role === 'super-admin',
    },
    fields: [
        {
            name: 'name',
            type: 'text',
            label: 'Tenant Name',
            required: true,
        },
        {
            name: 'slug',
            type: 'text',
            label: 'Slug',
            required: true,
            unique: true,
            admin: {
                description: 'Unique URL identifier, e.g. my-shop',
            },
        },
        {
            name: 'domain',
            type: 'text',
            label: 'Custom Domain',
            admin: {
                description: 'E.g. myshop.com (optional)',
            },
        },
        {
            name: 'plan',
            type: 'select',
            label: 'Service Plan',
            options: [
                { label: 'Free', value: 'free' },
                { label: 'Startup', value: 'startup' },
                { label: 'Pro', value: 'pro' },
                { label: 'Enterprise', value: 'enterprise' },
            ],
            defaultValue: 'startup',
            required: true,
        },
        {
            name: 'isActive',
            type: 'checkbox',
            label: 'Active',
            defaultValue: true,
        },
        {
            name: 'ownerInfo',
            type: 'group',
            label: 'Owner Information',
            fields: [
                { name: 'companyName', type: 'text', label: 'Company Name' },
                { name: 'phone', type: 'text', label: 'Phone Number' },
                { name: 'email', type: 'email', label: 'Email' },
                { name: 'address', type: 'textarea', label: 'Address' },
            ],
        },
        {
            name: 'branding',
            type: 'group',
            label: 'Branding',
            fields: [
                { name: 'logo', type: 'upload', label: 'Logo', relationTo: 'media' },
                { name: 'favicon', type: 'upload', label: 'Favicon', relationTo: 'media' },
                { name: 'primaryColor', type: 'text', label: 'Primary Color', defaultValue: '#3B82F6' },
            ],
        },
        {
            name: 'saleorConfig',
            type: 'group',
            label: 'Saleor Settings',
            fields: [
                {
                    name: 'channelSlug',
                    type: 'text',
                    label: 'Saleor Channel Slug',
                },
                {
                    name: 'apiToken',
                    type: 'text',
                    label: 'Saleor API Token',
                },
            ],
        },
        {
            name: 'limits',
            type: 'group',
            label: 'Plan Limits',
            fields: [
                { name: 'maxProducts', type: 'number', label: 'Max Products', defaultValue: 1000 },
                { name: 'maxMediaSize', type: 'number', label: 'Max Media Storage (MB)', defaultValue: 1024 },
                { name: 'maxUsers', type: 'number', label: 'Max Users', defaultValue: 5 },
            ],
        },
    ],
}
