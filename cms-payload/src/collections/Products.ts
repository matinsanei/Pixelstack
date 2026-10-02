import type { CollectionConfig } from 'payload'

/**
 * Products Collection - CMS-level product content (نه Saleor)
 * این collection برای محتوای محصولات (توضیحات غنی، SEO، بنرها) استفاده می‌شود
 * داده‌های موجودی/قیمت در Saleor مدیریت می‌شود
 * Multi-tenant: هر فروشگاه محصولات خودش را می‌بیند
 */
export const Products: CollectionConfig = {
    slug: 'products',
    admin: {
        useAsTitle: 'name',
        defaultColumns: ['name', 'saleorProductId', 'tenant', 'updatedAt'],
    },
    // Multi-tenant access control
    access: {
        read: ({ req: { user } }) => {
            if (!user) return true // Public read
            if (user.role === 'super-admin') return true
            return {
                tenant: { equals: user.tenant },
            }
        },
        create: ({ req: { user } }) => {
            if (!user) return false
            return ['super-admin', 'tenant-admin', 'editor'].includes(user.role)
        },
        update: ({ req: { user } }) => {
            if (!user) return false
            if (user.role === 'super-admin') return true
            return {
                tenant: { equals: user.tenant },
            }
        },
        delete: ({ req: { user } }) => {
            if (!user) return false
            if (user.role === 'super-admin') return true
            return {
                tenant: { equals: user.tenant },
            }
        },
    },
    fields: [
        {
            name: 'tenant',
            type: 'relationship',
            label: 'فروشگاه',
            relationTo: 'tenants',
            required: true,
            // Auto-assign tenant from logged-in user
            hooks: {
                beforeValidate: [
                    ({ value, req }) => {
                        if (!value && req.user?.tenant) {
                            return req.user.tenant
                        }
                        return value
                    },
                ],
            },
        },
        {
            name: 'name',
            type: 'text',
            label: 'نام محصول',
            required: true,
        },
        // ارتباط با محصول در Saleor
        {
            name: 'saleorProductId',
            type: 'text',
            label: 'Saleor Product ID',
            admin: {
                description: 'ID محصول در Saleor برای همگام‌سازی',
            },
        },
        {
            name: 'saleorProductSlug',
            type: 'text',
            label: 'Saleor Product Slug',
        },
        // محتوای غنی
        {
            name: 'richDescription',
            type: 'richText',
            label: 'توضیحات کامل',
        },
        {
            name: 'features',
            type: 'array',
            label: 'ویژگی‌ها',
            fields: [
                {
                    name: 'title',
                    type: 'text',
                    label: 'عنوان ویژگی',
                },
                {
                    name: 'value',
                    type: 'text',
                    label: 'مقدار',
                },
                {
                    name: 'icon',
                    type: 'text',
                    label: 'آیکون',
                },
            ],
        },
        {
            name: 'gallery',
            type: 'array',
            label: 'گالری تصاویر اضافی',
            fields: [
                {
                    name: 'image',
                    type: 'upload',
                    relationTo: 'media',
                    required: true,
                },
                {
                    name: 'caption',
                    type: 'text',
                    label: 'توضیح',
                },
            ],
        },
        // SEO
        {
            name: 'seo',
            type: 'group',
            label: 'تنظیمات SEO',
            fields: [
                {
                    name: 'metaTitle',
                    type: 'text',
                    label: 'Meta Title',
                },
                {
                    name: 'metaDescription',
                    type: 'textarea',
                    label: 'Meta Description',
                },
                {
                    name: 'ogImage',
                    type: 'upload',
                    relationTo: 'media',
                    label: 'Open Graph Image',
                },
                {
                    name: 'keywords',
                    type: 'text',
                    label: 'کلمات کلیدی (جداشده با کاما)',
                },
            ],
        },
    ],
}
