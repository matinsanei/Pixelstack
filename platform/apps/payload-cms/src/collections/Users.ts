import type { CollectionConfig, Where } from 'payload'
import { l } from '../i18n/labels'
import { getUserTenantIds } from '../access/tenant'

export const Users: CollectionConfig = {
    slug: 'users',
    auth: true,
    admin: {
        useAsTitle: 'email',
        defaultColumns: ['email', 'name', 'role', 'tenants'],
    },
    labels: {
        singular: l('User', 'کاربر'),
        plural: l('Users', 'کاربران'),
    },
    access: {
        // Membership is scoped by the multi-tenant plugin (`tenants[]` array);
        // these rules only add role semantics on top (AND-combined by the plugin).
        read: ({ req: { user } }) => {
            if (!user) return false
            if (user.role === 'super-admin') return true
            const ids = getUserTenantIds(user)
            if (!ids.length) return false
            return { 'tenants.tenant': { in: ids } } as Where
        },
        create: ({ req: { user } }) => {
            if (!user) return false
            return user.role === 'super-admin' || user.role === 'tenant-admin'
        },
        update: ({ req: { user } }) => {
            if (!user) return false
            if (user.role === 'super-admin') return true
            if (user.role === 'tenant-admin') {
                const ids = getUserTenantIds(user)
                if (!ids.length) return false
                return { 'tenants.tenant': { in: ids } } as Where
            }
            return { id: { equals: user.id } } as Where
        },
        delete: ({ req: { user } }) => {
            if (!user) return false
            return user.role === 'super-admin'
        },
    },
    fields: [
        {
            name: 'name',
            type: 'text',
            label: 'Full Name',
        },
        {
            name: 'role',
            type: 'select',
            label: 'Role',
            options: [
                { label: 'Super Admin (Platform)', value: 'super-admin' },
                { label: 'Tenant Admin', value: 'tenant-admin' },
                { label: 'Editor', value: 'editor' },
                { label: 'Author', value: 'author' },
            ],
            defaultValue: 'editor',
            required: true,
            access: {
                update: ({ req: { user } }) => user?.role === 'super-admin',
            },
        },
    ],
}
