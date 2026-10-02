import type { CollectionConfig } from 'payload'

/**
 * Users Collection - Multi-tenant aware
 * هر کاربر به یک Tenant تعلق دارد
 * Super-admin به همه Tenant‌ها دسترسی دارد
 */
export const Users: CollectionConfig = {
    slug: 'users',
    auth: true,
    admin: {
        useAsTitle: 'email',
        defaultColumns: ['email', 'name', 'role', 'tenant'],
    },
    // Access control برای multi-tenant
    access: {
        read: ({ req: { user } }) => {
            if (!user) return false
            // super-admin همه کاربران را می‌بیند
            if (user.role === 'super-admin') return true
            // بقیه فقط کاربران tenant خودشان را می‌بینند
            return {
                tenant: {
                    equals: user.tenant,
                },
            }
        },
        create: ({ req: { user } }) => {
            if (user?.role === 'super-admin') return true
            if (user?.role === 'tenant-admin') return true
            return false
        },
        update: ({ req: { user } }) => {
            if (user?.role === 'super-admin') return true
            if (user?.role === 'tenant-admin') return {
                tenant: { equals: user.tenant },
            }
            return {
                id: { equals: user?.id },
            }
        },
        delete: ({ req: { user } }) => {
            if (user?.role === 'super-admin') return true
            return false
        },
    },
    fields: [
        {
            name: 'name',
            type: 'text',
            label: 'نام کامل',
        },
        // نقش کاربر در سیستم
        {
            name: 'role',
            type: 'select',
            label: 'نقش',
            options: [
                { label: '🔑 Super Admin (پلتفرم)', value: 'super-admin' },
                { label: '👑 مدیر فروشگاه', value: 'tenant-admin' },
                { label: '✏️ ویراستار', value: 'editor' },
                { label: '📝 نویسنده', value: 'author' },
            ],
            defaultValue: 'editor',
            required: true,
            // فقط super-admin می‌تواند super-admin بسازد
            access: {
                update: ({ req: { user } }) => user?.role === 'super-admin',
            },
        },
        // کدام فروشگاه (Tenant) به این کاربر تعلق دارد
        {
            name: 'tenant',
            type: 'relationship',
            label: 'فروشگاه',
            relationTo: 'tenants',
            // super-admin به tenant نیاز ندارد
            admin: {
                condition: (data) => data?.role !== 'super-admin',
                description: 'فروشگاهی که این کاربر به آن تعلق دارد',
            },
        },
    ],
}
