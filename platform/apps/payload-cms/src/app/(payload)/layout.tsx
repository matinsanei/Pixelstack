import config from '@payload-config'
import '@payloadcms/next/css'
import '@fontsource/vazirmatn/400.css'
import '@fontsource/vazirmatn/500.css'
import '@fontsource/vazirmatn/700.css'
import './custom.css'
// Scoped Tailwind for embedded admin-vip views (preflight off, utilities
// namespaced under #admin-vip-embed — no effect on Payload admin styles).
import '../../admin-views/tailwind.css'
import '../../artemis-views/styles/fonts.css'
import '../../artemis-views/styles/artemis-theme.css'
import type { ServerFunctionClient } from 'payload'
import { handleServerFunctions, RootLayout } from '@payloadcms/next/layouts'
import React from 'react'

import { importMap } from './admin/importMap.js'

type Args = {
    children: React.ReactNode
}

const serverFunction: ServerFunctionClient = async function (args) {
    'use server'
    return handleServerFunctions({
        ...args,
        config,
        importMap,
    })
}

const Layout = ({ children }: Args) => (
    <RootLayout config={config} importMap={importMap} serverFunction={serverFunction}>
        {children}
    </RootLayout>
)

export default Layout
