import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core';

function uuid(): string {
  return crypto.randomUUID();
}

// ========================================
// AUTHENTICATION & USERS
// ========================================

export const users = sqliteTable('users', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  email: text('email').unique(),
  phone: text('phone').unique(),
  passwordHash: text('password_hash'),
  firstName: text('first_name'),
  lastName: text('last_name'),
  profileImage: text('profile_image'),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  isVerified: integer('is_verified', { mode: 'boolean' }).default(false),
  role: text('role').default('customer'),
  metadata: text('metadata').default('{}'),
  createdAt: text('created_at').default(new Date().toISOString()),
  updatedAt: text('updated_at').default(new Date().toISOString()),
  lastLogin: text('last_login'),
  saleorId: text('saleor_id'),
  strapiId: text('strapi_id'),
}, (table) => ({
  emailIdx: index('idx_users_email').on(table.email),
  phoneIdx: index('idx_users_phone').on(table.phone),
  roleIdx: index('idx_users_role').on(table.role),
}));

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  refreshToken: text('refresh_token').unique(),
  deviceInfo: text('device_info').default('{}'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  expiresAt: text('expires_at').notNull(),
  createdAt: text('created_at').default(new Date().toISOString()),
  lastActivity: text('last_activity').default(new Date().toISOString()),
}, (table) => ({
  userIdIdx: index('idx_sessions_user_id').on(table.userId),
  tokenIdx: index('idx_sessions_token').on(table.token),
}));

// ========================================
// ADDRESSES
// ========================================

export const addresses = sqliteTable('addresses', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: text('type').default('shipping'),
  isDefault: integer('is_default', { mode: 'boolean' }).default(false),
  label: text('label'),
  fullName: text('full_name'),
  phone: text('phone'),
  country: text('country'),
  province: text('province'),
  city: text('city'),
  district: text('district'),
  postalCode: text('postal_code'),
  addressLine1: text('address_line1'),
  addressLine2: text('address_line2'),
  latitude: real('latitude'),
  longitude: real('longitude'),
  notes: text('notes'),
  createdAt: text('created_at').default(new Date().toISOString()),
  updatedAt: text('updated_at').default(new Date().toISOString()),
}, (table) => ({
  userIdIdx: index('idx_addresses_user_id').on(table.userId),
}));

// ========================================
// WALLET
// ========================================

export const wallets = sqliteTable('wallets', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  userId: text('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  balance: text('balance').default('0'),
  lockedBalance: text('locked_balance').default('0'),
  currency: text('currency').default('IRR'),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdAt: text('created_at').default(new Date().toISOString()),
  updatedAt: text('updated_at').default(new Date().toISOString()),
});

export const walletTransactions = sqliteTable('wallet_transactions', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  walletId: text('wallet_id').notNull().references(() => wallets.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  category: text('category').notNull(),
  amount: text('amount').notNull(),
  balanceBefore: text('balance_before').notNull(),
  balanceAfter: text('balance_after').notNull(),
  status: text('status').default('pending'),
  description: text('description'),
  referenceId: text('reference_id'),
  metadata: text('metadata').default('{}'),
  createdAt: text('created_at').default(new Date().toISOString()),
  completedAt: text('completed_at'),
});

// ========================================
// ORDERS
// ========================================

export const orders = sqliteTable('orders', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  orderNumber: text('order_number').notNull().unique(),
  saleorOrderId: text('saleor_order_id'),
  status: text('status').default('pending'),
  paymentStatus: text('payment_status').default('unpaid'),
  shippingAddressId: text('shipping_address_id').references(() => addresses.id),
  billingAddressId: text('billing_address_id').references(() => addresses.id),
  subtotal: text('subtotal').default('0'),
  taxAmount: text('tax_amount').default('0'),
  shippingCost: text('shipping_cost').default('0'),
  discountAmount: text('discount_amount').default('0'),
  totalAmount: text('total_amount').default('0'),
  paidAmount: text('paid_amount').default('0'),
  currency: text('currency').default('IRR'),
  notes: text('notes'),
  trackingNumber: text('tracking_number'),
  estimatedDelivery: text('estimated_delivery'),
  deliveredAt: text('delivered_at'),
  cancelledAt: text('cancelled_at'),
  cancelReason: text('cancel_reason'),
  metadata: text('metadata').default('{}'),
  createdAt: text('created_at').default(new Date().toISOString()),
  updatedAt: text('updated_at').default(new Date().toISOString()),
});

export const orderItems = sqliteTable('order_items', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  orderId: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  productId: text('product_id'),
  variantId: text('variant_id'),
  productName: text('product_name'),
  variantName: text('variant_name'),
  sku: text('sku'),
  quantity: integer('quantity').notNull().default(1),
  unitPrice: text('unit_price').notNull(),
  totalPrice: text('total_price').notNull(),
  taxRate: text('tax_rate').default('0'),
  discountAmount: text('discount_amount').default('0'),
  metadata: text('metadata').default('{}'),
});

export const orderStatusHistory = sqliteTable('order_status_history', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  orderId: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  status: text('status').notNull(),
  comment: text('comment'),
  changedBy: text('changed_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: text('created_at').default(new Date().toISOString()),
});

// ========================================
// TICKETS
// ========================================

export const tickets = sqliteTable('tickets', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  assignedTo: text('assigned_to').references(() => users.id, { onDelete: 'set null' }),
  subject: text('subject').notNull(),
  description: text('description').notNull(),
  status: text('status').default('open'),
  priority: text('priority').default('medium'),
  category: text('category'),
  slaDeadline: text('sla_deadline'),
  resolvedAt: text('resolved_at'),
  closedAt: text('closed_at'),
  metadata: text('metadata').default('{}'),
  createdAt: text('created_at').default(new Date().toISOString()),
  updatedAt: text('updated_at').default(new Date().toISOString()),
});

export const ticketComments = sqliteTable('ticket_comments', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  ticketId: text('ticket_id').notNull().references(() => tickets.id, { onDelete: 'cascade' }),
  authorId: text('author_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  content: text('content').notNull(),
  isInternal: integer('is_internal', { mode: 'boolean' }).default(false),
  createdAt: text('created_at').default(new Date().toISOString()),
});

export const ticketAttachments = sqliteTable('ticket_attachments', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  ticketId: text('ticket_id').notNull().references(() => tickets.id, { onDelete: 'cascade' }),
  commentId: text('comment_id').references(() => ticketComments.id, { onDelete: 'set null' }),
  fileName: text('file_name').notNull(),
  fileUrl: text('file_url').notNull(),
  fileSize: integer('file_size'),
  mimeType: text('mime_type'),
  uploadedAt: text('uploaded_at').default(new Date().toISOString()),
});

// ========================================
// REVIEWS
// ========================================

export const reviews = sqliteTable('reviews', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  productId: text('product_id').notNull(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  authorName: text('author_name').notNull(),
  comment: text('comment').notNull(),
  rating: integer('rating').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  status: text('status').default('pending'),
  createdAt: text('created_at').default(new Date().toISOString()),
  updatedAt: text('updated_at').default(new Date().toISOString()),
});

// ========================================
// CARTS
// ========================================

export const carts = sqliteTable('carts', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  userId: text('user_id').unique().references(() => users.id, { onDelete: 'cascade' }),
  guestId: text('guest_id').unique(),
  items: text('items').default('[]').notNull(),
  lastActivity: text('last_activity').default(new Date().toISOString()),
  createdAt: text('created_at').default(new Date().toISOString()),
  updatedAt: text('updated_at').default(new Date().toISOString()),
});

// ========================================
// ANALYTICS
// ========================================

export const clickEvents = sqliteTable('click_events', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  elementId: text('element_id').notNull(),
  pageUrl: text('page_url').notNull(),
  eventType: text('event_type').notNull().default('click'),
  userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
  sessionId: text('session_id').notNull(),
  relativeX: real('relative_x'),
  relativeY: real('relative_y'),
  createdAt: text('created_at').default(new Date().toISOString()),
});

export const events = sqliteTable('events', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  sessionId: text('session_id').notNull(),
  userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
  eventType: text('event_type').notNull(),
  pageUrl: text('page_url').notNull(),
  payload: text('payload').default('{}'),
  timestamp: text('timestamp').default(new Date().toISOString()),
  createdAt: text('created_at').default(new Date().toISOString()),
});

export const productMetadata = sqliteTable('product_metadata', {
  id: text('id').primaryKey().$defaultFn(() => uuid()),
  saleorId: text('saleor_id').notNull().unique(),
  attributes: text('attributes').default('{}'),
  createdAt: text('created_at').default(new Date().toISOString()),
  updatedAt: text('updated_at').default(new Date().toISOString()),
});

// TypeScript types
export type CartItem = {
  variantId: string;
  quantity: number;
  addedAt: string;
};
