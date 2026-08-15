/**
 * seed-roles — Idempotent seed for the RBAC `roles` + `user_roles` tables.
 *
 * Safe to run on every deploy / `docker compose up`. Never fails on an
 * already-seeded database; never drops or overwrites existing data.
 *
 * What it does:
 *   1. Creates the default system roles (admin, customer) and the UI preset
 *      roles (founder, cto, engineering-lead, designer, developer,
 *      product-manager, qa-engineer, viewer) with `INSERT ... ON CONFLICT DO NOTHING`.
 *   2. Backfills `user_roles` from the legacy `users.role` column
 *      (`INSERT ... ON CONFLICT DO NOTHING`) so no existing membership is lost.
 */

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import { roles, userRoles, users } from './schema.js';
import { sql } from 'drizzle-orm';

dotenv.config();

type SeedDb = ReturnType<typeof createSeedDb>;
function createSeedDb(targetPool: Pool) {
  return drizzle(targetPool);
}

// ─── default system + preset roles ─────────────────────────────────────────
const DEFAULT_ROLES = [
  {
    slug: 'admin',
    name: 'Admin',
    description: 'Administrator with full platform access.',
    color: '#f59e0b',
    icon: 'Crown',
    permissions: ['*'],
    isSystem: true,
    isDefault: false,
    priority: 1,
  },
  {
    slug: 'customer',
    name: 'Customer',
    description: 'Regular storefront customer.',
    color: '#3b82f6',
    icon: 'User',
    permissions: [],
    isSystem: true,
    isDefault: true,
    priority: 100,
  },
  {
    slug: 'founder',
    name: 'Founder',
    description: 'Organization founder with full system access. Cannot be modified or removed.',
    color: '#f59e0b',
    icon: 'Crown',
    permissions: ['*'],
    isSystem: true,
    isDefault: false,
    priority: 1,
  },
  {
    slug: 'cto',
    name: 'CTO',
    description: 'Chief Technology Officer. Full access to technical operations.',
    color: '#8b5cf6',
    icon: 'Star',
    permissions: ['*'],
    isSystem: true,
    isDefault: false,
    priority: 2,
  },
  {
    slug: 'engineering-lead',
    name: 'Engineering Lead',
    description: 'Leads engineering team. Manages projects and technical decisions.',
    color: '#3b82f6',
    icon: 'ShieldCheck',
    permissions: ['members.view', 'projects.view', 'projects.create', 'projects.edit', 'tasks.view', 'tasks.create', 'tasks.edit', 'tasks.assign', 'issues.view', 'issues.create', 'issues.edit'],
    isSystem: false,
    isDefault: false,
    priority: 3,
  },
  {
    slug: 'designer',
    name: 'Designer',
    description: 'Design team member. Access to design projects and creative workflows.',
    color: '#ec4899',
    icon: 'Palette',
    permissions: ['projects.view', 'projects.create', 'projects.edit', 'tasks.view', 'tasks.create', 'tasks.edit', 'issues.view', 'issues.create', 'comments.view', 'comments.create'],
    isSystem: false,
    isDefault: false,
    priority: 4,
  },
  {
    slug: 'developer',
    name: 'Developer',
    description: 'Development team member. Works on tasks and contributes to projects.',
    color: '#22c55e',
    icon: 'Shield',
    permissions: ['projects.view', 'projects.create', 'tasks.view', 'tasks.create', 'tasks.edit', 'issues.view', 'issues.create', 'issues.edit', 'comments.view', 'comments.create'],
    isSystem: false,
    isDefault: false,
    priority: 5,
  },
  {
    slug: 'product-manager',
    name: 'Product Manager',
    description: 'Oversees product roadmap and priorities.',
    color: '#06b6d4',
    icon: 'FileText',
    permissions: ['projects.view', 'projects.create', 'projects.edit', 'tasks.view', 'tasks.create', 'tasks.edit', 'tasks.assign', 'issues.view', 'issues.create', 'issues.edit', 'members.view', 'comments.view', 'comments.create', 'analytics.view'],
    isSystem: false,
    isDefault: false,
    priority: 6,
  },
  {
    slug: 'qa-engineer',
    name: 'QA Engineer',
    description: 'Quality assurance. Tests features and verifies fixes.',
    color: '#f97316',
    icon: 'ShieldAlert',
    permissions: ['projects.view', 'tasks.view', 'tasks.edit', 'issues.view', 'issues.create', 'issues.edit', 'comments.view', 'comments.create', 'analytics.view'],
    isSystem: false,
    isDefault: false,
    priority: 7,
  },
  {
    slug: 'viewer',
    name: 'Viewer',
    description: 'Read-only access. Can view projects, tasks, and discussions.',
    color: '#64748b',
    icon: 'Eye',
    permissions: ['projects.view', 'tasks.view', 'issues.view', 'comments.view', 'analytics.view'],
    isSystem: false,
    isDefault: false,
    priority: 8,
  },
];

export async function seedRoles(db: SeedDb): Promise<void> {
  console.log('▶  Seeding roles...');

  for (const r of DEFAULT_ROLES) {
    await db
      .insert(roles)
      .values({
        slug: r.slug,
        name: r.name,
        description: r.description,
        color: r.color,
        icon: r.icon,
        permissions: r.permissions,
        isSystem: r.isSystem,
        isDefault: r.isDefault,
        priority: r.priority,
      })
      .onConflictDoNothing({ target: roles.slug });
  }

  const all = await db.select({ slug: roles.slug, id: roles.id }).from(roles);
  console.log(`   ✅ ${all.length} roles ensured`);
}

export async function backfillUserRoles(db: SeedDb): Promise<void> {
  console.log('▶  Backfilling user_roles from legacy users.role...');

  const legacyUsers = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(
      sql`NOT EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = ${users.id})`,
    );

  const all = await db.select({ slug: roles.slug, id: roles.id }).from(roles);
  const roleBySlug = new Map(all.map((r) => [r.slug, r.id]));

  let inserted = 0;
  let skipped = 0;

  for (const u of legacyUsers) {
    const roleId = roleBySlug.get(u.role || 'customer');
    if (!roleId) {
      skipped += 1;
      continue;
    }
    await db
      .insert(userRoles)
      .values({ userId: u.id, roleId })
      .onConflictDoNothing({ target: [userRoles.userId, userRoles.roleId] });
    inserted += 1;
  }

  console.log(`   ✅ ${inserted} user-role links created, ${skipped} skipped (unknown role)`);
}

async function main(): Promise<void> {
  const pool = new Pool({
    connectionString: `postgres://${process.env.POSTGRES_USER || 'pixelstack'}:${process.env.POSTGRES_PASSWORD}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '5432'}/${process.env.POSTGRES_DB || 'pixelstack_db'}`,
  });
  const db = createSeedDb(pool);
  try {
    await seedRoles(db);
    await backfillUserRoles(db);
    console.log('\n✅ Roles seed complete.');
  } catch (err) {
    console.error('\n❌ Seed failed:', (err as Error).message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();