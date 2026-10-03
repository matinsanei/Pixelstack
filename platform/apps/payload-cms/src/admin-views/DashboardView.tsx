'use client'

import React, { useEffect, useState } from 'react'
import { FileText, Image, Package, PenLine, Store, Users } from 'lucide-react'
import { useTranslation } from '@payloadcms/ui'

type Stat = { key: string; en: string; fa: string; href: string; api: string; icon: React.ReactNode }

const STATS: Stat[] = [
    { key: 'pages', en: 'Pages', fa: 'صفحات', href: '/admin/collections/pages', api: '/api/pages?limit=0', icon: <FileText size={26} /> },
    { key: 'products', en: 'Products', fa: 'محصولات', href: '/admin/collections/products', api: '/api/products?limit=0', icon: <Package size={26} /> },
    { key: 'posts', en: 'Posts', fa: 'نوشته‌ها', href: '/admin/collections/posts', api: '/api/posts?limit=0', icon: <PenLine size={26} /> },
    { key: 'media', en: 'Media', fa: 'رسانه‌ها', href: '/admin/collections/media', api: '/api/media?limit=0', icon: <Image size={26} /> },
    { key: 'tenants', en: 'Tenants', fa: 'فروشگاه‌ها', href: '/admin/collections/tenants', api: '/api/tenants?limit=0', icon: <Store size={26} /> },
    { key: 'users', en: 'Users', fa: 'کاربران', href: '/admin/collections/users', api: '/api/users?limit=0', icon: <Users size={26} /> },
]

const OPS_LINKS = [
    { en: 'Orders', fa: 'سفارش‌ها', href: '/admin/ops/orders' },
    { en: 'Members', fa: 'اعضا', href: '/admin/ops/members' },
    { en: 'Inventory', fa: 'موجودی', href: '/admin/ops/inventory' },
    { en: 'White Label', fa: 'وایت‌لیبل', href: '/admin/ops/white-label' },
    { en: 'Artemis Plugins', fa: 'پلاگین‌های آرتیمس', href: '/admin/artemis/hub' },
    { en: 'Component Vault', fa: 'وال کامپوننت', href: '/admin/artemis/vault' },
]

async function fetchCount(api: string): Promise<number | null> {
    try {
        const res = await fetch(api, { credentials: 'include' })
        if (!res.ok) return null
        const data = await res.json()
        return typeof data?.totalDocs === 'number' ? data.totalDocs : null
    } catch {
        return null
    }
}

export function DashboardView() {
    const { i18n } = useTranslation()
    const fa = i18n.language === 'fa'
    const [counts, setCounts] = useState<Record<string, number | null>>({})
    const [recent, setRecent] = useState<any[]>([])

    useEffect(() => {
        let live = true
        ;(async () => {
            const entries = await Promise.all(STATS.map(async (s) => [s.key, await fetchCount(s.api)] as const))
            if (live) setCounts(Object.fromEntries(entries))
            try {
                const res = await fetch('/api/pages?limit=5&sort=-updatedAt', { credentials: 'include' })
                if (res.ok) {
                    const data = await res.json()
                    if (live) setRecent(data?.docs || [])
                }
            } catch {
                /* ignore */
            }
        })()
        return () => {
            live = false
        }
    }, [])

    return (
        <div style={{ padding: 24, maxWidth: 1100 }}>
            <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>
                {fa ? 'نمای کلی فروشگاه' : 'Store Overview'}
            </h1>
            <p style={{ opacity: 0.6, marginBottom: 20 }}>
                {fa ? 'وضعیت محتوا و دسترسی سریع' : 'Content at a glance and quick actions'}
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12, marginBottom: 24 }}>
                {STATS.map((s) =>
                    counts[s.key] === null ? null : (
                        <a
                            key={s.key}
                            href={s.href}
                            style={{
                                border: '1px solid var(--theme-elevation-100)',
                                borderRadius: 10,
                                padding: 16,
                                textDecoration: 'none',
                                color: 'inherit',
                                background: 'var(--theme-elevation-0)',
                            }}
                        >
                            <div>{s.icon}</div>
                            <div style={{ fontSize: 28, fontWeight: 700 }}>
                                {counts[s.key] ?? '…'}
                            </div>
                            <div style={{ opacity: 0.65 }}>{fa ? s.fa : s.en}</div>
                        </a>
                    ),
                )}
            </div>

            <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 10 }}>
                {fa ? 'دسترسی سریع' : 'Quick actions'}
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 24 }}>
                {OPS_LINKS.map((l) => (
                    <a
                        key={l.href}
                        href={l.href}
                        style={{
                            border: '1px solid var(--theme-elevation-150)',
                            borderRadius: 999,
                            padding: '8px 16px',
                            textDecoration: 'none',
                            color: 'inherit',
                            background: 'var(--theme-elevation-50)',
                        }}
                    >
                        {fa ? l.fa : l.en}
                    </a>
                ))}
            </div>

            {recent.length > 0 && (
                <>
                    <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 10 }}>
                        {fa ? 'آخرین صفحه‌ها' : 'Recently updated pages'}
                    </h2>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                        {recent.map((d: any) => (
                            <li key={d.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--theme-elevation-100)' }}>
                                <a href={`/admin/collections/pages/${d.id}`} style={{ color: 'inherit' }}>
                                    <span dir="auto">{d.title || d.slug || `#${d.id}`}</span>
                                </a>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    )
}
