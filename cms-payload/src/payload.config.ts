import sharp from 'sharp'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { s3Storage } from '@payloadcms/storage-s3'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import path from 'path'

// Collections
import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Posts } from './collections/Posts'
import { Categories } from './collections/Categories'
import { Products } from './collections/Products'
import { Banners } from './collections/Banners'
import { Menus } from './collections/Menus'
import { Tenants } from './collections/Tenants'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
    admin: {
        user: Users.slug,
        meta: {
            titleSuffix: '- PixelStack CMS',
            favicon: '/favicon.ico',
            ogImage: '/og-image.png',
        },
        importMap: {
            baseDir: path.resolve(dirname),
        },
        // نمایش گروه‌بندی در sidebar
        components: {},
    },

    // Collections
    collections: [
        // Platform-level (super-admin only)
        Tenants,
        Users,
        // Tenant-level (هر tenant فقط داده خود را می‌بیند)
        Media,
        Pages,
        Posts,
        Categories,
        Products,
        Banners,
        Menus,
    ],

    // Editor
    editor: lexicalEditor({}),

    // Secret key
    secret: process.env.PAYLOAD_SECRET || 'pixelstack-payload-secret-CHANGE-IN-PRODUCTION',

    // TypeScript
    typescript: {
        outputFile: path.resolve(dirname, 'payload-types.ts'),
    },

    // Database - PostgreSQL
    db: postgresAdapter({
        pool: {
            connectionString: process.env.DATABASE_URI
                || 'postgres://pixelstack:pixelstack_secure_password_2025@postgres-primary:5432/payload_cms_db',
        },
    }),

    plugins: [
        // ─── Multi-Tenant Plugin ─────────────────────────────────────────
        // این plugin باعث می‌شود هر کاربر فقط داده tenant خودش را ببیند
        multiTenantPlugin({
            // Collection که tenant‌ها را نگه می‌دارد
            tenantsCollectionSlug: 'tenants',
            // Collection‌هایی که باید tenant-aware باشند
            collections: {
                pages: {},
                posts: {},
                categories: {},
                products: {},
                banners: {},
                menus: {},
                media: {},
            },
            // فیلدی که در Users به Tenant اشاره می‌کند
            userHasTenantField: true,
            // کاربرانی که super-admin هستند به همه tenant‌ها دسترسی دارند
            tenantsArrayFieldName: 'tenants',
        }),

        // ─── S3 / MinIO Storage ──────────────────────────────────────────
        s3Storage({
            collections: {
                media: {
                    prefix: 'payload-uploads',
                    disableLocalStorage: true,
                },
            },
            bucket: process.env.S3_BUCKET || 'payload-uploads',
            config: {
                endpoint: process.env.S3_ENDPOINT || 'http://minio-lb:9000',
                credentials: {
                    accessKeyId: process.env.S3_ACCESS_KEY || 'minioadmin',
                    secretAccessKey: process.env.S3_SECRET_KEY || 'minio_secure_password_2025',
                },
                region: process.env.S3_REGION || 'us-east-1',
                forcePathStyle: true, // Required for MinIO
            },
        }),
    ],

    // Image processing
    sharp,

    // Email
    email: nodemailerAdapter({
        defaultFromAddress: process.env.EMAIL_FROM || 'cms@pixelstack.cloud',
        defaultFromName: 'PixelStack CMS',
        transportOptions: {
            host: process.env.SMTP_HOST || 'localhost',
            port: parseInt(process.env.SMTP_PORT || '587'),
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS,
            },
        },
    }),

    // CORS
    cors: (process.env.CORS_ORIGINS || 'http://localhost:3001,https://pixelstack.cloud')
        .split(',')
        .map((o) => o.trim()),

    // GraphQL
    graphQL: {
        schemaOutputFile: path.resolve(dirname, 'generated-schema.graphql'),
    },

    // Upload limits
    upload: {
        limits: {
            fileSize: 50_000_000, // 50MB
        },
    },
})
