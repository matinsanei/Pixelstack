import { pgTable, serial, text, timestamp, boolean, uuid, varchar, jsonb, inet, index, doublePrecision, integer } from 'drizzle-orm/pg-core';

// ========================================
// 🔐 AUTHENTICATION & USERS
// ========================================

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

// ========================================
// 📦 PRODUCT METADATA
// ========================================

// ✅ جدول Product Metadata (جایگزین MongoDB ProductMetadata)
export const productMetadata = pgTable('product_metadata', {
  id: uuid('id').primaryKey().defaultRandom(),
  saleorId: varchar('saleor_id', { length: 255 }).notNull().unique(),
  attributes: jsonb('attributes').default({}), // JSON برای attributes انعطاف‌پذیر
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => {
  return {
    saleorIdIdx: index('idx_product_metadata_saleor_id').on(table.saleorId),
  };
});

// ========================================
// 📊 ANALYTICS & EVENTS (برای ClickHouse بهتره ولی فعلا در PostgreSQL)
// ========================================

// ✅ جدول Events (جایگزین MongoDB Event)
export const events = pgTable('events', {
  id: uuid('id').primaryKey().defaultRandom(),
  sessionId: varchar('session_id', { length: 255 }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  eventType: varchar('event_type', { length: 50 }).notNull(), // 'click', 'page_view', 'scroll_depth', 'form_submission'
  pageUrl: text('page_url').notNull(),
  payload: jsonb('payload').default({}), // داده‌های اضافی
  timestamp: timestamp('timestamp').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => {
  return {
    sessionIdIdx: index('idx_events_session_id').on(table.sessionId),
    userIdIdx: index('idx_events_user_id').on(table.userId),
    eventTypeIdx: index('idx_events_event_type').on(table.eventType),
    pageUrlIdx: index('idx_events_page_url').on(table.pageUrl),
    timestampIdx: index('idx_events_timestamp').on(table.timestamp),
    // Composite index برای queries رایج
    compositeIdx: index('idx_events_composite').on(table.sessionId, table.eventType, table.pageUrl, table.timestamp),
  };
});

// ✅ جدول Click Events (جایگزین MongoDB ClickEvent)
export const clickEvents = pgTable('click_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  elementId: varchar('element_id', { length: 500 }).notNull(),
  pageUrl: text('page_url').notNull(),
  eventType: varchar('event_type', { length: 50 }).notNull().default('click'),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  sessionId: varchar('session_id', { length: 255 }).notNull(),
  relativeX: doublePrecision('relative_x'),
  relativeY: doublePrecision('relative_y'),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => {
  return {
    elementIdIdx: index('idx_click_events_element_id').on(table.elementId),
    pageUrlIdx: index('idx_click_events_page_url').on(table.pageUrl),
    userIdIdx: index('idx_click_events_user_id').on(table.userId),
    sessionIdIdx: index('idx_click_events_session_id').on(table.sessionId),
    // Composite index برای جستجوی سریع‌تر
    compositeIdx: index('idx_click_events_composite').on(table.pageUrl, table.elementId),
  };
});