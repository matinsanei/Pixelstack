'use client'

import React from 'react'
import { Toaster } from 'react-hot-toast'

// Shell for Artemis screens embedded as Payload custom views.
// The Artemis runtime API is trusted-network (no login); the shell only
// provides the scoped Tailwind container + dark theme + toasts.
export function ArtemisShell({ children }: { children: React.ReactNode }) {
    return (
        <div id="admin-vip-embed" className="dark min-h-screen bg-zinc-950 text-white">
            <Toaster position="bottom-right" />
            {children}
        </div>
    )
}
