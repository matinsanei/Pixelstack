import { handleServerFunctions, RootLayout } from '@payloadcms/next/layouts'
import { importMap } from '../../importMap'
import config from '@payload-config'
import React from 'react'

type Args = {
    children: React.ReactNode
}

export default async function Layout({ children }: Args) {
    return RootLayout({
        config,
        children,
        importMap,
    })
}
