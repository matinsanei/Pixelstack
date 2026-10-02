// Idempotent seed for the Custom API preview service account.
// Usage (from platform/apps/payload-cms):
//   set -a; source .env; set +a
//   pnpm seed:preview-user
// Env: PAYLOAD_SERVICE_EMAIL / PAYLOAD_SERVICE_PASSWORD
import { getPayload } from 'payload'
import config from '../payload.config'

const email = process.env.PAYLOAD_SERVICE_EMAIL
const password = process.env.PAYLOAD_SERVICE_PASSWORD

if (!email || !password) {
    console.error('PAYLOAD_SERVICE_EMAIL/PASSWORD must be set')
    process.exit(1)
}

const payload = await getPayload({ config })

const existing = await payload.find({
    collection: 'users',
    where: { email: { equals: email } },
    overrideAccess: true,
})

if (existing.docs.length > 0) {
    console.log(`Service user already exists: ${email}`)
} else {
    await payload.create({
        collection: 'users',
        data: {
            email,
            password,
            name: 'Preview Service',
            role: 'super-admin',
        } as any,
        overrideAccess: true,
    })
    console.log(`Service user created: ${email}`)
}

await payload.db.destroy?.()
process.exit(0)
