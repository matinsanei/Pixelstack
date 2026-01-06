import { pgTable, serial, text, timestamp, boolean, uuid, varchar, jsonb, inet, index } from 'drizzle-orm/pg-core';

// ✅ جدول Users (جایگزین MongoDB) - بهینه شده برای 100k users
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).unique(), // Nullable for phone-only users
  phone: varchar('phone', { length: 20 }).unique(), // Nullable for email-only users
  passwordHash: varchar('password_hash', { length: 255 }), // Nullable for OAuth users
  firstName: varchar('first_name', { length: 100 }),
  lastName: varchar('last_name', { length: 100 }),
  profileImage: varchar('profile_image', { length: 500 }),
  isActive: boolean('is_active').default(true),
  isVerified: boolean('is_verified').default(false),
  role: varchar('role', { length: 50 }).default('customer'),
  metadata: jsonb('metadata').default({}), // JSON برای ذخیره preferences, settings
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  lastLogin: timestamp('last_login'),
  
  // اتصال به سیستم‌های خارجی (backward compatibility)
  saleorId: text('saleor_id'), 
  strapiId: text('strapi_id'),
}, (table) => {
  return {
    emailIdx: index('idx_users_email').on(table.email),
    phoneIdx: index('idx_users_phone').on(table.phone),
    createdAtIdx: index('idx_users_created_at').on(table.createdAt),
    roleIdx: index('idx_users_role').on(table.role),
  };
});

// ✅ جدول Sessions (جایگزین MongoDB sessions)
export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  token: varchar('token', { length: 500 }).notNull().unique(),
  refreshToken: varchar('refresh_token', { length: 500 }).unique(),
  deviceInfo: jsonb('device_info').default({}), // browser, OS, device type
  ipAddress: inet('ip_address'),
  userAgent: text('user_agent'),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  lastActivity: timestamp('last_activity').defaultNow(),
}, (table) => {
  return {
    userIdIdx: index('idx_sessions_user_id').on(table.userId),
    tokenIdx: index('idx_sessions_token').on(table.token),
    expiresAtIdx: index('idx_sessions_expires_at').on(table.expiresAt),
    lastActivityIdx: index('idx_sessions_last_activity').on(table.lastActivity),
  };
});