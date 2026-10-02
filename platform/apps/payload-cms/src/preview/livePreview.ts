// Shared Live Preview config for layout-bearing collections.
// The preview iframe loads the MAIN web storefront in draft mode —
// exactly like the Strapi flow:
//   web /api/preview?secret=..&url=/<slug>?cms=payload&collection=<slug>
//     → draftMode + cookies → /<slug> renders the Payload draft layout
//       via the Custom API Payload preview endpoint.
//
// Env (must match web + custom-api):
//   PREVIEW_FRONTEND_URL – public web URL (local: http://localhost:3001)
//   PREVIEW_SECRET       – shared preview secret
export const pageLivePreview = (collection: string) => ({
    url: ({ data }: { data: Record<string, unknown> }) => {
        const frontend = process.env.PREVIEW_FRONTEND_URL || 'http://localhost:3001'
        const secret = process.env.PREVIEW_SECRET || ''
        const slug = (data?.slug as string) || ''
        const inner = `/${slug}?cms=payload&collection=${collection}`
        return `${frontend}/api/preview?secret=${secret}&url=${encodeURIComponent(inner)}`
    },
    breakpoints: [
        {
            label: 'Mobile',
            name: 'mobile',
            width: 375,
            height: 667,
        },
        {
            label: 'Desktop',
            name: 'desktop',
            width: 1440,
            height: 900,
        },
    ],
})
