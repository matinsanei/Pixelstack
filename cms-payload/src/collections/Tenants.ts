import type { CollectionConfig } from 'payload'

/**
 * Tenants Collection - Multi-tenancy core
 * هر Tenant = یک فروشگاه/کلاینت جداگانه
 * مالک هر فروشگاه فقط به داده‌های خودش دسترسی دارد
 */
export const Tenants: CollectionConfig = {
    slug: 'tenants',
    admin: {
        useAsTitle: 'name',
        defaultColumns: ['name', 'domain', 'plan', 'isActive'],
        // فقط super-admin می‌تواند tenants را مدیریت کند
        group: 'مدیریت پلتفرم',
    },
    // فقط super-admin به این collection دسترسی دارد
    access: {
        read: ({ req: { user } }) => {
            if (user?.role === 'super-admin') return true
            // کاربران عادی فقط tenant خودشان را می‌بینند
            return {
                id: {
                    equals: user?.tenant,
                },
            }
        },
        create: ({ req: { user } }) => user?.role === 'super-admin',
        update: ({ req: { user } }) => user?.role === 'super-admin',
        delete: ({ req: { user } }) => user?.role === 'super-admin',
    },
    fields: [
        // اطلاعات پایه فروشگاه
        {
            name: 'name',
            type: 'text',
            label: 'نام فروشگاه',
            required: true,
        },
        {
            name: 'slug',
            type: 'text',
            label: 'شناسه یکتا (Slug)',
            required: true,
            unique: true,
            admin: {
                description: 'شناسه یکتا برای URL مثال: my-shop',
            },
        },
        {
            name: 'domain',
            type: 'text',
            label: 'دامنه اختصاصی',
            admin: {
                description: 'مثال: myshop.com (اختیاری)',
            },
        },
        // پلن سرویس
        {
            name: 'plan',
            type: 'select',
            label: 'پلن سرویس',
            options: [
                { label: 'رایگان (Free)', value: 'free' },
                { label: 'استارتاپ (Startup)', value: 'startup' },
                { label: 'حرفه‌ای (Pro)', value: 'pro' },
                { label: 'سازمانی (Enterprise)', value: 'enterprise' },
            ],
            defaultValue: 'startup',
            required: true,
        },
        {
            name: 'isActive',
            type: 'checkbox',
            label: 'فعال',
            defaultValue: true,
        },
        // اطلاعات صاحب فروشگاه
        {
            name: 'ownerInfo',
            type: 'group',
            label: 'اطلاعات صاحب فروشگاه',
            fields: [
                {
                    name: 'companyName',
                    type: 'text',
                    label: 'نام شرکت',
                },
                {
                    name: 'phone',
                    type: 'text',
                    label: 'شماره تماس',
                },
                {
                    name: 'email',
                    type: 'email',
                    label: 'ایمیل',
                },
                {
                    name: 'address',
                    type: 'textarea',
                    label: 'آدرس',
                },
            ],
        },
        // تنظیمات برندینگ
        {
            name: 'branding',
            type: 'group',
            label: 'برندینگ',
            fields: [
                {
                    name: 'logo',
                    type: 'upload',
                    label: 'لوگو',
                    relationTo: 'media',
                },
                {
                    name: 'favicon',
                    type: 'upload',
                    label: 'Favicon',
                    relationTo: 'media',
                },
                {
                    name: 'primaryColor',
                    type: 'text',
                    label: 'رنگ اصلی',
                    defaultValue: '#3B82F6',
                },
            ],
        },
        // تنظیمات Saleor
        {
            name: 'saleorConfig',
            type: 'group',
            label: 'تنظیمات Saleor',
            admin: {
                description: 'اتصال به Saleor channel برای این فروشگاه',
            },
            fields: [
                {
                    name: 'channelSlug',
                    type: 'text',
                    label: 'Saleor Channel Slug',
                    admin: {
                        description: 'شناسه کانال Saleor برای این فروشگاه',
                    },
                },
                {
                    name: 'apiToken',
                    type: 'text',
                    label: 'Saleor API Token',
                    admin: {
                        description: 'توکن دسترسی به Saleor API',
                    },
                },
            ],
        },
        // محدودیت‌ها
        {
            name: 'limits',
            type: 'group',
            label: 'محدودیت‌های پلن',
            fields: [
                {
                    name: 'maxProducts',
                    type: 'number',
                    label: 'حداکثر تعداد محصولات',
                    defaultValue: 1000,
                },
                {
                    name: 'maxMediaSize',
                    type: 'number',
                    label: 'حداکثر فضای رسانه (MB)',
                    defaultValue: 1024,
                },
                {
                    name: 'maxUsers',
                    type: 'number',
                    label: 'حداکثر تعداد کاربران',
                    defaultValue: 5,
                },
            ],
        },
        {
            name: 'createdAt',
            type: 'date',
            label: 'تاریخ ایجاد',
            admin: {
                readOnly: true,
            },
        },
    ],
}
