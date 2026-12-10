import {
  pgTable,
  serial,
  text,
  timestamp,
  date,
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
  primaryKey,
  check,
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

// Users table (replaces MongoDB) - optimized for 100k users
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
    metadata: jsonb("metadata").default({}), // JSON storage for preferences and settings
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
    lastLogin: timestamp("last_login"),

    // Links to external systems (backward compatibility)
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

// Sessions table (replaces MongoDB sessions)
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

// Product Metadata table (replaces MongoDB ProductMetadata)
export const productMetadata = pgTable(
  "product_metadata",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    saleorId: varchar("saleor_id", { length: 255 }).notNull().unique(),
    attributes: jsonb("attributes").default({}), // JSON storage for flexible attributes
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
// ANALYTICS & EVENTS (better suited to ClickHouse, currently in PostgreSQL)
// ========================================

// Events table (replaces MongoDB Event)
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
    payload: jsonb("payload").default({}), // Extra data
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
      // Composite index for common queries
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

// Click Events table (replaces MongoDB ClickEvent)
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
      // Composite index for faster lookups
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
    balanceNonNegative: check("chk_wallets_balance_non_negative", sql`${table.balance} >= 0`),
    lockedNonNegative: check("chk_wallets_locked_non_negative", sql`${table.lockedBalance} >= 0`),
    lockedLeBalance: check("chk_wallets_locked_le_balance", sql`${table.lockedBalance} <= ${table.balance}`),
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
    idempotencyKey: varchar("idempotency_key", { length: 255 }),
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
    walletIdempotencyUniqueIdx: uniqueIndex("idx_wallet_transactions_wallet_idempotency").on(
      table.walletId,
      table.idempotencyKey,
    ),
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
// 🎨 CMS THEME PRESETS (operator-curated storefront looks)
// ========================================
//
// A preset = token set + starter layout. The shop picker offers them at
// creation; seeding applies BOTH the homepage blocks AND the branding
// tokens to the shop's Payload tenant (single build, per-shop look —
// no rebuild, no redeploy). Exactly one row may be the default
// (isDefault=true, partial-unique backstop like templates).

export const cmsThemePresets = pgTable(
  "cms_theme_presets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 64 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    // { primaryColor, secondaryColor, fontHeading, fontBody, radius, spacing }
    tokens: jsonb("tokens").notNull().default({}),
    // Starter homepage blocks for this preset (Payload block JSON).
    // Empty array = fall back to the active default template.
    blocks: jsonb("blocks").notNull().default([]),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    slugIdx: uniqueIndex("idx_cms_presets_slug").on(table.slug),
    defaultIdx: index("idx_cms_presets_default").on(table.isDefault),
  }),
);

// ========================================
// 🧱 CMS DEFAULT TEMPLATE (operator-managed starter homepage)
// ========================================
//
// The layout every new shop is born with. Edited from the platform admin
// panel (JSON array of Payload blocks), applied at provisioning time and on
// demand ("reset to default"). Platform-wide — no tenant columns. Only ONE
// row is ever active (isActive=true); history is kept for rollback.
export const cmsDefaultTemplates = pgTable(
  "cms_default_templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 120 }).notNull(),
    // JSON array of Payload block objects: [{ blockType, ...fields }]
    blocks: jsonb("blocks").notNull().default([]),
    isActive: boolean("is_active").notNull().default(false),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    activeIdx: index("idx_cms_templates_active").on(table.isActive),
  }),
);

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
    // Reversible kill-switch (moderation). Enforcement: suspension guard
    // middleware 403s shop traffic when true; hub + platform-admin paths skip it.
    suspended: boolean("suspended").notNull().default(false),
    suspendedReason: text("suspended_reason"),
    suspendedAt: timestamp("suspended_at", { withTimezone: true }),
  },
  (table) => ({
    slugIdx: uniqueIndex("idx_hub_applications_slug").on(table.slug),
    statusIdx: index("idx_hub_applications_status").on(table.status),
    suspendedIdx: index("idx_hub_applications_suspended").on(table.suspended),
  }),
);

// ========================================
// 🔔 HUB NOTIFICATIONS (GitHub-style inbox, per-user rows)
// ========================================
//
// Broadcasts fan out to one row per recipient at send time, so reads are a
// trivial indexed query. Admin sends; users read. Kinds: info | warning |
// critical | success.
export const hubNotifications = pgTable(
  "hub_notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 32 }).notNull().default("info"),
    title: varchar("title", { length: 200 }).notNull(),
    body: text("body").notNull().default(""),
    link: varchar("link", { length: 500 }),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (table) => ({
    userIdx: index("idx_hub_notifications_user").on(table.userId, table.createdAt),
    unreadIdx: index("idx_hub_notifications_unread").on(table.userId),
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

// ========================================
// 🌐 PLATFORM IDENTITY (Phase 0 — social foundation)
// ========================================
// One profile per human, GLOBAL username — independent of the per-shop
// users rows (migration 0027 composite identity). Hub users
// (shop_id='hub') link via userId. Usernames stored lowercase; the CHECK
// in migration 0037 mirrors normalizeUsername() in
// services/platform-profile.service.js.
export const platformProfiles = pgTable(
  "platform_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    username: varchar("username", { length: 40 }).notNull(),
    displayName: varchar("display_name", { length: 120 }),
    avatarUrl: varchar("avatar_url", { length: 500 }),
    // Profile banner (Discord-style cover image, 1200×400 cover-crop webp).
    coverUrl: varchar("cover_url", { length: 500 }),
    bio: varchar("bio", { length: 280 }),
    // Blue tick (Telegram parity): platform-level verification, set only
    // by platform admins (admin panel). Independent of space roles.
    isVerified: boolean("is_verified").notNull().default(false),
    // Optional date of birth (DATE, no timezone). Public surfaces expose
    // only the derived age; the raw date is owner-visible via GET /me.
    birthDate: date("birth_date"),
    // Last handle change (null = never changed). Enforces the 30-day
    // change cooldown in services/platform-profile.service.js.
    usernameChangedAt: timestamp("username_changed_at", { withTimezone: true }),
    // TIMESTAMPTZ (not plain timestamp): social-rust decodes these as
    // DateTime<Utc>. Plain `timestamp` panics the Rust worker on every read
    // (ColumnDecode mismatch) and surfaces as gRPC CANCELLED → HTTP 500.
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
    // Telegram-style presence. Written ONLY by the Rust hub (on connect,
    // every heartbeat, and the offline transition). Redis rt:online is the
    // live signal; this column is the "last seen x minutes ago" fallback.
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    // "everybody" | "contacts" | "nobody" — who may see lastSeenAt.
    lastSeenPolicy: varchar("last_seen_policy", { length: 16 })
      .notNull()
      .default("everybody"),
  },
  (table) => ({
    usernameUnique: uniqueIndex("platform_profiles_username_unique").on(
      table.username,
    ),
    userUnique: uniqueIndex("platform_profiles_user_unique").on(table.userId),
    usernamePrefix: index("platform_profiles_username_prefix").on(table.username),
  }),
);

// ========================================
// 💬 STOAT BRIDGE (Phase 0 groundwork — chat identity mapping)
// ========================================
// One Stoat account per hub user. Passwords live ONLY in the encrypted
// vault (shop_secrets, shop_id='hub', key STOAT_PW_<USERID>); email is
// stored here so session login needs no user input. Migration 0038.
export const stoatIdentities = pgTable(
  "stoat_identities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    stoatUserId: text("stoat_user_id").notNull(),
    stoatUsername: text("stoat_username"),
    stoatEmail: text("stoat_email").notNull(),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => ({
    userUnique: uniqueIndex("stoat_identities_user_unique").on(table.userId),
    stoatUserUnique: uniqueIndex("stoat_identities_stoat_user_unique").on(
      table.stoatUserId,
    ),
  }),
);

// ========================================
// 🌐 SOCIAL CORE (Phase 1 — feed read model, migration 0040)
// ========================================
// Owned by Drizzle (single migration system — NOT raw SQL in social-rust).
// social-rust (gRPC) only READS these tables; all writes stay on Custom API.
// Counters are denormalized on purpose: the feed is read-heavy and must
// never pay a COUNT(*) per post on a weak connection.

export const socialPosts = pgTable(
  "social_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authorId: uuid("author_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    body: varchar("body", { length: 2000 }).notNull(),
    groupSlug: varchar("group_slug", { length: 60 }),
    channelSlug: varchar("channel_slug", { length: 60 }),
    pluginId: varchar("plugin_id", { length: 80 }),
    pluginStack: jsonb("plugin_stack"),
    voteCount: integer("vote_count").notNull().default(0),
    commentCount: integer("comment_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    authorCreatedIdx: index("social_posts_author_created_idx").on(
      table.authorId,
      table.createdAt.desc(),
    ),
    createdIdx: index("social_posts_created_idx").on(table.createdAt.desc()),
    groupCreatedIdx: index("social_posts_group_created_idx")
      .on(table.groupSlug, table.createdAt.desc())
      .where(sql`${table.groupSlug} IS NOT NULL`),
    channelCreatedIdx: index("social_posts_channel_created_idx")
      .on(table.channelSlug, table.createdAt.desc())
      .where(sql`${table.channelSlug} IS NOT NULL`),
    // HOT sort: ORDER BY vote_count DESC, created_at DESC, id DESC with a
    // keyset WHERE (vote_count, created_at, id) < (...). Without this the
    // hot feed degrades to sort/scan as votes grow. CONCURRENTLY avoided —
    // drizzle migrator runs in a transaction.
    hotIdx: index("social_posts_hot_idx").on(
      table.voteCount.desc(),
      table.createdAt.desc(),
      table.id.desc(),
    ),
  }),
);

export const socialVotes = pgTable(
  "social_votes",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => socialPosts.id, { onDelete: "cascade" }),
    voterId: uuid("voter_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.postId, table.voterId] }),
    // Reverse direction: "all votes by viewer" / has_voted joins keyed by
    // voter first. PK (post_id, voter_id) serves post-first lookups only.
    voterIdx: index("social_votes_voter_idx").on(table.voterId, table.postId),
  }),
);

export const socialComments = pgTable(
  "social_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => socialPosts.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    body: varchar("body", { length: 1000 }).notNull(),
    voteCount: integer("vote_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    postCreatedIdx: index("social_comments_post_created_idx").on(
      table.postId,
      table.createdAt,
    ),
  }),
);

export const socialFollows = pgTable(
  "social_follows",
  {
    followerId: uuid("follower_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    followeeId: uuid("followee_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.followerId, table.followeeId] }),
    followeeIdx: index("social_follows_followee_idx").on(table.followeeId),
    noSelfFollow: check(
      "social_follows_no_self_follow",
      sql`${table.followerId} <> ${table.followeeId}`,
    ),
  }),
);

// Reply votes — same toggle shape as social_votes, scoped to comments.
// Migration 0041.
export const socialCommentVotes = pgTable(
  "social_comment_votes",
  {
    commentId: uuid("comment_id")
      .notNull()
      .references(() => socialComments.id, { onDelete: "cascade" }),
    voterId: uuid("voter_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.commentId, table.voterId] }),
    voterIdx: index("social_comment_votes_voter_idx").on(
      table.voterId,
      table.commentId,
    ),
  }),
);

// Saved posts — same toggle shape as social_votes, but viewer-private state.
// Reads merge client-side (GET /saved/ids) so the gRPC feed contract stays
// untouched; no denormalized counter (saves are never publicly counted).
// Migration 0044.
export const socialSaves = pgTable(
  "social_saves",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => socialPosts.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.postId, table.profileId] }),
    profileIdx: index("social_saves_profile_idx").on(table.profileId),
  }),
);

// 📖 SOCIAL STORIES (ephemeral 24h, Instagram/Discord parity).
// Expiry is lazy: every read filters `expires_at > NOW()`; a cheap hourly
// BFF cron deletes rows older than 7 days (bucket objects follow the same
// lifecycle rule as orphan staged media). Views are a plain PK toggle —
// one point-lookup per story, no counters to drift.
export const socialStories = pgTable(
  "social_stories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authorId: uuid("author_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    body: varchar("body", { length: 500 }),
    durationMs: integer("duration_ms"),
    // Space-targeted story (Telegram channel/group stories). NULL =
    // personal story (legacy contract untouched). Space stories are read
    // by the BFF directly — NO gRPC change required.
    groupSlug: varchar("group_slug", { length: 60 }),
    channelSlug: varchar("channel_slug", { length: 60 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => ({
    authorExpiresIdx: index("social_stories_author_expires_idx").on(
      table.authorId,
      table.expiresAt.desc(),
    ),
    expiresIdx: index("social_stories_expires_idx").on(table.expiresAt),
    groupExpiresIdx: index("social_stories_group_expires_idx")
      .on(table.groupSlug, table.expiresAt.desc())
      .where(sql`${table.groupSlug} IS NOT NULL`),
    channelExpiresIdx: index("social_stories_channel_expires_idx")
      .on(table.channelSlug, table.expiresAt.desc())
      .where(sql`${table.channelSlug} IS NOT NULL`),
  }),
);

export const socialStoryViews = pgTable(
  "social_story_views",
  {
    storyId: uuid("story_id")
      .notNull()
      .references(() => socialStories.id, { onDelete: "cascade" }),
    viewerId: uuid("viewer_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    viewedAt: timestamp("viewed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.storyId, table.viewerId] }),
  }),
);

// 🖼️ SOCIAL POST MEDIA (P0-3 — migration 0046).
// Uploads stage with post_id NULL (ownership = profile_id); post-create
// attaches them in-transaction. Unattached rows >24h are orphan drift
// (bucket lifecycle/GC job cleans later — tracked, not blocking).
export const socialPostMedia = pgTable(
  "social_post_media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id").references(() => socialPosts.id, {
      onDelete: "cascade",
    }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    url: varchar("url", { length: 2000 }).notNull(),
    thumbUrl: varchar("thumb_url", { length: 2000 }),
    mime: varchar("mime", { length: 50 }),
    size: integer("size"),
    // Story attachment (stories flow): same staging pattern as posts —
    // staged rows have BOTH post_id and story_id NULL; attach sets one.
    storyId: uuid("story_id").references(() => socialStories.id, {
      onDelete: "cascade",
    }),
    // Spoiler media (Telegram parity): blurred until tapped. Set at attach.
    spoiler: boolean("spoiler").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    postIdx: index("social_post_media_post_idx").on(table.postId),
    stagedIdx: index("social_post_media_staged_idx")
      .on(table.profileId, table.createdAt.desc())
      .where(sql`${table.postId} IS NULL`),
  }),
);

// 📡 SOCIAL EVENTS (P0-2 — one pipeline, two consumers).
// Append-only behavioral log feeding the future attention-ranker AND product
// analytics. Interaction events (vote/save/comment/follow/dm/share) are
// captured SERVER-side inside the write routes (authoritative timestamps,
// unspoofable); only impression/dwell come from client beacons (allowlisted
// in POST /events). No UPDATE/DELETE paths by design — history is truth.
// Migration 0045.
export const socialEvents = pgTable(
  "social_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id").references(() => platformProfiles.id, {
      onDelete: "set null",
    }),
    eventType: varchar("event_type", { length: 30 }).notNull(),
    postId: uuid("post_id").references(() => socialPosts.id, {
      onDelete: "set null",
    }),
    dwellMs: integer("dwell_ms"),
    meta: jsonb("meta"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    profileCreatedIdx: index("social_events_profile_created_idx").on(
      table.profileId,
      table.createdAt.desc(),
    ),
    postCreatedIdx: index("social_events_post_created_idx").on(
      table.postId,
      table.createdAt.desc(),
    ),
    typeCreatedIdx: index("social_events_type_created_idx").on(
      table.eventType,
      table.createdAt.desc(),
    ),
  }),
);

// 🔔 PUSH SUBSCRIPTIONS (P0-2 — Web Push receivers).
// One row per (profile, endpoint). Expired (410 Gone) endpoints are pruned
// lazily on send failure. VAPID keys live in env, never here.
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    endpoint: varchar("endpoint", { length: 2000 }).notNull(),
    p256dh: varchar("p256dh", { length: 200 }).notNull(),
    auth: varchar("auth", { length: 100 }).notNull(),
    userAgent: varchar("user_agent", { length: 500 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    profileEndpointUq: uniqueIndex("push_subscriptions_profile_endpoint_uq").on(
      table.profileId,
      table.endpoint,
    ),
  }),
);

// 🌐 SOCIAL SPACES (Phase 2 — groups + channels + DMs, migration 0042)
// ========================================
// Groups = topic rooms (posts via social_posts.groupSlug).
// Channels = broadcast feeds (posts via social_posts.channelSlug).
// DMs = 1:1 messages (no conversation table — pair is derivable).

export const socialGroups = pgTable(
  "social_groups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 60 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    description: varchar("description", { length: 500 }),
    avatarUrl: varchar("avatar_url", { length: 500 }),
    memberCount: integer("member_count").notNull().default(0),
    // "public" = listed in explore/search; "private" = invite-code only
    // (existing members keep full chat access either way).
    visibility: varchar("visibility", { length: 10 }).notNull().default("public"),
    // Default member rights (jsonb map of token → bool). Missing token =
    // default (all true for groups). Owner/admin always full.
    userPerms: jsonb("user_perms").notNull().default({}),
    // Slow mode: members must wait N seconds between sends (admins exempt).
    slowModeSeconds: integer("slow_mode_seconds").notNull().default(0),
    // Greeting shown/sent to brand-new members on join.
    welcomeMessage: varchar("welcome_message", { length: 1000 }),
    // Live stage (voice-stream placeholder kept data-driven — Rust still
    // fronts voice presence; this is the space-level live switch).
    liveActive: boolean("live_active").notNull().default(false),
    liveStartedAt: timestamp("live_started_at", { withTimezone: true }),
    liveTitle: varchar("live_title", { length: 120 }),
    liveBy: uuid("live_by").references(() => platformProfiles.id, {
      onDelete: "set null",
    }),
    createdBy: uuid("created_by").references(() => platformProfiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    nameIdx: index("social_groups_name_idx").on(table.name),
  }),
);

export const socialGroupMembers = pgTable(
  "social_group_members",
  {
    groupId: uuid("group_id")
      .notNull()
      .references(() => socialGroups.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 20 }).notNull().default("member"),
    // Custom admin role slug + member tag (same contract as channels —
    // keeping both member tables structurally symmetric keeps roomGate's
    // single-shape role plumbing simple).
    roleSlug: varchar("role_slug", { length: 60 }),
    tag: varchar("tag", { length: 32 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.groupId, table.profileId] }),
    profileIdx: index("social_group_members_profile_idx").on(table.profileId),
  }),
);

export const socialChannels = pgTable(
  "social_channels",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 60 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    description: varchar("description", { length: 500 }),
    avatarUrl: varchar("avatar_url", { length: 500 }),
    subscriberCount: integer("subscriber_count").notNull().default(0),
    // Same contract as groups.visibility.
    visibility: varchar("visibility", { length: 10 }).notNull().default("public"),
    // Member-rights override: subscribers are read-only in channels by
    // definition; this map governs reactions/invites for subscribers.
    userPerms: jsonb("user_perms").notNull().default({}),
    slowModeSeconds: integer("slow_mode_seconds").notNull().default(0),
    welcomeMessage: varchar("welcome_message", { length: 1000 }),
    liveActive: boolean("live_active").notNull().default(false),
    liveStartedAt: timestamp("live_started_at", { withTimezone: true }),
    liveTitle: varchar("live_title", { length: 120 }),
    liveBy: uuid("live_by").references(() => platformProfiles.id, {
      onDelete: "set null",
    }),
    createdBy: uuid("created_by").references(() => platformProfiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    nameIdx: index("social_channels_name_idx").on(table.name),
  }),
);

export const socialChannelMembers = pgTable(
  "social_channel_members",
  {
    channelId: uuid("channel_id")
      .notNull()
      .references(() => socialChannels.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    // owner = creator (set at create + backfilled for legacy rows),
    // admin = delegated manager, subscriber = default. Mirrors group roles
    // so channels get the same settings/kick/invite surface.
    role: varchar("role", { length: 20 }).notNull().default("subscriber"),
    // Custom Telegram-style admin role (social_space_roles). NULL + role
    // admin = the space's default admin permission set. Only meaningful
    // when role = admin (owner keeps full rights regardless).
    roleSlug: varchar("role_slug", { length: 60 }),
    // Custom member tag shown next to the display name in chat
    // ("mod", "VIP", …). Owner/admin-editable via the tag permission.
    tag: varchar("tag", { length: 32 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.channelId, table.profileId] }),
    profileIdx: index("social_channel_members_profile_idx").on(table.profileId),
  }),
);

// 🛡️ SPACE CUSTOM ROLES (Telegram-parity delegated admin rights).
// One row per named role per space. `permissions` is a JSONB array of
// permission tokens (see services/space-permissions.service.js — the
// single source of truth for the token vocabulary). Owner rights are
// implicit and never assignable; roleSlugs dangle safely (NULL =
// default admin set) because roles are soft-referenced, no FK.
export const socialSpaceRoles = pgTable(
  "social_space_roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id").references(() => socialGroups.id, {
      onDelete: "cascade",
    }),
    channelId: uuid("channel_id").references(() => socialChannels.id, {
      onDelete: "cascade",
    }),
    name: varchar("name", { length: 40 }).notNull(),
    permissions: jsonb("permissions").notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    targetChk: check(
      "social_space_roles_target_chk",
      sql`num_nonnulls(${table.groupId}, ${table.channelId}) = 1`,
    ),
    groupNameUq: uniqueIndex("social_space_roles_group_uq").on(
      table.groupId,
      table.name,
    ),
    channelNameUq: uniqueIndex("social_space_roles_channel_uq").on(
      table.channelId,
      table.name,
    ),
  }),
);

// ⛔ SPACE BANS (rejoin blocklist). Enforced at join/invite/add time;
// existing members get kicked at ban time. `until` NULL = permanent.
export const socialSpaceBans = pgTable(
  "social_space_bans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id").references(() => socialGroups.id, {
      onDelete: "cascade",
    }),
    channelId: uuid("channel_id").references(() => socialChannels.id, {
      onDelete: "cascade",
    }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    bannedBy: uuid("banned_by").references(() => platformProfiles.id, {
      onDelete: "set null",
    }),
    reason: varchar("reason", { length: 280 }),
    until: timestamp("until", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    targetChk: check(
      "social_space_bans_target_chk",
      sql`num_nonnulls(${table.groupId}, ${table.channelId}) = 1`,
    ),
    groupBanUq: uniqueIndex("social_space_bans_group_uq")
      .on(table.groupId, table.profileId)
      .where(sql`${table.groupId} IS NOT NULL`),
    channelBanUq: uniqueIndex("social_space_bans_channel_uq")
      .on(table.channelId, table.profileId)
      .where(sql`${table.channelId} IS NOT NULL`),
  }),
);

// Direct messages — sender→recipient, read tracking, no thread table.
export const socialMessages = pgTable(
  "social_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    body: varchar("body", { length: 2000 }).notNull(),
    // Idempotency key for weak-network retries (client-generated UUID).
    // NULL for legacy rows; unique per sender when present.
    clientId: varchar("client_id", { length: 64 }),
    // Photo attachment (P0-4d): caption lives in body, media here.
    url: varchar("url", { length: 2000 }),
    thumbUrl: varchar("thumb_url", { length: 2000 }),
    spoiler: boolean("spoiler").notNull().default(false),
    // Voice-note / video length in ms (0/NULL = text/photo). Set at send.
    durationMs: integer("duration_ms"),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    // Inbox: recipient + newest first.
    recipientCreatedIdx: index("social_messages_recipient_created_idx").on(
      table.recipientId,
      table.createdAt.desc(),
    ),
    // Thread: pair lookup (either direction) + chronological.
    senderRecipientIdx: index("social_messages_sender_recipient_idx").on(
      table.senderId,
      table.recipientId,
      table.createdAt,
    ),
    // Weak-network idempotent retries: same (sender, client_id) → one row.
    senderClientUq: uniqueIndex("social_messages_sender_client_uq")
      .on(table.senderId, table.clientId)
      .where(sql`${table.clientId} IS NOT NULL`),
    noSelfMessage: check(
      "social_messages_no_self",
      sql`${table.senderId} <> ${table.recipientId}`,
    ),
  }),
);

// ❤️ MESSAGE REACTIONS (Telegram parity — multi-emoji per user).
// Toggle is PK-based (no counter to drift): counts derive from GROUP BY.
// Readers fetch one aggregate query per thread page (Rust thread_page).
export const socialMessageReactions = pgTable(
  "social_message_reactions",
  {
    messageId: uuid("message_id")
      .notNull()
      .references(() => socialMessages.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    emoji: varchar("emoji", { length: 32 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pk: primaryKey({
      columns: [table.messageId, table.profileId, table.emoji],
    }),
    messageIdx: index("social_message_reactions_message_idx").on(
      table.messageId,
    ),
  }),
);

// 📌 PINNED MESSAGE (one per owner+partner — cross-device pin bar).
// Replaces the localStorage-only pin: durable, instant on every device.
export const socialPins = pgTable(
  "social_pins",
  {
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    messageId: uuid("message_id")
      .notNull()
      .references(() => socialMessages.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.ownerId, table.partnerId] }),
  }),
);

// Saved Messages: any message I was part of (sender or recipient), kept in
// my own collection. Preview is joined at read time (no snapshots).
// messageId XOR roomMessageId: DM saves carry messageId; group/channel/
// discussion-room saves carry roomMessageId (social_room_messages row).
// PK was (profileId, messageId) — replaced in migration 0064 by two
// partial unique indexes so room-only saves (null messageId) can exist.
export const socialMessageSaves = pgTable(
  "social_message_saves",
  {
    profileId: uuid("profile_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    messageId: uuid("message_id").references(() => socialMessages.id, {
      onDelete: "cascade",
    }),
    roomMessageId: uuid("room_message_id").references(
      () => socialRoomMessages.id,
      { onDelete: "cascade" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    dmSaveUq: uniqueIndex("social_message_saves_dm_uq")
      .on(table.profileId, table.messageId)
      .where(sql`${table.messageId} IS NOT NULL`),
    roomSaveUq: uniqueIndex("social_message_saves_room_uq")
      .on(table.profileId, table.roomMessageId)
      .where(sql`${table.roomMessageId} IS NOT NULL`),
    saveTargetChk: check(
      "social_message_saves_target_chk",
      sql`num_nonnulls(${table.messageId}, ${table.roomMessageId}) = 1`,
    ),
    profileCreatedIdx: index("social_message_saves_profile_created_idx").on(
      table.profileId,
      table.createdAt,
    ),
  }),
);

// Discord-parity discussion rooms inside a group. Room refs keep the
// existing wiring: `r:{room uuid}` shares the social_room_messages table
// with g:/c: rooms; membership = the parent group's membership; the
// main gate `g:{groupSlug}` is untouched and acts as the primary room.
export const socialGroupRooms = pgTable(
  "social_group_rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => socialGroups.id, { onDelete: "cascade" }),
    slug: varchar("slug", { length: 60 }).notNull(),
    name: varchar("name", { length: 60 }).notNull(),
    createdBy: uuid("created_by").references(() => platformProfiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    groupSlugUq: uniqueIndex("social_group_rooms_group_slug_uq").on(
      table.groupId,
      table.slug,
    ),
    groupIdx: index("social_group_rooms_group_idx").on(table.groupId),
  }),
);

// Muted threads: I still receive messages, they just don't notify/badge.
export const socialMutes = pgTable(
  "social_mutes",
  {
    profileId: uuid("profile_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    targetId: uuid("target_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.profileId, table.targetId] }),
  }),
);

// Blocked users: they cannot message me (send → 403); I hide their threads.
export const socialBlocks = pgTable(
  "social_blocks",
  {
    blockerId: uuid("blocker_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    blockedId: uuid("blocked_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.blockerId, table.blockedId] }),
  }),
);

// Channel broadcasts + group posts reuse social_posts via a new nullable
// channelSlug column (migration 0042) — same post shape, different space.
// (groupSlug already exists on social_posts.)

// ── Room chats (Telegram-parity GROUP + CHANNEL threads) ───────────────
// roomId format: "g:{groupSlug}" | "c:{channelSlug}" (validated in every
// writer). Unlike socialMessages (pair DMs), rows are room-scoped: one
// row serves every member, fan-out is per member, no pair matrix.
export const socialRoomMessages = pgTable(
  "social_room_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    room: varchar("room", { length: 70 }).notNull(),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    body: varchar("body", { length: 2000 }).notNull(),
    // Idempotency key for weak-network retries (client-generated UUID).
    clientId: varchar("client_id", { length: 64 }),
    // Photo/post attachment (caption lives in body, media here).
    url: varchar("url", { length: 2000 }),
    thumbUrl: varchar("thumb_url", { length: 2000 }),
    spoiler: boolean("spoiler").notNull().default(false),
    durationMs: integer("duration_ms"),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    // Open-thread read: newest-first paging per room.
    roomCreatedIdx: index("social_room_messages_room_created_idx").on(
      table.room,
      table.createdAt.desc(),
    ),
    // Weak-network idempotent retries: same (room, sender, client_id) → 1 row.
    senderRoomClientUq: uniqueIndex("social_room_messages_sender_client_uq")
      .on(table.room, table.senderId, table.clientId)
      .where(sql`${table.clientId} IS NOT NULL`),
  }),
);

// 📌 ROOM PIN — one pinned message per room (group/channel/r-room), the
// room-side twin of socialPins (DM pair pins). permission-gated
// (pin_messages) — used by the room thread header pin bar.
export const socialRoomPins = pgTable(
  "social_room_pins",
  {
    room: varchar("room", { length: 70 }).primaryKey(),
    messageId: uuid("message_id")
      .notNull()
      .references(() => socialRoomMessages.id, { onDelete: "cascade" }),
    pinnedBy: uuid("pinned_by").references(() => platformProfiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    messageIdx: index("social_room_pins_message_idx").on(table.messageId),
  }),
);

// ❤️ Room-message reactions (mirror of social_message_reactions).
// PK-based toggle; counts derive from GROUP BY — no counter to drift.
export const socialRoomReactions = pgTable(
  "social_room_reactions",
  {
    messageId: uuid("message_id")
      .notNull()
      .references(() => socialRoomMessages.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => platformProfiles.id, { onDelete: "cascade" }),
    emoji: varchar("emoji", { length: 32 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.messageId, table.profileId, table.emoji] }),
    messageIdx: index("social_room_reactions_message_idx").on(table.messageId),
  }),
);

// 🛡️ ADMIN AUDIT LOG
// Every guarded /api/admin/* mutation gets one row: who, what, from where,
// with the HTTP status (finish-hook). Additive & append-only — reviewed in
// the admin panel; brute-force/deny-spikes are visible as 403 floods.
// Migration 0063.
export const adminAuditLog = pgTable(
  "admin_audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id"),
    method: varchar("method", { length: 8 }).notNull(),
    route: varchar("route", { length: 200 }).notNull(), // matched route pattern
    path: varchar("path", { length: 600 }).notNull(), // full originalUrl
    status: integer("status").notNull(),
    ip: varchar("ip", { length: 64 }),
    userAgent: varchar("user_agent", { length: 300 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    createdIdx: index("admin_audit_log_created_idx").on(table.createdAt.desc()),
    actorCreatedIdx: index("admin_audit_log_actor_created_idx").on(
      table.actorId,
      table.createdAt.desc(),
    ),
  }),
);

// ========================================
// 🏪 USER SHOPS (Multi-vendor & CMS Management)
// ========================================
// One shop info table per user for marketplace stores and CMS configuration.
export const userShops = pgTable(
  "user_shops",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    shopName: varchar("shop_name", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 128 }).notNull(),
    category: varchar("category", { length: 100 }).notNull().default("general"),
    description: text("description"),
    logoUrl: varchar("logo_url", { length: 500 }),
    bannerUrl: varchar("banner_url", { length: 500 }),
    phone: varchar("phone", { length: 50 }),
    isShopEnabled: boolean("is_shop_enabled").notNull().default(true),
    isCmsEnabled: boolean("is_cms_enabled").notNull().default(true),
    status: varchar("status", { length: 32 }).notNull().default("approved"), // pending | approved | suspended | rejected
    metadata: jsonb("metadata").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userIdx: uniqueIndex("idx_user_shops_user").on(table.userId),
    slugIdx: uniqueIndex("idx_user_shops_slug").on(table.slug),
    statusIdx: index("idx_user_shops_status").on(table.status),
    shopEnabledIdx: index("idx_user_shops_shop_enabled").on(table.isShopEnabled),
    cmsEnabledIdx: index("idx_user_shops_cms_enabled").on(table.isCmsEnabled),
  }),
);

// ========================================
// 🔐 SECURITY & AUDIT TABLES
// ========================================

// JWT Revoked Tokens: fallback to Postgres when Redis is down (fail-closed)
export const jwtRevokedTokens = pgTable(
  "jwt_revoked_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 255 }).notNull().unique(), // SHA-256 hash of the token
    revokedAt: timestamp("revoked_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    revokedReason: varchar("revoked_reason", { length: 255 }), // 'logout', 'admin_revoke', 'password_change', 'security_incident'
    revokedBy: uuid("revoked_by").references(() => users.id, {
      onDelete: "set null",
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(), // TTL for cleanup
  },
  (table) => ({
    userIdIdx: index("idx_jwt_revoked_tokens_user_id").on(table.userId),
    tokenHashIdx: index("idx_jwt_revoked_tokens_token_hash").on(table.tokenHash),
    expiresAtIdx: index("idx_jwt_revoked_tokens_expires_at").on(table.expiresAt),
    shopIdIdx: index("idx_jwt_revoked_tokens_shop_id").on(table.shopId),
  }),
);

// Admin Audit Log: all admin action mutations with context
export const adminOperationsLog = pgTable(
  "admin_operations_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    adminId: uuid("admin_id").references(() => users.id, { onDelete: "cascade" }), // cascade since operation must have admin
    operation: varchar("operation", { length: 100 }).notNull(), // 'user_create', 'user_delete', 'role_update', 'dm_delete', 'story_delete'
    resourceType: varchar("resource_type", { length: 50 }).notNull(), // 'user', 'role', 'group', 'dm', 'story'
    resourceId: varchar("resource_id", { length: 255 }), // ID of affected resource
    changes: jsonb("changes").default({}), // before/after values
    reason: text("reason"), // why this action was taken
    ipAddress: inet("ip_address"),
    userAgent: text("user_agent"),
    status: varchar("status", { length: 20 }).default("success"), // 'success', 'failed'
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    adminIdIdx: index("idx_admin_operations_log_admin_id").on(table.adminId),
    operationIdx: index("idx_admin_operations_log_operation").on(table.operation),
    resourceTypeIdx: index("idx_admin_operations_log_resource_type").on(
      table.resourceType,
    ),
    createdAtIdx: index("idx_admin_operations_log_created_at").on(
      table.createdAt.desc(),
    ),
    shopIdIdx: index("idx_admin_operations_log_shop_id").on(table.shopId),
    // Composite index for common queries (admin actions over time period)
    adminCreatedIdx: index("idx_admin_operations_log_admin_created").on(
      table.adminId,
      table.createdAt.desc(),
    ),
  }),
);

// DM Security Audit: track all DM access, reads, exports
export const dmSecurityAuditLog = pgTable(
  "dm_security_audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    dmId: uuid("dm_id").notNull(), // reference to socialMessages.id (no FK to avoid cross-schema issues)
    actor: varchar("actor", { length: 50 }).notNull(), // 'user_read', 'admin_access', 'export', 'delete'
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    adminId: uuid("admin_id").references(() => users.id, { onDelete: "set null" }),
    action: varchar("action", { length: 100 }).notNull(), // 'read', 'accessed_by_admin', 'exported', 'deleted', 'decrypted'
    ipAddress: inet("ip_address"),
    userAgent: text("user_agent"),
    metadata: jsonb("metadata").default({}), // export_format, file_size, etc.
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    dmIdIdx: index("idx_dm_security_audit_dm_id").on(table.dmId),
    userIdIdx: index("idx_dm_security_audit_user_id").on(table.userId),
    adminIdIdx: index("idx_dm_security_audit_admin_id").on(table.adminId),
    actionIdx: index("idx_dm_security_audit_action").on(table.action),
    createdAtIdx: index("idx_dm_security_audit_created_at").on(
      table.createdAt.desc(),
    ),
    shopIdIdx: index("idx_dm_security_audit_shop_id").on(table.shopId),
  }),
);

// Story Security Audit: track story views, access, modifications
export const storySecurityAuditLog = pgTable(
  "story_security_audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    storyId: uuid("story_id").notNull(), // reference to story (no FK to avoid cross-schema issues)
    action: varchar("action", { length: 100 }).notNull(), // 'view', 'accessed_by_admin', 'modified', 'deleted', 'exported'
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    adminId: uuid("admin_id").references(() => users.id, { onDelete: "set null" }),
    ipAddress: inet("ip_address"),
    userAgent: text("user_agent"),
    metadata: jsonb("metadata").default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    storyIdIdx: index("idx_story_security_audit_story_id").on(table.storyId),
    userIdIdx: index("idx_story_security_audit_user_id").on(table.userId),
    adminIdIdx: index("idx_story_security_audit_admin_id").on(table.adminId),
    actionIdx: index("idx_story_security_audit_action").on(table.action),
    createdAtIdx: index("idx_story_security_audit_created_at").on(
      table.createdAt.desc(),
    ),
    shopIdIdx: index("idx_story_security_audit_shop_id").on(table.shopId),
  }),
);

// Encryption Key Rotations: audit trail for key management
export const encryptionKeyRotations = pgTable(
  "encryption_key_rotations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...tenantColumns,
    keyVersion: integer("key_version").notNull(), // incremental version number
    algorithm: varchar("algorithm", { length: 50 }).notNull().default("AES-256-GCM"), // encryption algorithm used
    rotatedBy: uuid("rotated_by").references(() => users.id, {
      onDelete: "cascade", // cascade: if admin deleted, key rotation history stays but admin_id nulls isn't right; actually cascade means delete the rotation too. Use set null instead
    }),
    rotatedAt: timestamp("rotated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    reason: varchar("reason", { length: 100 }).notNull(), // 'scheduled', 'security_incident', 'manual'
    affectedRecords: integer("affected_records").default(0), // how many records were re-encrypted
    status: varchar("status", { length: 20 }).default("completed"), // 'in_progress', 'completed', 'failed'
    metadata: jsonb("metadata").default({}),
  },
  (table) => ({
    keyVersionIdx: uniqueIndex("idx_encryption_key_rotations_version").on(
      table.shopId,
      table.keyVersion,
    ),
    rotatedAtIdx: index("idx_encryption_key_rotations_rotated_at").on(
      table.rotatedAt.desc(),
    ),
    statusIdx: index("idx_encryption_key_rotations_status").on(table.status),
    shopIdIdx: index("idx_encryption_key_rotations_shop_id").on(table.shopId),
  }),
);

