import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'

const nextConfig: NextConfig = {
    output: 'standalone',
    outputFileTracingRoot: path.join(__dirname, '../../'),
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: '*.pixelstack.cloud',
            },
            {
                protocol: 'http',
                hostname: 'minio-lb',
                port: '9000',
            },
        ],
    },
}

export default withPayload(nextConfig)
