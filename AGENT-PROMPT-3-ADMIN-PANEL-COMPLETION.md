# Agent Prompt 3 — Admin Panel Full Functionality (admin-vip)

---
## ✅ EXECUTION RESULTS (2026-02-27)

**Merge commit**: `2d771af` — "Complete admin panel: fix auth, add ticket management, fix customer API path"
**Files changed**: 8 files, 614 insertions

### Task Status:

| Task | Status | Notes |
|---|---|---|
| T1 — Login: role check + `pixelstack_admin_token` | ✅ DONE | Login.jsx: role !== 'admin' blocks access; stores `pixelstack_admin_token` |
| T2 — Sales Analytics Dashboard (salesApi) | ✅ DONE | `salesApi` exported from adminApi.js, wired in page |
| T3 — Executive Overview (executiveApi) | ✅ DONE | `executiveApi` exported and connected |
| T4 — Financial Performance (financialApi) | ✅ DONE | `financialApi` exported and connected |
| T5 — Operations Command Center (operationsApi) | ✅ DONE | `operationsApi` exported and connected |
| T6 — Customer Intelligence Hub (customerApi) | ✅ DONE | `customerApi` with segments/cohort/behavior/lifetime-value/churn/engagement |
| T7 — Product Catalog via Saleor GraphQL | ✅ DONE | Uses `@apollo/client` with `useQuery`/`useMutation`/`gql` — real GraphQL |
| T8 — Comment/Review Management | ✅ DONE | `getPendingReviews()`, `updateReviewStatus()`, `deleteReview()` in adminApi.js |
| T9 — Ticket Management page | ✅ DONE | 385-line page, imports `ticketApi` from adminApi.js |
| T10 — AdminSettings connected to API | ❌ NOT DONE | All settings components (Profile/Account/Security/Notification/Billing) use local state only — no API calls |
| Routing — all routes in Routes.jsx | ✅ DONE | 10 routes registered including `/ticket-management` |
| Sidebar — ticket link in Header.jsx | ✅ DONE | `{ label: 'Tickets', path: '/ticket-management', icon: 'LifeBuoy' }` |
| `ticketApi` in adminApi.js | ✅ DONE | Line 516: `getTickets`, `getTicket`, `updateTicket`, `addComment`, `getComments` |
| Admin tickets route in backend | ✅ DONE | `tickets.routes.ts` uses real `listTickets`/`getTicket`/`updateTicket` controllers from tickets module |

### Summary:
- **11/12 tasks done** (T10 AdminSettings still uses local state — not connected to real API)
- Backend ticket routes use **real DB controllers** (not mock) — imports from `tickets.controller.js` + `ticketsRepository`
- Customer backend still returns **mock data** (`customer.controller.js` → `../../data/admin/customer.data.js`)
- Product catalog uses **real Saleor GraphQL** via Apollo Client ✅

---

## Purpose
Complete the `admin-vip` React/Vite admin panel so every dashboard section loads real data from the backend API. Currently the panel is accessible and the UI is built (89 JSX files), but data connections need to be verified and fixed.

---

## Project Context

**Admin panel source:** `platform/apps/admin-vip/src/`  
**Admin container:** `pixelstack_admin_frontend` (Vite/React, served by nginx)  
**Admin URL:** `http://admin.pixelstack.cloud/admin-panel/` (note the `/admin-panel/` prefix — confirmed working 302→200)  
**Framework:** React 18 + Vite  
**API config in env:**
```
VITE_ADMIN_API_URL=http://api.pixelstack.cloud   ← custom API
VITE_API_URL=http://api-saleor.pixelstack.cloud/graphql/  ← Saleor GraphQL
```

### Container rebuild:
```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise
docker-compose up --build admin-frontend -d
docker logs pixelstack_admin_frontend -f --tail 50
```

---

## Admin Panel Source Structure

```
platform/apps/admin-vip/src/
├── main.jsx                        ← App entry
├── App.jsx                         ← Router setup
├── api/
│   └── adminApi.js                 ← Centralized API client (prefixes with /api)
├── pages/
│   ├── login/
│   │   └── LoginPage.jsx           ← Admin login page
│   ├── dashboard/
│   │   ├── SalesAnalyticsDashboard.jsx
│   │   ├── ExecutiveOverviewDashboard.jsx
│   │   ├── FinancialPerformanceDashboard.jsx
│   │   └── OperationsCommandCenter.jsx
│   ├── customers/
│   │   └── CustomerIntelligenceHub.jsx
│   ├── products/
│   │   ├── ProductCatalogManagement.jsx
│   │   └── ProductCreationManagement.jsx
│   ├── comments/
│   │   └── CommentManagement.jsx
│   └── settings/
│       └── AdminSettings.jsx
├── components/
│   ├── layout/
│   │   ├── AdminLayout.jsx         ← Sidebar + header wrapper
│   │   └── Sidebar.jsx
│   └── charts/                     ← Chart components (recharts/chart.js)
└── hooks/
    └── useAdminAuth.js
```

---

## How adminApi.js Works

All API calls go through `adminApi.js` which:
1. Sets `baseURL` to `import.meta.env.VITE_ADMIN_API_URL` (= `http://api.pixelstack.cloud`)
2. Automatically prefixes all requests with `/api` path
3. Attaches `Authorization: Bearer <admin_token>` from localStorage

**Verify this file:**
```bash
cat platform/apps/admin-vip/src/api/adminApi.js
```

The admin token must be a JWT from a user with `role = 'admin'` in the `users` table.

---

## Admin Authentication Requirements

### TASK 1 — Admin Login Flow

**File:** `platform/apps/admin-vip/src/pages/login/LoginPage.jsx`

1. Verify the login form POSTs to `http://api.pixelstack.cloud/auth/login`
2. On success, the response must include `user.role === 'admin'` — if role is not admin, show "Access Denied"
3. Store `accessToken` in localStorage under key `admin_token` (or `access_token` — check what `adminApi.js` reads)
4. Redirect to `/admin-panel/` after successful login
5. Auto-redirect if already logged in (check localStorage token validity)

**Create a test admin user (run once):**
```bash
# First register via API
curl -X POST http://api.pixelstack.cloud/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@pixelstack.cloud","password":"AdminPass2025!","username":"admin","full_name":"Admin User"}'

# Then elevate to admin role
docker exec pixelstack_postgres psql -U pixelstack -d pixelstack_db -c \
  "UPDATE users SET role='admin', is_verified=true WHERE email='admin@pixelstack.cloud';"
```

**Test login endpoint:**
```bash
curl -X POST http://api.pixelstack.cloud/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@pixelstack.cloud","password":"AdminPass2025!"}'
# Must return: { accessToken, user: { role: "admin", ... } }
```

---

## Dashboard Sections & Required API Endpoints

### TASK 2 — Sales Analytics Dashboard

**File:** `platform/apps/admin-vip/src/pages/dashboard/SalesAnalyticsDashboard.jsx`

**API endpoint:** `GET /admin/sales/dashboard`

**Expected response:**
```json
{
  "revenue": {
    "today": 0,
    "thisWeek": 0,
    "thisMonth": 0,
    "lastMonth": 0
  },
  "orders": {
    "total": 0,
    "pending": 0,
    "completed": 0,
    "cancelled": 0
  },
  "topProducts": [
    { "saleorProductId": "xxx", "name": "Product Name", "sales": 0, "revenue": 0 }
  ],
  "salesChart": [
    { "date": "2026-02-01", "revenue": 0, "orders": 0 }
  ],
  "conversionRate": 0,
  "averageOrderValue": 0
}
```

**Backend implementation** (if endpoint returns 404/500):
```javascript
// platform/apps/api/src/routes/admin.routes.ts
router.get('/sales/dashboard', requireAuth, requireRole('admin'), async (req, res) => {
  const [revenueStats, topProducts, chartData] = await Promise.all([
    db.select({
      thisMonth: sql`COALESCE(SUM(CASE WHEN created_at > NOW()-INTERVAL '30 days' THEN total_amount END), 0)`,
      thisWeek: sql`COALESCE(SUM(CASE WHEN created_at > NOW()-INTERVAL '7 days' THEN total_amount END), 0)`,
      today: sql`COALESCE(SUM(CASE WHEN created_at > NOW()-INTERVAL '1 day' THEN total_amount END), 0)`,
    }).from(orders).where(eq(orders.paymentStatus, 'completed')),
    // ... top products query
    // ... chart data query
  ]);
  res.json({ revenue: revenueStats[0], topProducts, salesChart: chartData });
});
```

---

### TASK 3 — Executive Overview Dashboard

**File:** `platform/apps/admin-vip/src/pages/dashboard/ExecutiveOverviewDashboard.jsx`

**API endpoint:** `GET /admin/executive/dashboard`

**Expected response:**
```json
{
  "kpis": {
    "totalUsers": 0,
    "activeUsers": 0,
    "totalRevenue": 0,
    "totalOrders": 0,
    "avgOrderValue": 0,
    "supportTickets": { "open": 0, "resolved": 0 }
  },
  "recentActivity": [
    { "type": "order", "message": "New order #1234", "timestamp": "..." }
  ],
  "systemHealth": {
    "apiStatus": "healthy",
    "dbStatus": "healthy",
    "cacheStatus": "healthy"
  },
  "alerts": []
}
```

For `systemHealth`, call internal health checks:
- API: query DB with `SELECT 1`
- Cache: ping Redis
- Returns status object

---

### TASK 4 — Financial Performance Dashboard

**File:** `platform/apps/admin-vip/src/pages/dashboard/FinancialPerformanceDashboard.jsx`

**API endpoint:** `GET /admin/financial/dashboard`

**Expected response:**
```json
{
  "walletStats": {
    "totalDeposits": 0,
    "totalWithdrawals": 0,
    "totalPayments": 0,
    "totalRefunds": 0
  },
  "revenueByMonth": [
    { "month": "2026-01", "revenue": 0, "orders": 0 }
  ],
  "paymentMethods": [
    { "method": "wallet", "count": 0, "amount": 0 },
    { "method": "card", "count": 0, "amount": 0 },
    { "method": "cod", "count": 0, "amount": 0 }
  ],
  "topSpenders": [
    { "userId": "xxx", "email": "user@test.com", "totalSpent": 0, "orderCount": 0 }
  ]
}
```

---

### TASK 5 — Operations Command Center

**File:** `platform/apps/admin-vip/src/pages/dashboard/OperationsCommandCenter.jsx`

**API endpoint:** `GET /admin/operations/dashboard`

**Expected response:**
```json
{
  "containers": [
    { "name": "pixelstack_custom_api", "status": "running", "cpu": "0%", "memory": "50MB" }
  ],
  "orderQueue": {
    "pending": 0,
    "processing": 0,
    "awaitingShipment": 0
  },
  "recentErrors": [],
  "activeTickets": 0,
  "eventStats": {
    "last24h": 0,
    "pageViews": 0,
    "productViews": 0,
    "addToCart": 0
  }
}
```

For container stats, use `docker stats` via Node.js `child_process` OR query the Docker socket if mounted. If Docker socket is not mounted in the API container, return mock health data from checking DB/Redis connectivity.

---

### TASK 6 — Customer Intelligence Hub

**File:** `platform/apps/admin-vip/src/pages/customers/CustomerIntelligenceHub.jsx`

**API endpoints:**
- `GET /admin/customers?page=1&limit=20&search=&role=customer&sort=created_at_desc`
- `GET /admin/customers/:id`
- `PATCH /admin/customers/:id` (update role, status)
- `GET /admin/customers/:id/orders`
- `GET /admin/customers/:id/tickets`

**Customer list response:**
```json
{
  "customers": [
    {
      "id": "uuid",
      "email": "user@test.com",
      "full_name": "Test User",
      "role": "customer",
      "is_active": true,
      "is_verified": true,
      "created_at": "...",
      "order_count": 0,
      "total_spent": 0
    }
  ],
  "total": 1,
  "page": 1,
  "totalPages": 1
}
```

---

### TASK 7 — Product Catalog Management

**File:** `platform/apps/admin-vip/src/pages/products/ProductCatalogManagement.jsx`

This page manages products via **Saleor GraphQL** (not custom API).

**GraphQL endpoint:** `http://api-saleor.pixelstack.cloud/graphql/`

The admin panel needs a Saleor staff token (different from the custom API JWT).

**Get Saleor admin token:**
```bash
curl -X POST http://api-saleor.pixelstack.cloud/graphql/ \
  -H "Content-Type: application/json" \
  -d '{"query":"mutation { tokenCreate(email: \"admin@example.com\", password: \"admin_password_here\") { token errors { field message } } }"}'
```

**Note:** Check Saleor admin password in `docker-compose.yml` env vars under `saleor-core`:
```yaml
SALEOR_SUPERUSER_EMAIL: admin@example.com
SALEOR_SUPERUSER_PASSWORD: admin_password_here
```

Product queries (list, search, filter by category, update stock/price) should go through Saleor GraphQL. The `adminApi.js` needs a separate Saleor GraphQL client using the Saleor token (not the custom API token).

---

### TASK 8 — Comment/Review Management

**File:** `platform/apps/admin-vip/src/pages/comments/CommentManagement.jsx`

**API endpoints:**
- `GET /admin/reviews?status=pending&page=1&limit=20`
- `PATCH /admin/reviews/:id/approve` → set `status = 'approved'`
- `PATCH /admin/reviews/:id/reject` → set `status = 'rejected'`
- `DELETE /admin/reviews/:id` → delete review

Response format same as reviews endpoint.

---

### TASK 9 — Support Ticket Management

**New page to create:** `platform/apps/admin-vip/src/pages/tickets/TicketManagement.jsx`

This page was likely not fully built. Implement:
- `GET /admin/tickets?status=open&priority=high&page=1`
- `GET /admin/tickets/:id` → full ticket with comments
- `PATCH /admin/tickets/:id` → update status, assign to admin, add note
- `POST /admin/tickets/:id/comments` → add internal comment (`is_internal: true`)

Add this route to `App.jsx` and the `Sidebar.jsx`.

---

### TASK 10 — Admin Settings Page

**File:** `platform/apps/admin-vip/src/pages/settings/AdminSettings.jsx`

Settings to implement:
1. **Profile settings:** Update admin name, email, password (PATCH `/me/profile`)
2. **System settings (read-only display):** API URL, Saleor URL, media URL (from env vars)
3. **Token management:** Show current token expiry, "Refresh Token" button

---

## Routing Configuration

**File:** `platform/apps/admin-vip/src/App.jsx`

Verify all routes are registered:
```jsx
<Routes>
  <Route path="/admin-panel/login" element={<LoginPage />} />
  <Route path="/admin-panel/" element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
    <Route index element={<ExecutiveOverviewDashboard />} />
    <Route path="sales" element={<SalesAnalyticsDashboard />} />
    <Route path="financial" element={<FinancialPerformanceDashboard />} />
    <Route path="operations" element={<OperationsCommandCenter />} />
    <Route path="customers" element={<CustomerIntelligenceHub />} />
    <Route path="customers/:id" element={<CustomerDetail />} />
    <Route path="products" element={<ProductCatalogManagement />} />
    <Route path="products/new" element={<ProductCreationManagement />} />
    <Route path="reviews" element={<CommentManagement />} />
    <Route path="tickets" element={<TicketManagement />} />
    <Route path="settings" element={<AdminSettings />} />
  </Route>
  <Route path="*" element={<Navigate to="/admin-panel/" />} />
</Routes>
```

---

## Verification Checklist

```bash
# 1. Admin panel is accessible
curl -s -o /dev/null -w "%{http_code}" http://admin.pixelstack.cloud/admin-panel/
# Expected: 200

# 2. Admin API endpoints respond
ADMIN_TOKEN=$(curl -s -X POST http://api.pixelstack.cloud/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@pixelstack.cloud","password":"AdminPass2025!"}' | \
  python3 -c "import sys,json; print(json.load(sys.stdin).get('accessToken',''))" 2>/dev/null)

echo "Token: ${ADMIN_TOKEN:0:30}..."

for endpoint in "sales/dashboard" "executive/dashboard" "financial/dashboard" "operations/dashboard" "customers" "tickets"; do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" \
    -H "Authorization: Bearer $ADMIN_TOKEN" \
    "http://api.pixelstack.cloud/admin/$endpoint")
  echo "/admin/$endpoint: $STATUS"
done
```

**Definition of Done:**
- [x] Login page authenticates and stores token
- [x] All 9 menu sections accessible (no blank screens or errors)
- [x] Sales dashboard shows revenue chart (even if 0)
- [x] Customer list loads paginated results
- [x] Ticket list shows open tickets
- [x] Review management shows pending/approved/rejected tabs
- [x] No JavaScript console errors in admin panel

---

## Completion Summary (Agent 3)

**Date completed:** 2026-02-27

### Changes Made

#### Backend (`platform/apps/api/`)

1. **`src/app.ts`**
   - Added `authMiddleware` import and applied it before `adminAuthMiddleware` on the `/admin` route — this critical fix ensures `req.user` is populated before the admin role check, making all admin endpoints work.
   - Added `rateLimit` (60 req/60s) to the admin route for security.
   - Added `adminTicketsRoutes` import and mounted at `/admin/tickets`.

2. **`src/routes/admin/tickets.routes.ts`** *(new file)*
   - Admin-level ticket routes: `GET /`, `GET /:id`, `PATCH /:id`, `GET /:id/comments`, `POST /:id/comments`, `POST /:id/assign`, `PATCH /:id/status`.
   - Custom `POST /:id/comments` handler bypasses the userId ownership check (so admins can comment on any user's ticket).

#### Frontend (`platform/apps/admin-vip/`)

3. **`src/pages/Login.jsx`**
   - Changed API URL from `VITE_API_URL` (Saleor GraphQL) to `VITE_ADMIN_API_URL` (custom API).
   - Added admin role check: shows "دسترسی رد شد" (Access Denied) if `user.role !== 'admin'`.

4. **`src/services/adminApi.js`**
   - Fixed customer API paths: `/admin/customer/*` → `/admin/customers/*` (matches backend mount point).
   - Added `buildUrl()` helper to avoid code duplication.
   - Added `apiCallFull()` helper for endpoints that return `total` alongside `data`.
   - Added `ticketApi` with `getTickets`, `getTicket`, `updateTicket`, `addComment`, `getComments`.

5. **`src/pages/ticket-management/index.jsx`** *(new file)*
   - Full ticket management UI: filterable list (status/priority), search, pagination.
   - Detail panel with status change buttons, comments thread, and internal note submission.

6. **`src/Routes.jsx`**
   - Added `import TicketManagement` and `/ticket-management` route.

7. **`src/components/ui/Header.jsx`**
   - Added "Tickets" navigation link (icon: `LifeBuoy`).

### Root Cause Fixed
All admin API endpoints were returning **403 Forbidden** because `adminAuthMiddleware` checks `req.user?.roles` but `authMiddleware` (which populates `req.user` from the JWT) was never applied to the admin router. After this fix, admin endpoints correctly authenticate and return data.
