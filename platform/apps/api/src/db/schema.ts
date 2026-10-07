import {
  pgTable,
  serial,
  text,
  timestamp,
  boolean,
  uuid,
  varchar,
  jsonb,
  inet,
  index,
  unique,
  uniqueIndex,
  doublePrecision,
  integer,
  decimal,
  pgEnum,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
void serial;
// ========================================
// 🏢 MULTI-TENANCY (Phase 1 — shared schema + RLS)
// Owning shop of every domain row. 'default' = the original single shop.
// Enforced in Postgres by the tenant_isolation RLS policy (see drizzle
// migration) with app.current_shop set per transaction (SET LOCAL).
// Spread ...tenantColumns right after the id column of each domain table.
// Platform-wide tables (payment_gateways, app_settings, roles) stay global.
// ========================================
const tenantColumns = {
  shopId: varchar("shop_id", { length: 64 }).notNull().default("default"),
};
// ========================================
// 🔐 AUTHENTICATION & USERS
// ========================================

// ✅ جدول Users (جایگزین MongoDB) - بهینه شده برای 100k users
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    // Per-shop identity (migration 0027): the same email/phone may exist on
    // MULTIPLE shops as separate rows. Uniqueness is (shop_id, email) and
    // (shop_id, phone) — never global. All auth lookups MUST scope by shop.
    email: varchar("email", { length: 255 }), // Nullable for phone-only users
    phone: varchar("phone", { length: 20 }), // Nullable for email-only users
    passwordHash: varchar("password_hash", { length: 255 }), // Nullable for OAuth users
    firstName: varchar("first_name", { length: 100 }),
    lastName: varchar("last_name", { length: 100 }),
    profileImage: varchar("profile_image", { length: 500 }),
    isActive: boolean("is_active").default(true),
    isVerified: boolean("is_verified").default(false),
    role: varchar("role", { length: 50 }).default("customer"),
    metadata: jsonb("metadata").default({}), // JSON برای ذخیره preferences, settings
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
    lastLogin: timestamp("last_login"),

    // اتصال به سیستم‌های خارجی (backward compatibility)
    saleorId: text("saleor_id"),
    saleorConnected: boolean("saleor_connected").default(false),
    strapiId: text("strapi_id"),
  },
  (table) => {
    return {
      emailIdx: index("idx_users_email").on(table.email),
      phoneIdx: index("idx_users_phone").on(table.phone),
      createdAtIdx: index("idx_users_created_at").on(table.createdAt),
      roleIdx: index("idx_users_role").on(table.role),
      shopIdIdx: index("idx_users_shop_id").on(table.shopId),
      // Per-shop identity (migration 0027). NULL emails/phones never
      // collide (Postgres UNIQUE treats NULLs as distinct).
      shopEmailUnique: unique("users_shop_email_unique").on(
        table.shopId,
        table.email,
      ),
      shopPhoneUnique: unique("users_shop_phone_unique").on(
        table.shopId,
        table.phone,
      ),
    };
  },
);

// ✅ جدول Sessions (جایگزین MongoDB sessions)
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: varchar("token", { length: 500 }).notNull().unique(),
    refreshToken: varchar("refresh_token", { length: 500 }).unique(),
    deviceInfo: jsonb("device_info").default({}), // browser, OS, device type
    ipAddress: inet("ip_address"),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow(),
    lastActivity: timestamp("last_activity").defaultNow(),
  },
  (table) => {
    return {
      userIdIdx: index("idx_sessions_user_id").on(table.userId),
      tokenIdx: index("idx_sessions_token").on(table.token),
      expiresAtIdx: index("idx_sessions_expires_at").on(table.expiresAt),
      lastActivityIdx: index("idx_sessions_last_activity").on(
        table.lastActivity,
      ),
      shopIdIdx: index("idx_sessions_shop_id").on(table.shopId),
    };
  },
);

// ========================================
// 📦 PRODUCT METADATA
// ========================================

// ✅ جدول Product Metadata (جایگزین MongoDB ProductMetadata)
export const productMetadata = pgTable(
  "product_metadata",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    saleorId: varchar("saleor_id", { length: 255 }).notNull().unique(),
    attributes: jsonb("attributes").default({}), // JSON برای attributes انعطاف‌پذیر
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => {
    return {
      saleorIdIdx: index("idx_product_metadata_saleor_id").on(table.saleorId),
      shopIdIdx: index("idx_product_metadata_shop_id").on(table.shopId),
    };
  },
);

// ========================================
// 📊 ANALYTICS & EVENTS (برای ClickHouse بهتره ولی فعلا در PostgreSQL)
// ========================================

// ✅ جدول Events (جایگزین MongoDB Event)
export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    sessionId: varchar("session_id", { length: 255 }).notNull(),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    eventType: varchar("event_type", { length: 50 }).notNull(), // 'click', 'page_view', 'scroll_depth', 'form_submission'
    pageUrl: text("page_url").notNull(),
    payload: jsonb("payload").default({}), // داده‌های اضافی
    timestamp: timestamp("timestamp").defaultNow(),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => {
    return {
      sessionIdIdx: index("idx_events_session_id").on(table.sessionId),
      userIdIdx: index("idx_events_user_id").on(table.userId),
      eventTypeIdx: index("idx_events_event_type").on(table.eventType),
      pageUrlIdx: index("idx_events_page_url").on(table.pageUrl),
      timestampIdx: index("idx_events_timestamp").on(table.timestamp),
      // Composite index برای queries رایج
      compositeIdx: index("idx_events_composite").on(
        table.sessionId,
        table.eventType,
        table.pageUrl,
        table.timestamp,
      ),
      shopIdIdx: index("idx_events_shop_id").on(table.shopId),
    };
  },
);

// ✅ جدول Click Events (جایگزین MongoDB ClickEvent)
export const clickEvents = pgTable(
  "click_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    elementId: varchar("element_id", { length: 500 }).notNull(),
    pageUrl: text("page_url").notNull(),
    eventType: varchar("event_type", { length: 50 }).notNull().default("click"),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    sessionId: varchar("session_id", { length: 255 }).notNull(),
    relativeX: doublePrecision("relative_x"),
    relativeY: doublePrecision("relative_y"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => {
    return {
      elementIdIdx: index("idx_click_events_element_id").on(table.elementId),
      pageUrlIdx: index("idx_click_events_page_url").on(table.pageUrl),
      userIdIdx: index("idx_click_events_user_id").on(table.userId),
      sessionIdIdx: index("idx_click_events_session_id").on(table.sessionId),
      // Composite index برای جستجوی سریع‌تر
      compositeIdx: index("idx_click_events_composite").on(
        table.pageUrl,
        table.elementId,
      ),
      shopIdIdx: index("idx_click_events_shop_id").on(table.shopId),
    };
  },
);
// ========================================
// 📍 ADDRESSES
// ========================================

export const addressTypeEnum = pgEnum("address_type", [
  "billing",
  "shipping",
  "both",
]);

export const addresses = pgTable(
  "addresses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: addressTypeEnum("type").default("shipping"),
    isDefault: boolean("is_default").default(false),
    label: varchar("label", { length: 100 }),
    fullName: varchar("full_name", { length: 200 }),
    firstName: varchar("first_name", { length: 100 }),
    lastName: varchar("last_name", { length: 100 }),
    phone: varchar("phone", { length: 20 }),
    country: varchar("country", { length: 100 }),
    province: varchar("province", { length: 100 }),
    city: varchar("city", { length: 100 }),
    district: varchar("district", { length: 100 }),
    postalCode: varchar("postal_code", { length: 20 }),
    addressLine1: text("address_line1"),
    addressLine2: text("address_line2"),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    userIdIdx: index("idx_addresses_user_id").on(table.userId),
    typeIdx: index("idx_addresses_type").on(table.type),
    isDefaultIdx: index("idx_addresses_is_default").on(table.isDefault),
    shopIdIdx: index("idx_addresses_shop_id").on(table.shopId),
  }),
);

// ========================================
// 💰 WALLET
// ========================================

export const wallets = pgTable(
  "wallets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    balance: decimal("balance", { precision: 15, scale: 2 }).default("0"),
    lockedBalance: decimal("locked_balance", {
      precision: 15,
      scale: 2,
    }).default("0"),
    currency: varchar("currency", { length: 3 }).default("IRR"),
    isActive: boolean("is_active").default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    userIdIdx: index("idx_wallets_user_id").on(table.userId),
    shopIdIdx: index("idx_wallets_shop_id").on(table.shopId),
  }),
);

export const walletTransactionTypeEnum = pgEnum("wallet_transaction_type", [
  "credit",
  "debit",
]);
export const walletTransactionCategoryEnum = pgEnum(
  "wallet_transaction_category",
  ["purchase", "refund", "reward", "withdrawal", "deposit"],
);
export const walletTransactionStatusEnum = pgEnum("wallet_transaction_status", [
  "pending",
  "completed",
  "failed",
  "reversed",
]);

export const walletTransactions = pgTable(
  "wallet_transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    walletId: uuid("wallet_id")
      .notNull()
      .references(() => wallets.id, { onDelete: "cascade" }),
    type: walletTransactionTypeEnum("type").notNull(),
    category: walletTransactionCategoryEnum("category").notNull(),
    amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
    balanceBefore: decimal("balance_before", {
      precision: 15,
      scale: 2,
    }).notNull(),
    balanceAfter: decimal("balance_after", {
      precision: 15,
      scale: 2,
    }).notNull(),
    status: walletTransactionStatusEnum("status").default("pending"),
    description: text("description"),
    referenceId: varchar("reference_id", { length: 255 }),
    metadata: jsonb("metadata").default({}),
    createdAt: timestamp("created_at").defaultNow(),
    completedAt: timestamp("completed_at"),
  },
  (table) => ({
    walletIdIdx: index("idx_wallet_transactions_wallet_id").on(table.walletId),
    statusIdx: index("idx_wallet_transactions_status").on(table.status),
    createdAtIdx: index("idx_wallet_transactions_created_at").on(
      table.createdAt,
    ),
    shopIdIdx: index("idx_wallet_transactions_shop_id").on(table.shopId),
  }),
);

// ========================================
// 🛒 ORDERS
// ========================================

export const orderStatusEnum = pgEnum("order_status", [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
]);
export const paymentStatusEnum = pgEnum("payment_status", [
  "unpaid",
  "paid",
  "partially_paid",
  "refunded",
  "paid_but_saleor_failed",
]);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Nullable: guest orders have no authenticated user_id.
    // Token-expired sessions also produce null userId at checkout time.
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" }),
    orderNumber: varchar("order_number", { length: 50 }).notNull().unique(),
    // Fleet: owning shop (resolves engine/DB/secrets). Defaults to the
    // single-shop id; background jobs set it explicitly per row.
    shopId: varchar("shop_id", { length: 64 }).notNull().default("default"),
    clientReferenceId: varchar("client_reference_id", { length: 100 }).unique(),
    saleorOrderId: varchar("saleor_order_id", { length: 255 }),
    saleorCheckoutId: varchar("saleor_checkout_id", { length: 255 }),
    status: orderStatusEnum("status").default("pending"),
    paymentStatus: paymentStatusEnum("payment_status").default("unpaid"),
    shippingAddressId: uuid("shipping_address_id").references(
      () => addresses.id,
    ),
    billingAddressId: uuid("billing_address_id").references(() => addresses.id),
    subtotal: decimal("subtotal", { precision: 15, scale: 2 }).default("0"),
    taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).default("0"),
    shippingCost: decimal("shipping_cost", { precision: 15, scale: 2 }).default(
      "0",
    ),
    discountAmount: decimal("discount_amount", {
      precision: 15,
      scale: 2,
    }).default("0"),
    // Saleor voucher/promo code that generated the discount (audit trail)
    voucherCode: varchar("voucher_code", { length: 100 }),
    totalAmount: decimal("total_amount", { precision: 15, scale: 2 }).default(
      "0",
    ),
    paidAmount: decimal("paid_amount", { precision: 15, scale: 2 }).default(
      "0",
    ),
    currency: varchar("currency", { length: 3 }).default("IRR"),
    notes: text("notes"),
    trackingNumber: varchar("tracking_number", { length: 255 }),
    estimatedDelivery: timestamp("estimated_delivery"),
    deliveredAt: timestamp("delivered_at"),
    cancelledAt: timestamp("cancelled_at"),
    cancelReason: text("cancel_reason"),
    printStatus: varchar("print_status", { length: 20 }).default("pending"),
    printedAt: timestamp("printed_at"),
    metadata: jsonb("metadata").default({}),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    userIdIdx: index("idx_orders_user_id").on(table.userId),
    statusIdx: index("idx_orders_status").on(table.status),
    orderNumberIdx: index("idx_orders_order_number").on(table.orderNumber),
    createdAtIdx: index("idx_orders_created_at").on(table.createdAt),
    printStatusIdx: index("idx_orders_print_status").on(table.printStatus),
    shopIdIdx: index("idx_orders_shop_id").on(table.shopId),
  }),
);

// ========================================
// 🖨️ PRINTER AGENTS (Local Print Agent)
// ========================================

export const printerAgents = pgTable(
  "printer_agents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    name: varchar("name", { length: 100 }).notNull(),
    token: text("token").notNull().unique(),
    printerName: varchar("printer_name", { length: 200 }),
    printers: jsonb("printers").default([]),
    status: varchar("status", { length: 20 }).default("offline"),
    lastHealthAt: timestamp("last_health_at"),
    lastSeenIp: varchar("last_seen_ip", { length: 64 }),
    testRequestedAt: timestamp("test_requested_at"),
    testAckAt: timestamp("test_ack_at"),
    createdAt: timestamp("created_at").defaultNow(),
    revokedAt: timestamp("revoked_at"),
  },
  (table) => ({
    tokenIdx: index("idx_printer_agents_token").on(table.token),
    shopIdIdx: index("idx_printer_agents_shop_id").on(table.shopId),
  }),
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: varchar("product_id", { length: 255 }),
    variantId: varchar("variant_id", { length: 255 }),
    productName: varchar("product_name", { length: 255 }),
    variantName: varchar("variant_name", { length: 255 }),
    sku: varchar("sku", { length: 100 }),
    quantity: integer("quantity").notNull().default(1),
    unitPrice: decimal("unit_price", { precision: 15, scale: 2 }).notNull(),
    totalPrice: decimal("total_price", { precision: 15, scale: 2 }).notNull(),
    taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0"),
    discountAmount: decimal("discount_amount", {
      precision: 15,
      scale: 2,
    }).default("0"),
    metadata: jsonb("metadata").default({}),
  },
  (table) => ({
    orderIdIdx: index("idx_order_items_order_id").on(table.orderId),
    shopIdIdx: index("idx_order_items_shop_id").on(table.shopId),
  }),
);

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 50 }).notNull(),
    comment: text("comment"),
    changedBy: uuid("changed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => ({
    orderIdIdx: index("idx_order_status_history_order_id").on(table.orderId),
    shopIdIdx: index("idx_order_status_history_shop_id").on(table.shopId),
  }),
);

// ========================================
// 🎫 TICKETS
// ========================================

export const ticketStatusEnum = pgEnum("ticket_status", [
  "open",
  "in_progress",
  "resolved",
  "closed",
]);
export const ticketPriorityEnum = pgEnum("ticket_priority", [
  "low",
  "medium",
  "high",
  "urgent",
]);

export const tickets = pgTable(
  "tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assignedTo: uuid("assigned_to").references(() => users.id, {
      onDelete: "set null",
    }),
    subject: varchar("subject", { length: 255 }).notNull(),
    description: text("description").notNull(),
    status: ticketStatusEnum("status").default("open"),
    priority: ticketPriorityEnum("priority").default("medium"),
    category: varchar("category", { length: 100 }),
    slaDeadline: timestamp("sla_deadline"),
    resolvedAt: timestamp("resolved_at"),
    closedAt: timestamp("closed_at"),
    metadata: jsonb("metadata").default({}),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    userIdIdx: index("idx_tickets_user_id").on(table.userId),
    statusIdx: index("idx_tickets_status").on(table.status),
    priorityIdx: index("idx_tickets_priority").on(table.priority),
    assignedToIdx: index("idx_tickets_assigned_to").on(table.assignedTo),
    createdAtIdx: index("idx_tickets_created_at").on(table.createdAt),
    shopIdIdx: index("idx_tickets_shop_id").on(table.shopId),
  }),
);

export const ticketComments = pgTable(
  "ticket_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    isInternal: boolean("is_internal").default(false),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => ({
    ticketIdIdx: index("idx_ticket_comments_ticket_id").on(table.ticketId),
    authorIdIdx: index("idx_ticket_comments_author_id").on(table.authorId),
    shopIdIdx: index("idx_ticket_comments_shop_id").on(table.shopId),
  }),
);

export const ticketAttachments = pgTable(
  "ticket_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    commentId: uuid("comment_id").references(() => ticketComments.id, {
      onDelete: "set null",
    }),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    fileUrl: varchar("file_url", { length: 500 }).notNull(),
    fileSize: integer("file_size"),
    mimeType: varchar("mime_type", { length: 100 }),
    uploadedAt: timestamp("uploaded_at").defaultNow(),
  },
  (table) => ({
    ticketIdIdx: index("idx_ticket_attachments_ticket_id").on(table.ticketId),
    shopIdIdx: index("idx_ticket_attachments_shop_id").on(table.shopId),
  }),
);

// ========================================
// ========================================
// ⭐ CATALOG ITEMS (Saleor-free showcase for catalog-mode shops)
// One row per item per shop; images are URL lists (MinIO or external).
// Names/descriptions are per-locale maps: { fa: "...", en: "..." }.
// ========================================

export const catalogItems = pgTable(
  "catalog_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: varchar("shop_id", { length: 64 }).notNull().default("default"),
    slug: varchar("slug", { length: 255 }).notNull(),
    names: jsonb("names").default({}).notNull(),
    descriptions: jsonb("descriptions").default({}).notNull(),
    price: decimal("price", { precision: 15, scale: 2 }),
    currency: varchar("currency", { length: 3 }).default("IRT"),
    images: jsonb("images").default([]).notNull(),
    category: varchar("category", { length: 255 }),
    sortOrder: integer("sort_order").default(0),
    active: boolean("active").default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    shopSlugIdx: uniqueIndex("idx_catalog_items_shop_slug").on(table.shopId, table.slug),
    shopActiveIdx: index("idx_catalog_items_shop_active").on(table.shopId, table.active),
    shopCategoryIdx: index("idx_catalog_items_shop_category").on(table.shopId, table.category),
  }),
);

// ========================================
// ⭐ MEDIA ASSETS (tenant media library — sellers never touch Strapi)
// One row per object per shop; bytes live in the shop's MinIO bucket.
// ========================================

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: varchar("shop_id", { length: 64 }).notNull().default("default"),
    key: varchar("key", { length: 512 }).notNull(),
    url: text("url").notNull(),
    mime: varchar("mime", { length: 127 }),
    size: integer("size").default(0),
    alt: varchar("alt", { length: 255 }),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => ({
    shopKeyIdx: uniqueIndex("idx_media_assets_shop_key").on(table.shopId, table.key),
    shopCreatedIdx: index("idx_media_assets_shop_created").on(table.shopId, table.createdAt),
  }),
);

// ⭐ REVIEWS
// ========================================

export const reviewStatusEnum = pgEnum("review_status", [
  "pending",
  "approved",
  "rejected",
]);

export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    productId: varchar("product_id", { length: 255 }).notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    authorName: varchar("author_name", { length: 255 }).notNull(),
    comment: text("comment").notNull(),
    rating: integer("rating").notNull(),
    ipAddress: varchar("ip_address", { length: 50 }),
    userAgent: text("user_agent"),
    status: reviewStatusEnum("status").default("pending"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    productIdIdx: index("idx_reviews_product_id").on(table.productId),
    userIdIdx: index("idx_reviews_user_id").on(table.userId),
    statusIdx: index("idx_reviews_status").on(table.status),
    shopIdIdx: index("idx_reviews_shop_id").on(table.shopId),
  }),
);

// ========================================
// 🛒 CARTS (Local Shopping Cart State)
// ========================================

export const carts = pgTable(
  "carts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    guestId: varchar("guest_id", { length: 36 }).unique(),
    items: jsonb("items").default([]).notNull(), // [{ variantId, quantity, addedAt, price?, originalPrice? }]
    // Fleet: owning shop (see orders.shopId).
    shopId: varchar("shop_id", { length: 64 }).notNull().default("default"),
    metadata: jsonb("metadata").default({}), // { email, shippingAddress, deliveryMethod, saleorCheckoutId, ... }
    // Voucher/promo-code applied to this cart (synced from Saleor checkout)
    voucherCode: varchar("voucher_code", { length: 100 }),
    voucherDiscountAmount: decimal("voucher_discount_amount", { precision: 15, scale: 2 }).default("0"),
    voucherDiscountType: varchar("voucher_discount_type", { length: 20 }),
    lastActivity: timestamp("last_activity").defaultNow(),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    userIdIdx: index("idx_carts_user_id").on(table.userId),
    guestIdIdx: index("idx_carts_guest_id").on(table.guestId),
    lastActivityIdx: index("idx_carts_last_activity").on(table.lastActivity),
    voucherCodeIdx: index("idx_carts_voucher_code").on(table.voucherCode),
    shopIdIdx: index("idx_carts_shop_id").on(table.shopId),
  }),
);

// ========================================
// 💳 PAYMENTS
// ========================================

export const paymentGatewayStatusEnum = pgEnum("gateway_status", [
  "active",
  "inactive",
]);

export const paymentGateways = pgTable(
  "payment_gateways",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 50 }).notNull().unique(),
    name: varchar("name", { length: 100 }).notNull(),
    description: text("description"),
    icon: varchar("icon", { length: 500 }),
    isActive: boolean("is_active").default(true),
    config: jsonb("config").default({}),
    supportedCurrencies: jsonb("supported_currencies").default([]),
    supports: jsonb("supports").default({
      refund: false,
      partialRefund: false,
      recurring: false,
    }),
    sortOrder: integer("sort_order").default(0),
    metadata: jsonb("metadata").default({}),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    slugIdx: index("idx_payment_gateways_slug").on(table.slug),
    isActiveIdx: index("idx_payment_gateways_is_active").on(table.isActive),
  }),
);

export const paymentTransactionStatusEnum = pgEnum("payment_tx_status", [
  "pending",
  "processing",
  "success",
  "failed",
  "refunded",
  "paid_but_saleor_failed",
]);

export const paymentTransactions = pgTable(
  "payment_transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    gatewayId: uuid("gateway_id")
      .notNull()
      .references(() => paymentGateways.id),
    gatewayTxId: varchar("gateway_tx_id", { length: 255 }),
    amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }),
    status: paymentTransactionStatusEnum("status").default("pending"),
    redirectUrl: text("redirect_url"),
    callbackUrl: text("callback_url"),
    gatewayResponse: jsonb("gateway_response").default({}),
    errorMessage: text("error_message"),
    paidAt: timestamp("paid_at"),
    metadata: jsonb("metadata").default({}),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    orderIdIdx: index("idx_payment_transactions_order_id").on(table.orderId),
    gatewayIdIdx: index("idx_payment_transactions_gateway_id").on(
      table.gatewayId,
    ),
    statusIdx: index("idx_payment_transactions_status").on(table.status),
    gatewayTxIdIdx: uniqueIndex("idx_payment_transactions_gateway_tx_id").on(
      table.gatewayTxId,
    ),
    shopIdIdx: index("idx_payment_transactions_shop_id").on(table.shopId),
  }),
);

export const paymentWebhooks = pgTable(
  "payment_webhooks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    gatewayId: uuid("gateway_id")
      .notNull()
      .references(() => paymentGateways.id),
    transactionId: uuid("transaction_id").references(
      () => paymentTransactions.id,
    ),
    event: varchar("event", { length: 100 }).notNull(),
    payload: jsonb("payload").default({}),
    processedAt: timestamp("processed_at").defaultNow(),
  },
  (table) => ({
    gatewayIdIdx: index("idx_payment_webhooks_gateway_id").on(table.gatewayId),
    transactionIdIdx: index("idx_payment_webhooks_transaction_id").on(
      table.transactionId,
    ),
    shopIdIdx: index("idx_payment_webhooks_shop_id").on(table.shopId),
  }),
);

// ========================================
// FAILED RECONCILIATIONS (Dead Letter Queue)
// ========================================

export const failedReconciliations = pgTable(
  "failed_reconciliations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" })
      .unique(),
    orderNumber: varchar("order_number", { length: 50 }).notNull(),
    totalAmount: decimal("total_amount", { precision: 15, scale: 2 }),
    errorReason: text("error_reason"),
    retryCount: integer("retry_count").default(0),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    orderIdIdx: index("idx_failed_reconciliations_order_id").on(table.orderId),
    createdAtIdx: index("idx_failed_reconciliations_created_at").on(
      table.createdAt,
    ),
    shopIdIdx: index("idx_failed_reconciliations_shop_id").on(table.shopId),
  }),
);

// ========================================
// 📊 FINANCIAL EVENTS (Audit Log)
// ========================================

export const financialEvents = pgTable(
  "financial_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    orderNumber: varchar("order_number", { length: 50 }).notNull(),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    eventType: varchar("event_type", { length: 60 }).notNull(),
    amount: decimal("amount", { precision: 15, scale: 2 }),
    currency: varchar("currency", { length: 3 }).default("IRR"),
    gatewayTxId: varchar("gateway_tx_id", { length: 255 }),
    detail: jsonb("detail").default({}),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    orderIdIdx: index("idx_financial_events_order_id").on(table.orderId),
    userIdIdx: index("idx_financial_events_user_id").on(table.userId),
    eventTypeIdx: index("idx_financial_events_event_type_created_at").on(
      table.eventType,
      table.createdAt,
    ),
    // Partial index for active alerts; since drizzle currently doesn't formally support .where() on indices inside pgTable schema seamlessly without specific raw SQL bypasses depending on version, we will let drizzle define the base index and if we need the partial filter we can keep our raw SQL one. Actually, Drizzle ORM supports `.where()` on index! Let's use it.
    alertsIdx: index("idx_financial_events_alerts")
      .on(table.createdAt)
      .where(sql`${table.eventType} IN ('auto_refund_failed', 'manual_refund_required', 'stuck_order_detected')`),
    shopIdIdx: index("idx_financial_events_shop_id").on(table.shopId),
  }),
);

// ========================================
// APP SETTINGS (DB-backed secrets)
// ========================================

export const appSettings = pgTable("app_settings", {
  key: varchar("key", { length: 255 }).primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ========================================
// 🚚 LOGISTICS / SHIPPING SETTINGS (Enterprise)
// ========================================

export const logisticsOriginEnum = pgEnum("logistics_origin_type", [
  "warehouse",
  "store",
  "dropship",
]);

export const shippingSettings = pgTable(
  "shipping_settings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    // Origin identification — single active row (isActive=true) is used by Amadast provider
    label: varchar("label", { length: 100 }).default("Primary Origin"),
    originType: logisticsOriginEnum("origin_type").default("warehouse"),
    isActive: boolean("is_active").default(true),

    // Geographic origin (Amadast city/province IDs + human names for display)
    originCityId: integer("origin_city_id").notNull(),
    originCityName: varchar("origin_city_name", { length: 100 }).notNull(),
    originProvinceId: integer("origin_province_id").notNull(),
    originProvinceName: varchar("origin_province_name", { length: 100 }).notNull(),

    // Full postal address (required for waybill/printing + Amadast future)
    postalCode: varchar("postal_code", { length: 20 }).notNull(),
    addressLine1: text("address_line1").notNull(),
    addressLine2: text("address_line2"),
    phone: varchar("phone", { length: 20 }),

    // Amadast engine config (stored alongside origin so one panel controls all)
    amadastEnabled: boolean("amadast_enabled").default(true),
    amadastTimeoutMs: integer("amadast_timeout_ms").default(4000),
    amadastFallbackCost: integer("amadast_fallback_cost").default(500000),
    amadastFallbackMode: varchar("amadast_fallback_mode", { length: 20 }).default("fixed"), // fixed | message
    amadastAllowCouriers: jsonb("amadast_allow_couriers").default([13, 4, 18, 26]),
    amadastExtraCost: integer("amadast_extra_cost").default(0),
    amadastExtraCostPercent: integer("amadast_extra_cost_percent").default(0),
    amadastCodEnabled: boolean("amadast_cod_enabled").default(false),

    // Postex engine config (mirrors Amadast — separate toggle/couriers for hybrid)
    postexEnabled: boolean("postex_enabled").default(false),
    postexTimeoutMs: integer("postex_timeout_ms").default(5000),
    postexFallbackCost: integer("postex_fallback_cost").default(500000),
    postexFallbackMode: varchar("postex_fallback_mode", { length: 20 }).default("fixed"),
    postexAllowCouriers: jsonb("postex_allow_couriers").default(["IR_POST", "CHAPAR", "POSTEX_EXPRESS"]),
    postexExtraCost: integer("postex_extra_cost").default(0),
    postexExtraCostPercent: integer("postex_extra_cost_percent").default(0),
    postexBoxTypeId: integer("postex_box_type_id").default(0),
    postexCollectType: varchar("postex_collect_type", { length: 20 }).default("PICKUP"),
    postexPaymentType: varchar("postex_payment_type", { length: 20 }).default("SENDER"),
    postexCouponCode: varchar("postex_coupon_code", { length: 100 }),
    postexOriginCityId: integer("postex_origin_city_id"),

    // Legacy flat-rate fallbacks (kept for hybrid mode while Amadast is rolling out)
    freeShippingThreshold: integer("free_shipping_threshold").default(0),
    postMaxWeight: integer("post_max_weight").default(30000),
    postBasePrice: integer("post_base_price").default(500000),
    peykPrice: integer("peyk_price").default(800000),
    tipaxEnabled: boolean("tipax_enabled").default(true),
    peykEnabled: boolean("peyk_enabled").default(false),

    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    isActiveIdx: index("idx_shipping_settings_is_active").on(table.isActive),
    cityIdx: index("idx_shipping_settings_city").on(table.originCityId),
    shopIdIdx: index("idx_shipping_settings_shop_id").on(table.shopId),
  }),
);

// ========================================
// 🛡️ ROLES & PERMISSIONS (Admin RBAC)
// ========================================

export const roles = pgTable(
  "roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 50 }).notNull().unique(),
    name: varchar("name", { length: 100 }).notNull(),
    description: text("description"),
    color: varchar("color", { length: 20 }).default("#3b82f6"),
    icon: varchar("icon", { length: 50 }).default("Shield"),
    permissions: jsonb("permissions").default([]), // ["members.view", "orders.view", ...]
    isSystem: boolean("is_system").default(false), // Founder/CTO — cannot be modified/removed
    isDefault: boolean("is_default").default(false), // assigned to new members by default
    priority: integer("priority").default(0), // lower = higher rank
    isActive: boolean("is_active").default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    slugIdx: uniqueIndex("idx_roles_slug").on(table.slug),
    priorityIdx: index("idx_roles_priority").on(table.priority),
    isActiveIdx: index("idx_roles_is_active").on(table.isActive),
  }),
);

export const userRoles = pgTable(
  "user_roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    assignedBy: uuid("assigned_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => ({
    userIdIdx: index("idx_user_roles_user_id").on(table.userId),
    roleIdIdx: index("idx_user_roles_role_id").on(table.roleId),
    uniquePair: uniqueIndex("idx_user_roles_unique_pair").on(
      table.userId,
      table.roleId,
    ),
    shopIdIdx: index("idx_user_roles_shop_id").on(table.shopId),
  }),
);

// ========================================
// 👥 SHOP MEMBERS (platform-wide membership registry)
// One user may hold a role in several shops (e.g. owner of two stores).
// Lives in public even after Phase 2 (cross-schema membership lookup).
// ========================================

export const shopMembers = pgTable(
  "shop_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    shopId: varchar("shop_id", { length: 64 }).notNull(),
    role: varchar("role", { length: 50 }).notNull().default("customer"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => ({
    userShopIdx: uniqueIndex("idx_shop_members_user_shop").on(
      table.userId,
      table.shopId,
    ),
    shopIdx: index("idx_shop_members_shop").on(table.shopId),
  }),
);

// ========================================
// 🖥️ SALEOR NODES (supervisor registry — INFRASTRUCTURE state)
// One row per provisioned Saleor worker. Deliberately WITHOUT RLS:
// this table holds platform infrastructure state (not shop customer data)
// and the supervisor must read ALL rows outside any tenant context.
// Access control lives at the API layer (platform_admin only).
// ========================================

export const saleorNodeStatusEnum = pgEnum("saleor_node_status", [
  "pending",
  "provisioning",
  "active",
  "stopped",
  "failed",
]);

export const saleorNodes = pgTable(
  "saleor_nodes",
  {
    shopId: varchar("shop_id", { length: 64 }).primaryKey(),
    containerName: varchar("container_name", { length: 128 }).notNull(),
    engineUrl: varchar("engine_url", { length: 500 }).notNull(),
    dbName: varchar("db_name", { length: 128 }).notNull(),
    image: varchar("image", { length: 255 }).notNull(),
    status: saleorNodeStatusEnum("status").notNull().default("pending"),
    lastError: text("last_error"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    statusIdx: index("idx_saleor_nodes_status").on(table.status),
  }),
);

// ========================================
// 📝 HUB APPLICATIONS (shop onboarding via the Hub — INFRASTRUCTURE state)
// A visitor applies with a slug (+ optional own domain); platform admins
// approve → DNS (auto-subdomain or custom-domain verify) → Saleor node
// ensure → active. Like saleor_nodes: NO RLS (platform data, not shop
// customer data); API-layer auth (public apply with strict limits,
// platform_admin for review/approve).
// SEO policy: auto-subdomains (<slug>.artemify.cloud) are NOINDEX
// (operator takes no indexing risk); custom domains are indexable.
// ========================================

export const hubApplicationStatusEnum = pgEnum("hub_application_status", [
  "pending",
  "dns",
  "provisioning",
  "active",
  "rejected",
  "failed",
]);

export const hubApplications = pgTable(
  "hub_applications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 64 }).notNull().unique(),
    name: varchar("name", { length: 200 }).notNull(),
    // Own domain (BYOD). NULL = auto-subdomain <slug>.artemify.cloud (noindex).
    domain: varchar("domain", { length: 255 }),
    assignedSubdomain: varchar("assigned_subdomain", { length: 255 }),
    contactEmail: varchar("contact_email", { length: 255 }).notNull(),
    contactPhone: varchar("contact_phone", { length: 20 }),
    status: hubApplicationStatusEnum("status").notNull().default("pending"),
    rejectReason: text("reject_reason"),
    lastError: text("last_error"),
    // Chosen pricing plan (FK → shop_plans.slug, NULL = undecided/legacy).
    planSlug: varchar("plan_slug", { length: 64 }),
    // Product kind: 'shop' (full commerce) or 'pages' (page-builder only,
    // no Saleor worker). Drives the provisioning step list.
    kind: varchar("kind", { length: 16 }).notNull().default("shop"),
    // Wizard answers: daily users, login type, theme, logo, domain choice…
    // (JSON, operator-visible for sizing review).
    requirements: jsonb("requirements").notNull().default({}),
    decidedBy: uuid("decided_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    slugIdx: uniqueIndex("idx_hub_applications_slug").on(table.slug),
    statusIdx: index("idx_hub_applications_status").on(table.status),
  }),
);

// ========================================
// 🔐 SHOP SECRETS (hub secrets manager — platform tables, no RLS)
// ========================================
//
// Per-shop environment/secrets set FROM the hub (never hardcoded). Values
// are AES-256-GCM encrypted with HUB_SECRETS_KEY (env-only, never in git)
// before touching Postgres — a DB dump alone reveals nothing. Every
// read/write/rotation is appended to secret_audit (who, what, when).
// Reads are scoped: platform admin → any shop; shop staff → own shop only.

export const shopSecrets = pgTable(
  "shop_secrets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: varchar("shop_id", { length: 64 }).notNull(),
    key: varchar("key", { length: 128 }).notNull(),
    // AES-256-GCM envelope (base64): iv + ciphertext + auth tag.
    iv: varchar("iv", { length: 32 }).notNull(),
    ciphertext: text("ciphertext").notNull(),
    tag: varchar("tag", { length: 32 }).notNull(),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    shopKeyUnique: unique("shop_secrets_shop_key_unique").on(table.shopId, table.key),
    shopIdx: index("idx_shop_secrets_shop").on(table.shopId),
  }),
);

export const secretAudit = pgTable(
  "secret_audit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: varchar("shop_id", { length: 64 }).notNull(),
    actorUserId: uuid("actor_user_id"),
    action: varchar("action", { length: 32 }).notNull(),
    key: varchar("key", { length: 128 }).notNull(),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => ({
    shopIdx: index("idx_secret_audit_shop").on(table.shopId),
  }),
);

// ========================================
// 📟 PROVISIONING FLOW (hub wizard — platform tables, no RLS)
// ========================================
//
// Every provisioning run appends step events here; the hub terminal tails
// them over SSE (GET /api/hub/provision/:id/stream). The event log IS the
// source of truth for "how far did it go" — the wizard, retries and audits
// all read this table, never in-memory state.

export const provisionEvents = pgTable(
  "provision_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => hubApplications.id, { onDelete: "cascade" }),
    step: varchar("step", { length: 64 }).notNull(),
    status: varchar("status", { length: 16 }).notNull().default("pending"),
    message: text("message"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => ({
    appIdx: index("idx_provision_events_app").on(table.applicationId),
  }),
);

// Single-use account-recovery tokens (shown once, stored hashed).
export const shopRecoveryTokens = pgTable(
  "shop_recovery_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: varchar("shop_id", { length: 64 }).notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
    used: boolean("used").notNull().default(false),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => ({
    shopIdx: index("idx_shop_recovery_shop").on(table.shopId),
  }),
);

// ========================================
// 🏪 SHOP REGISTRY (runtime shops — platform table, no RLS)
// ========================================
//
// Shops provisioned AFTER boot (hub auto-provisioning). SHOPS_JSON is
// static (parsed once per worker); this table is the dynamic layer: loaded
// at boot into the in-memory map, refreshed periodically, and written the
// moment a shop is provisioned — no restart, no redeploy, no SHOPS_JSON
// edit. The engine auto-registers here; static entries always win on id
// collision (explicit ops config beats automation).

export const shopRegistry = pgTable(
  "shop_registry",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    channelSlug: varchar("channel_slug", { length: 128 }).notNull(),
    domains: jsonb("domains").notNull().default([]),
    mode: varchar("mode", { length: 16 }).notNull().default("full"),
    brand: jsonb("brand").notNull().default({}),
    locales: varchar("locales", { length: 32 }).notNull().default("fa,en"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    channelIdx: uniqueIndex("idx_shop_registry_channel").on(table.channelSlug),
  }),
);

// ========================================
// 🏷️ SHOP PLANS (hub pricing — platform table, no shop_id, no RLS)
// ========================================

export const shopPlans = pgTable(
  "shop_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 64 }).notNull().unique(),
    name: varchar("name", { length: 200 }).notNull(),
    // Monthly price in minor units of currency (e.g. IRT rial).
    priceMonthly: integer("price_monthly").notNull().default(0),
    currency: varchar("currency", { length: 8 }).notNull().default("IRT"),
    maxProducts: integer("max_products"),
    maxOrdersMonthly: integer("max_orders_monthly"),
    features: jsonb("features").notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    slugIdx: uniqueIndex("idx_shop_plans_slug").on(table.slug),
    activeIdx: index("idx_shop_plans_active").on(table.isActive),
  }),
);

// TypeScript types for type safety
export type CartItem = {
  variantId: string;
  quantity: number;
  addedAt: string;
  price?: number;
};

export type Cart = typeof carts.$inferSelect & {
  items: CartItem[];
};
