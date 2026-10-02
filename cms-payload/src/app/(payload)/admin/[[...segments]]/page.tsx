import { handleServerFunctions, RootPage } from '@payloadcms/next/views'
import { importMap } from '../importMap'
import config from '@payload-config'

type Args = {
    params: Promise<{
        segments: string[]
    }>
    searchParams: Promise<{
        [key: string]: string | string[]
    }>
}

// This is the Payload admin panel route
export default async function Page({ params, searchParams }: Args) {
    const resolvedParams = await params
    const resolvedSearchParams = await searchParams
    return RootPage({
        config,
        params: resolvedParams,
        searchParams: resolvedSearchParams,
        importMap,
    })
}

export async function generateStaticParams() {
    return []
}
