'use client'

import React from 'react'

// Slim embedded replacement for admin-vip's router-aware Header.
// Navigation lives in the Payload sidebar, so this only renders context.
export function EmbeddedHeader({ title, subtitle }: { title?: string; subtitle?: string }) {
    if (!title && !subtitle) return null
    return (
        <div className="mb-4">
            {title && <h1 className="text-xl font-semibold text-white">{title}</h1>}
            {subtitle && <p className="mt-1 text-sm text-white/50">{subtitle}</p>}
        </div>
    )
}

export default EmbeddedHeader
