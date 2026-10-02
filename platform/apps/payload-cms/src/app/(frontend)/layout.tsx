import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'PixelStack CMS',
    description: 'Enterprise Content Management System',
}

export default function FrontendLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <html lang="fa" dir="rtl">
            <body>{children}</body>
        </html>
    )
}
