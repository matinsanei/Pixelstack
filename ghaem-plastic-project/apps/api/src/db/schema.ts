import { pgTable, serial, text, timestamp, boolean, uuid } from 'drizzle-orm/pg-core';

// تعریف جدول کاربران
export const users = pgTable('users', {
  id: serial('id').primaryKey(), // شناسه عددی خودکار
  uuid: uuid('uuid').defaultRandom().notNull(), // برای امنیت بیشتر در API
  
  // اطلاعات پایه
  email: text('email').notNull().unique(),
  password: text('password').notNull(), // هش شده
  firstName: text('first_name'),
  lastName: text('last_name'),
  
  // سطح دسترسی
  role: text('role').default('user').notNull(), // 'user' | 'admin' | 'editor'
  isActive: boolean('is_active').default(true),
  isVerified: boolean('is_verified').default(false),
  
  // فیلدهای زمان
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  
  // اتصال به سیستم‌های خارجی (مثلا آیدی یوزر توی Saleor یا Strapi)
  saleorId: text('saleor_id'), 
  strapiId: text('strapi_id'),
  
  // متادیتا (مثل سبد خرید موقت و...)
  metadata: text('metadata'), // می‌تونیم JSON ذخیره کنیم ولی فعلا text
});