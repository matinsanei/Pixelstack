import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { s3Storage } from '@payloadcms/storage-s3'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import { buildConfig } from 'payload'
import { en } from '@payloadcms/translations/languages/en'
import { fa } from '@payloadcms/translations/languages/fa'
import { fileURLToPath } from 'url'
import path from 'path'
import sharp from 'sharp'

// Collections
import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { ProductPages } from './collections/ProductPages'
import { Posts } from './collections/Posts'
import { Authors } from './collections/Authors'
import { Categories } from './collections/Categories'
import { CategoryPages } from './collections/CategoryPages'
import { InformationPages } from './collections/InformationPages'
import { AnimatedBadges } from './collections/AnimatedBadges'
import { Products } from './collections/Products'
import { Banners } from './collections/Banners'
import { Menus } from './collections/Menus'
import { Tenants } from './collections/Tenants'
import { CategoryOverview } from './collections/CategoryOverview'

// Embedded operations views (admin-vip pages running inside /admin).
// Components resolve through the admin importMap (see admin/importMap.js).
import type { PayloadComponent } from 'payload'

const opsView = (key: string, path: `/${string}`): { Component: PayloadComponent; path: `/${string}` } => ({
    Component: `@/admin-views/views#${key}`,
    path,
})

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
    admin: {
        user: Users.slug,
        meta: {
            titleSuffix: '- PixelStack CMS',
        },
        importMap: {
            baseDir: path.resolve(dirname),
        },
        components: {
            views: {
                dashboard: {
                    Component: '@/admin-views/DashboardView#DashboardView',
                    path: '/dashboard',
                },                opsMembers: opsView('MembersView', '/ops/members'),
                opsOrders: opsView('OrdersView', '/ops/orders'),
                opsWhiteLabel: opsView('WhiteLabelView', '/ops/white-label'),
                opsComments: opsView('CommentsView', '/ops/comments'),
                opsTickets: opsView('TicketsView', '/ops/tickets'),
                opsCarts: opsView('CartsView', '/ops/carts'),
                opsSettings: opsView('SettingsView', '/ops/settings'),
                opsCatalog: opsView('CatalogView', '/ops/catalog'),
                opsMedia: opsView('MediaView', '/ops/media'),
                opsRoles: opsView('RolesView', '/ops/roles'),
                opsPrinters: opsView('PrintersView', '/ops/printers'),
                opsLogistics: opsView('LogisticsView', '/ops/logistics'),
                opsInventory: opsView('InventoryView', '/ops/inventory'),
                opsApiTest: opsView('ApiTestView', '/ops/api-test'),
                artemisHub: opsView('ArtemisHubView', '/artemis/hub'),
                artemisInstall: opsView('ArtemisInstallView', '/artemis/install'),
                artemisVault: opsView('ArtemisVaultView', '/artemis/vault'),
            },
        },
    },

    collections: [
        Tenants,
        Users,
        Media,
        Pages,
        ProductPages,
        Posts,
        Authors,
        Categories,
        CategoryPages,
        CategoryOverview,
        InformationPages,
        AnimatedBadges,
        Products,
        Banners,
        Menus,
    ],

    // ─── Admin UI languages (switchable from Account settings) ─────────
    i18n: {
        fallbackLanguage: 'en',
        supportedLanguages: { en, fa },
    },

    editor: lexicalEditor({}),

    secret: process.env.PAYLOAD_SECRET || 'pixelstack-payload-secret-CHANGE-IN-PRODUCTION',

    typescript: {
        outputFile: path.resolve(dirname, 'payload-types.ts'),
    },

    db: postgresAdapter({
        pool: {
            connectionString: process.env.DATABASE_URI
                || 'postgres://pixelstack:pixelstack_secure_password_2025@postgres-primary:5432/payload_cms_db',
        },
    }),

    plugins: [
        // ─── Multi-Tenant Plugin ─────────────────────────────────────────
        // Every shop-facing collection is tenant-scoped. Membership source is
        // the `tenants[]` array on users (see src/access/tenant.ts).
        multiTenantPlugin({
            // Slug of the tenants collection (default is 'tenants')
            tenantsSlug: 'tenants',
            // Add tenant field automatically to all these collections
            collections: {
                pages: {},
                'product-pages': {},
                posts: {},
                authors: {},
                categories: {},
                'category-pages': {},
                'category-overview': { isGlobal: true },
                'information-pages': {},
                'animated-badges': {},
                products: { customTenantField: true }, // we manage it manually
                banners: {},
                menus: {},
                media: {},
            },
            // Add tenants array field to Users automatically
            tenantsArrayField: {
                includeDefaultField: true,
            },
            // Super-admins bypass tenant filtering
            userHasAccessToAllTenants: (user: any) => user?.role === 'super-admin',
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
                forcePathStyle: true,
            },
        }),
    ],

    // Image processing
    sharp,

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

    cors: (process.env.CORS_ORIGINS || 'http://localhost:3001,https://pixelstack.cloud')
        .split(',')
        .map((o) => o.trim()),

    graphQL: {
        schemaOutputFile: path.resolve(dirname, 'generated-schema.graphql'),
    },

    upload: {
        limits: {
            fileSize: 50_000_000,
        },
    },
})
