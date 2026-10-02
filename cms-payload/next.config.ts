import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
    output: 'standalone',
    // Allow images from MinIO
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
            {
                protocol: 'https',
                hostname: 'media.*',
            },
        ],
    },
}

export default withPayload(nextConfig)
