# 🔥 IgniteStack - معماری کامل پلتفرم

> **آخرین بروزرسانی:** 30 اکتبر 2025  
> **نسخه:** 2.0.0  
> **وضعیت:** Production Ready

---

## 📋 فهرست مطالب

1. [نمای کلی پروژه](#نمای-کلی-پروژه)
2. [معماری سیستم](#معماری-سیستم)
3. [لایه Frontend](#لایه-frontend)
4. [لایه Backend](#لایه-backend)
5. [لایه Database](#لایه-database)
6. [لایه Infrastructure](#لایه-infrastructure)
7. [Monorepo Structure](#monorepo-structure)
8. [Docker Services](#docker-services)
9. [Nginx Routing](#nginx-routing)
10. [CLI Tools](#cli-tools)
11. [جزئیات فنی](#جزئیات-فنی)
12. [دیاگرام‌های معماری](#دیاگرام-های-معماری)

---

## 🎯 نمای کلی پروژه

### توضیحات کلی

**IgniteStack** یک پلتفرم یکپارچه و production-ready برای راه‌اندازی سریع پروژه‌های e-commerce و وب‌سایت‌های پیچیده است که بر اساس معماری **Microservices** و **Monorepo** طراحی شده است.

این پلتفرم ترکیبی از بهترین ابزارهای مدرن وب را ارائه می‌دهد:
- **Headless CMS** برای مدیریت محتوا (Strapi v5)
- **E-commerce Engine** قدرتمند با GraphQL (Saleor 3.22)
- **Custom API** انعطاف‌پذیر با Node.js و Express
- **Frontend Frameworks** مدرن (Next.js 15 و React 19)
- **Database Infrastructure** مقیاس‌پذیر (PostgreSQL, MongoDB, Redis)
- **Containerization** کامل با Docker Compose
- **Reverse Proxy** حرفه‌ای با Nginx

### اهداف اصلی

#### 1. **کاهش زمان توسعه (Time to Market)**
- راه‌اندازی پروژه در کمتر از 30 دقیقه با یک دستور
- پیکربندی‌های از پیش آماده برای تمام سرویس‌ها
- CLI Tools قدرتمند برای مدیریت سریع

#### 2. **مقیاس‌پذیری (Scalability)**
- معماری Microservices برای رشد آینده
- پشتیبانی از Load Balancing
- امکان افزودن سرویس‌های جدید بدون تغییر در کدهای موجود

#### 3. **قابلیت نگهداری (Maintainability)**
- ساختار Monorepo با pnpm workspaces
- Clean Architecture در تمام سرویس‌ها
- مستندسازی کامل و جامع

#### 4. **امنیت (Security)**
- JWT-based Authentication
- Rate Limiting و DDoS Protection
- CORS Configuration دقیق
- Security Headers در Nginx

#### 5. **Developer Experience**
- Hot Reload در تمام سرویس‌ها
- TypeScript Support
- Shared Packages برای کدهای مشترک
- CLI Tools تعاملی با UI زیبا

### تکنولوژی‌های استفاده شده

#### **Frontend Stack**
| تکنولوژی | نسخه | کاربرد |
|---------|------|--------|
| Next.js | 15.4.5 | فریمورک اصلی وب‌سایت |
| React | 19.1.0 | کتابخانه UI |
| Vite | 5.4.11 | Build Tool برای Admin Panel |
| TypeScript | 5.x | Type Safety |
| Tailwind CSS | 3.4.17 | Styling Framework |
| Framer Motion | 11.0.0 | Animation Library |
| Apollo Client | 3.13.8 | GraphQL Client |
| Recharts | 2.15.2 | Charting Library |

#### **Backend Stack**
| تکنولوژی | نسخه | کاربرد |
|---------|------|--------|
| Node.js | 18.x | Runtime Environment |
| Express.js | 4.19.2 | Web Framework |
| Strapi | 5.19.0 | Headless CMS |
| Saleor | 3.22 | E-commerce Engine |
| GraphQL | 16.11.0 | API Query Language |
| Mongoose | 8.5.1 | MongoDB ODM |

#### **Database Stack**
| تکنولوژی | نسخه | کاربرد |
|---------|------|--------|
| MongoDB | 6.0 | NoSQL Database (Custom API) |
| PostgreSQL | 15 | Relational Database (Saleor) |
| Redis | 7.0 | Cache & Sessions |
| SQLite | 3.x | Strapi Development DB |
| ClickHouse | Latest | Analytics (Optional) |
| MinIO | Latest | Object Storage (Optional) |

#### **Infrastructure Stack**
| تکنولوژی | نسخه | کاربرد |
|---------|------|--------|
| Docker | Latest | Containerization |
| Docker Compose | Latest | Multi-container Orchestration |
| Nginx | 1.25 | Reverse Proxy & Load Balancer |
| Jaeger | Latest | Distributed Tracing |
| Mailpit | Latest | Email Testing |

#### **Development Tools**
| ابزار | کاربرد |
|------|--------|
| pnpm | Package Manager |
| Bash Scripts | Automation & CLI |
| Git | Version Control |
| ESLint | Code Linting |
| Prettier | Code Formatting |

#### **Authentication & Security**
- **JWT** (jsonwebtoken 9.0.2)
- **bcrypt** (5.1.1) - Password Hashing
- **Google OAuth 2.0** - Social Login
- **Express Rate Limit** (7.5.1) - DDoS Protection
- **express-validator** (7.2.1) - Input Validation
- **CORS** - Cross-Origin Resource Sharing

---

## 🏗️ معماری سیستم

### نمای کلی معماری

IgniteStack از یک **معماری لایه‌ای (Layered Architecture)** ترکیب شده با **Microservices** استفاده می‌کند. این معماری شامل 5 لایه اصلی است:

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER                                │
│                   (Browser / Mobile / Desktop)                      │
└──────────────────────────────┬──────────────────────────────────────┘
                               │ HTTP/HTTPS
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    REVERSE PROXY LAYER                              │
│                         Nginx (Port 80/443)                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  • Load Balancing        • SSL Termination                   │  │
│  │  • CORS Management       • Security Headers                  │  │
│  │  • Request Routing       • Compression                       │  │
│  └──────────────────────────────────────────────────────────────┘  │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
              ┌────────────────┴────────────────┐
              ▼                                  ▼
┌─────────────────────────────────┐   ┌─────────────────────────────┐
│     FRONTEND LAYER              │   │    BACKEND LAYER            │
├─────────────────────────────────┤   ├─────────────────────────────┤
│ • Web (Next.js) - Port 3001    │   │ • Custom API - Port 3000    │
│ • Admin Panel - Port 5174      │◄──┤ • Saleor API - Port 8000    │
│ • Server Control - Port 5173   │   │ • Strapi CMS - Port 1337    │
│ • Saleor Dashboard - Port 9000 │   │ • Saleor Worker (Celery)    │
└─────────────────────────────────┘   └────────────┬────────────────┘
                                                    │
                               ┌────────────────────┴────────────────┐
                               ▼                                     ▼
┌──────────────────────────────────────┐   ┌──────────────────────────────┐
│        DATABASE LAYER                │   │   INFRASTRUCTURE LAYER       │
├──────────────────────────────────────┤   ├──────────────────────────────┤
│ • MongoDB - Port 27017               │   │ • Redis - Port 6379          │
│ • PostgreSQL - Port 5432             │   │ • Jaeger - Port 16686        │
│ • SQLite (Strapi - file-based)       │   │ • Mailpit - Port 8025        │
│ • ClickHouse - Port 8123 (Optional)  │   │ • MinIO - Port 9000 (Opt)    │
└──────────────────────────────────────┘   └──────────────────────────────┘
```

### لایه‌های اصلی

#### **1. Client Layer (لایه کلاینت)**
- مرورگرهای وب (Desktop & Mobile)
- تعامل با کاربران نهایی
- ارسال درخواست‌های HTTP/HTTPS

#### **2. Reverse Proxy Layer (لایه Nginx)**
**مسئولیت‌ها:**
- **مسیریابی هوشمند:** هدایت درخواست‌ها به سرویس مناسب
- **Load Balancing:** توزیع بار بین سرویس‌ها
- **SSL/TLS Termination:** مدیریت HTTPS
- **CORS Management:** کنترل دسترسی Cross-Origin
- **Compression:** فشرده‌سازی gzip/Brotli
- **Security Headers:** افزودن هدرهای امنیتی
- **Rate Limiting:** محدودسازی تعداد درخواست‌ها

**Routing Strategy:**
```
/ ──────────────────────► Web Frontend (Next.js)
/api/ ───────────────────► Custom API (Express)
/admin-panel/ ───────────► Admin Panel (React)
/server/ ────────────────► Server Control Center
/dashboard/ ─────────────► Saleor Dashboard
/graphql/ ───────────────► Saleor GraphQL API
/strapi/ ────────────────► Strapi CMS (Dynamic)
```

#### **3. Frontend Layer (لایه فرانت‌اند)**

**3.1. Web Frontend (Next.js 15)**
- **مسئولیت:** رابط کاربری اصلی وب‌سایت
- **تکنولوژی:** Next.js 15 + React 19 + TypeScript
- **ویژگی‌ها:**
  - Server-Side Rendering (SSR)
  - Static Site Generation (SSG)
  - API Routes
  - Image Optimization
  - Automatic Code Splitting

**3.2. Admin Panel (React + Vite)**
- **مسئولیت:** پنل مدیریت برای ادمین‌ها
- **تکنولوژی:** React 18 + Vite 5 + TypeScript
- **ویژگی‌ها:**
  - Dashboard تحلیلی
  - مدیریت محصولات
  - مدیریت سفارشات
  - گزارش‌گیری

**3.3. Server Control Center**
- **مسئولیت:** مانیتورینگ و کنترل سرور
- **تکنولوژی:** React 19 + Vite 6 + TypeScript
- **ویژگی‌ها:**
  - مشاهده Real-time Logs
  - مدیریت Docker Containers
  - نمایش متریک‌های سیستم
  - AI Assistant با Gemini

**3.4. Saleor Dashboard**
- **مسئولیت:** مدیریت e-commerce
- **تکنولوژی:** Pre-built Saleor Dashboard
- **ویژگی‌ها:**
  - مدیریت کاتالوگ محصولات
  - پردازش سفارشات
  - مدیریت موجودی
  - تنظیمات فروشگاه

#### **4. Backend Layer (لایه بک‌اند)**

**4.1. Custom API (Node.js + Express)**
- **مسئولیت:** هسته اصلی منطق کسب‌وکار
- **Port:** 3000
- **معماری:** Clean Architecture + Repository Pattern
- **ویژگی‌ها:**
  - Authentication & Authorization
  - User Management
  - Custom Business Logic
  - Integration Layer (Saleor + Strapi)
  - Analytics & Tracking
  - Search & Recommendations

**4.2. Saleor API (Django + GraphQL)**
- **مسئولیت:** موتور e-commerce
- **Port:** 8000
- **تکنولوژی:** Python Django + GraphQL
- **ویژگی‌ها:**
  - Product Management
  - Order Processing
  - Payment Gateway Integration
  - Inventory Management
  - Multi-channel Support

**4.3. Strapi CMS**
- **مسئولیت:** مدیریت محتوا
- **Port:** 1337
- **تکنولوژی:** Node.js + Strapi v5
- **ویژگی‌ها:**
  - Content Types Builder
  - Media Library
  - Role-Based Access Control
  - RESTful & GraphQL APIs

#### **5. Database Layer (لایه دیتابیس)**

**5.1. MongoDB**
- **کاربرد:** Primary Database برای Custom API
- **Port:** 27017
- **داده‌های ذخیره شده:**
  - User Profiles & Sessions
  - Custom Business Data
  - Analytics Events
  - Application Logs

**5.2. PostgreSQL**
- **کاربرد:** Primary Database برای Saleor
- **Port:** 5432
- **داده‌های ذخیره شده:**
  - Products & Categories
  - Orders & Transactions
  - Customers & Addresses
  - Inventory Data

**5.3. Redis**
- **کاربرد:** Cache & Session Store
- **Port:** 6379
- **استفاده‌ها:**
  - Session Management
  - API Response Caching
  - Rate Limiting
  - Celery Message Broker

**5.4. SQLite (Strapi)**
- **کاربرد:** Development Database برای Strapi
- **ذخیره‌سازی:** File-based (./database/data.db)

#### **6. Infrastructure Layer**

**6.1. Monitoring & Tracing**
- **Jaeger:** Distributed Tracing (Port 16686)
- **Prometheus:** Metrics Collection (Optional)
- **Grafana:** Visualization (Optional)

**6.2. Development Tools**
- **Mailpit:** Email Testing (Port 8025)
- **Redis Commander:** Redis GUI (Optional)

### جریان داده (Data Flow)

#### **جریان Authentication:**
```
1. User → Nginx → Web Frontend
2. Web Frontend → Nginx → Custom API (/api/auth/login)
3. Custom API → MongoDB (Verify Credentials)
4. Custom API → Generate JWT Token
5. Custom API → Redis (Store Session)
6. Custom API → Web Frontend (Return Token)
7. Web Frontend → Store Token in Cookie/LocalStorage
```

#### **جریان Product Listing:**
```
1. User → Nginx → Web Frontend
2. Web Frontend → Nginx → Custom API (/api/products)
3. Custom API → Saleor GraphQL API (Fetch Products)
4. Saleor API → PostgreSQL (Query Products)
5. PostgreSQL → Saleor API (Return Products)
6. Saleor API → Custom API (GraphQL Response)
7. Custom API → Redis (Cache Response)
8. Custom API → Web Frontend (JSON Response)
9. Web Frontend → Render UI
```

#### **جریان Content Management:**
```
1. Admin → Nginx → Strapi Admin Panel
2. Admin → Create/Update Content
3. Strapi → SQLite/PostgreSQL (Store Content)
4. Strapi → MinIO (Upload Media)
5. Web Frontend → Nginx → Strapi API (/api/content)
6. Strapi → Return Content
7. Web Frontend → Render Content
```

#### **جریان Order Placement:**
```
1. User → Web Frontend (Add to Cart)
2. Web Frontend → Custom API (/api/cart)
3. Custom API → MongoDB (Store Cart State)
4. User → Checkout
5. Web Frontend → Custom API (/api/checkout)
6. Custom API → Saleor GraphQL (Create Order)
7. Saleor → PostgreSQL (Store Order)
8. Saleor → Payment Gateway
9. Payment Gateway → Webhook → Custom API
10. Custom API → Send Confirmation Email
11. Custom API → Analytics Tracking
```

### Network Architecture

**Docker Network:** `ignitestack-network` (Bridge Mode)

**Internal Communication:**
- تمام سرویس‌ها در یک شبکه Docker قرار دارند
- ارتباط داخلی از طریق Container Names
- Port Exposure فقط برای سرویس‌های عمومی

**External Access:**
- فقط Nginx به شبکه خارج متصل است
- تمام درخواست‌ها از طریق Nginx Proxy می‌شوند
- SSL/TLS Termination در لایه Nginx

---

## 💻 لایه Frontend

### 1. Web Frontend (Next.js 15)

#### **مشخصات فنی**
```json
{
  "name": "web",
  "framework": "Next.js 15.4.5",
  "runtime": "React 19.1.0",
  "language": "TypeScript 5.x",
  "buildTool": "Next.js Built-in",
  "port": 3001,
  "containerName": "ignitestack_web_frontend"
}
```

####**ساختار پروژه**
```
apps/web/
├── src/
│   ├── app/                          # App Router (Next.js 13+)
│   │   ├── (auth)/                  # Auth Route Group
│   │   │   ├── account-confirm/
│   │   │   ├── complete-profile/
│   │   │   ├── admin/
│   │   │   └── layout.tsx
│   │   ├── (main)/                  # Main Site Route Group
│   │   │   ├── page.tsx            # Homepage
│   │   │   ├── products/           # Product Listing
│   │   │   ├── product/[slug]/     # Product Detail (Dynamic)
│   │   │   ├── categories/         # Categories
│   │   │   ├── cart/               # Shopping Cart
│   │   │   ├── dashboard/          # User Dashboard
│   │   │   ├── blog/               # Blog Listing
│   │   │   ├── blog/[postSlug]/    # Blog Post Detail
│   │   │   ├── about-us/           # About Page
│   │   │   ├── faq/                # FAQ Page
│   │   │   └── layout.tsx          # Main Layout
│   │   ├── checkout/               # Checkout Flow
│   │   │   └── payment/
│   │   ├── order-success/          # Order Confirmation
│   │   ├── api/                    # API Routes (Server-side)
│   │   ├── layout.tsx              # Root Layout
│   │   ├── globals.css             # Global Styles
│   │   ├── loading.tsx             # Global Loading
│   │   ├── error.tsx               # Error Boundary
│   │   └── not-found.tsx           # 404 Page
│   ├── components/                  # React Components
│   │   ├── layout/                 # Layout Components
│   │   ├── ui/                     # UI Components
│   │   ├── product/                # Product Components
│   │   ├── cart/                   # Cart Components
│   │   └── auth/                   # Auth Components
│   ├── contexts/                    # React Contexts
│   │   ├── AuthContext.tsx         # Authentication State
│   │   └── CartContext.tsx         # Shopping Cart State
│   ├── hooks/                       # Custom Hooks
│   ├── lib/                         # Utility Libraries
│   │   ├── apollo-wrapper.tsx      # Apollo Client Setup
│   │   ├── auth.ts                 # Auth Utilities
│   │   └── utils.ts                # Helper Functions
│   ├── services/                    # API Services
│   ├── types/                       # TypeScript Types
│   ├── models/                      # Data Models
│   └── utils/                       # Utility Functions
├── public/                          # Static Assets
├── next.config.ts                   # Next.js Configuration
├── tailwind.config.js              # Tailwind CSS Config
├── tsconfig.json                   # TypeScript Config
├── package.json
└── Dockerfile                       # Production Build
```

#### **ویژگی‌های کلیدی**

**1. Server-Side Rendering (SSR)**
```typescript
// Automatic SSR برای صفحات داینامیک
export const dynamic = 'force-dynamic';

async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await fetchProduct(params.slug); // Server-side
  return <ProductDetail product={product} />;
}
```

**2. App Router Architecture**
- **Route Groups:** `(auth)` و `(main)` برای سازماندهی بهتر
- **Dynamic Routes:** `[slug]` برای صفحات داینامیک
- **Nested Layouts:** Layout های تو در تو برای هر بخش
- **Loading States:** `loading.tsx` برای UX بهتر
- **Error Handling:** `error.tsx` برای مدیریت خطاها

**3. State Management**
- **React Context API** برای Auth و Cart
- **Apollo Client** برای GraphQL State Management
- **Server Components** برای کاهش JavaScript سمت کلاینت

**4. Styling System**
```typescript
// Tailwind CSS + Custom Design System
"@tailwindcss/aspect-ratio": "^0.4.2",
"@tailwindcss/container-queries": "^0.1.1",
"@tailwindcss/forms": "^0.5.9",
"@tailwindcss/typography": "^0.5.16",
"tailwindcss-animate": "^1.0.7",
"tailwindcss-elevation": "^2.0.0",
"tailwindcss-fluid-type": "^2.0.7"
```

**5. Animation & Interactions**
- **Framer Motion** (v11.0.0) برای انیمیشن‌های پیچیده
- **GSAP** (v3.13.0) برای انیمیشن‌های High-performance
- **React Confetti** برای جشن‌های خرید
- **Swiper** (v11.1.4) برای اسلایدرها

**6. GraphQL Integration**
```typescript
// Apollo Client Setup
import { ApolloClient, InMemoryCache, createHttpLink } from '@apollo/client';

const apolloClient = new ApolloClient({
  link: createHttpLink({
    uri: process.env.NEXT_PUBLIC_SALEOR_API_URL,
    credentials: 'include'
  }),
  cache: new InMemoryCache()
});
```

**7. Authentication Flow**
```typescript
// AuthContext.tsx
const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children, initialUser }) {
  const [user, setUser] = useState<User | null>(initialUser);
  const [loading, setLoading] = useState(false);
  
  const login = async (credentials) => {
    // API Call
  };
  
  const logout = async () => {
    // Clear session
  };
  
  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}
```

**8. Performance Optimizations**
- **Image Optimization:** Next.js Image Component
- **Code Splitting:** Automatic با App Router
- **Font Optimization:** Built-in Font Loading
- **Caching Strategy:** ISR و Static Generation
- **Compression:** gzip/Brotli در Nginx

#### **صفحات اصلی**

| Route | نوع | توضیحات |
|-------|-----|---------|
| `/` | SSG | صفحه اصلی با محصولات ویژه |
| `/products` | SSR | لیست محصولات با فیلتر و جستجو |
| `/product/[slug]` | SSR | جزئیات محصول |
| `/categories` | SSG | دسته‌بندی محصولات |
| `/cart` | CSR | سبد خرید |
| `/checkout/payment` | SSR | پرداخت |
| `/order-success` | SSR | تأیید سفارش |
| `/dashboard` | SSR | داشبورد کاربر |
| `/blog` | SSG | لیست مقالات |
| `/blog/[postSlug]` | SSG | جزئیات مقاله |
| `/about-us` | SSG | درباره ما |
| `/faq` | SSG | سوالات متداول |

#### **Docker Configuration**

**Dockerfile (Production):**
```dockerfile
FROM node:18-alpine AS base
# استفاده از standalone output برای کاهش حجم image

FROM base AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

FROM base AS builder
WORKDIR /app
COPY . .
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV production
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3001
CMD ["node", "server.js"]
```

**Environment Variables:**
```env
NODE_ENV=production
NEXT_PUBLIC_API_URL=http://custom-api:3000/api
API_BASE_URL=http://custom-api:3000
SALEOR_API_URL=http://saleor-api:8000/graphql/
STRAPI_API_URL=http://strapi:1337/api
HOSTNAME=0.0.0.0
PORT=3001
```

---

### 2. Admin Panel (React + Vite)

#### **مشخصات فنی**
```json
{
  "name": "admin-vip",
  "framework": "React 18.2.0",
  "buildTool": "Vite 5.4.11",
  "language": "TypeScript + JSX",
  "port": 5174 (Dev: 5173),
  "containerName": "ignitestack_admin_frontend"
}
```

#### **ساختار پروژه**
```
apps/admin-vip/
├── src/
│   ├── pages/                              # صفحات اصلی
│   │   ├── executive-overview-dashboard/   # داشبورد مدیریتی
│   │   ├── sales-dashboard/               # داشبورد فروش
│   │   ├── financial-dashboard/           # داشبورد مالی
│   │   ├── operations-dashboard/          # داشبورد عملیات
│   │   ├── customer-insights/             # تحلیل مشتریان
│   │   └── products/                      # مدیریت محصولات
│   ├── components/                         # کامپوننت‌های قابل استفاده مجدد
│   │   ├── charts/                        # کامپوننت‌های نمودار
│   │   ├── tables/                        # جداول داده
│   │   ├── forms/                         # فرم‌ها
│   │   └── layout/                        # لایوت‌ها
│   ├── api/                                # API Integration Layer
│   │   ├── sales.api.js
│   │   ├── executive.api.js
│   │   ├── operations.api.js
│   │   └── customer.api.js
│   ├── services/                           # Business Logic Services
│   ├── hooks/                              # Custom React Hooks
│   ├── gql/                                # GraphQL Queries & Mutations
│   │   ├── generated/                     # Auto-generated Types
│   │   └── queries/
│   ├── hoc/                                # Higher Order Components
│   ├── styles/                             # CSS Files
│   ├── App.jsx                            # Root Component
│   ├── Routes.jsx                         # Routing Configuration
│   └── index.jsx                          # Entry Point
├── public/                                 # Static Assets
├── Dockerfile.dev                          # Development Container
├── vite.config.ts                         # Vite Configuration
├── codegen.ts                             # GraphQL Code Generator
├── tailwind.config.js                     # Tailwind Config
├── package.json
└── tsconfig.json
```

#### **ویژگی‌های کلیدی**

**1. Real-time Dashboard Analytics**
```jsx
// Executive Overview Dashboard
const executiveDashboard = {
  metrics: [
    'Total Revenue',
    'Active Orders',
    'Customer Count',
    'Inventory Value',
    'Profit Margins',
    'Sales Trends'
  ],
  charts: [
    'Revenue Over Time (Line Chart)',
    'Sales by Category (Bar Chart)',
    'Order Status Distribution (Pie Chart)',
    'Customer Segmentation (Donut Chart)'
  ]
};
```

**2. Advanced Data Visualization**
```jsx
import { BarChart, LineChart, PieChart } from 'recharts';
import { format } from 'date-fns';
import * as d3 from 'd3';

// مثال: Sales Trend Chart
<LineChart data={salesData} width={800} height={400}>
  <XAxis dataKey="date" tickFormatter={(date) => format(date, 'MMM dd')} />
  <YAxis />
  <Tooltip />
  <Line type="monotone" dataKey="revenue" stroke="#8884d8" />
</LineChart>
```

**3. GraphQL Integration با Type Safety**
```typescript
// codegen.ts - Auto-generate Types from Saleor Schema
import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  schema: 'http://saleor-api:8000/graphql/',
  documents: ['src/gql/queries/**/*.graphql'],
  generates: {
    './src/gql/generated/': {
      preset: 'client',
      plugins: []
    }
  }
};
```

**4. Multi-Dashboard Architecture**

| Dashboard | کاربرد | ویژگی‌های کلیدی |
|-----------|--------|------------------|
| **Executive Overview** | نمای کلی مدیریتی | KPIs, Revenue, Growth Rate, Alerts |
| **Sales Dashboard** | تحلیل فروش | Sales by Region, Product Performance, Conversion Rates |
| **Financial Dashboard** | مدیریت مالی | Cash Flow, Expenses, Profit/Loss, Invoices |
| **Operations Dashboard** | عملیات روزانه | Inventory Levels, Order Processing, Shipping Status |
| **Customer Insights** | تحلیل مشتریان | Customer Lifetime Value, Retention Rate, Segmentation |

**5. Hot Module Replacement (HMR)**
```typescript
// vite.config.ts
export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
    hmr: {
      host: 'localhost',
      port: 5173
    }
  },
  plugins: [react()]
});
```

**6. Development Mode با Docker**
```yaml
# docker-compose.yml
admin-frontend:
  build:
    context: .
    dockerfile: ./ghaem-plastic-project/apps/admin-vip/Dockerfile.dev
  volumes:
    - ./ghaem-plastic-project/apps/admin-vip/src:/app/apps/admin-vip/src:rw
  environment:
    - VITE_ADMIN_API_URL=http://192.168.183.128/api
    - NODE_ENV=development
```

**7. State Management**
- **Redux Toolkit** (@reduxjs/toolkit 2.6.1) برای Global State
- **React Hook Form** (7.55.0) برای Form Management
- **Apollo Client** برای GraphQL Caching

#### **API Integration**

**Executive Dashboard API:**
```javascript
// src/api/executive.api.js
export const fetchExecutiveDashboard = async () => {
  const response = await fetch('/api/admin/executive/dashboard');
  return response.json();
};

// Response Structure:
{
  "overview": {
    "totalRevenue": 15420000,
    "activeOrders": 245,
    "totalCustomers": 1834,
    "inventoryValue": 8750000
  },
  "trends": {
    "revenueGrowth": 12.5,
    "orderGrowth": 8.3,
    "customerGrowth": 15.7
  },
  "recentOrders": [...],
  "topProducts": [...],
  "alerts": [...]
}
```

#### **Docker Configuration**

**Dockerfile.dev:**
```dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy workspace files
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages ./packages
COPY apps/admin-vip ./apps/admin-vip

# Install pnpm
RUN npm install -g pnpm@10.20.0

# Install dependencies
RUN pnpm install --frozen-lockfile

WORKDIR /app/apps/admin-vip

EXPOSE 5173

CMD ["pnpm", "dev"]
```

---

### 3. Server Control Center (React + Vite)

#### **مشخصات فنی**
```json
{
  "name": "server-control-center",
  "framework": "React 19.2.0",
  "buildTool": "Vite 6.2.0",
  "language": "TypeScript",
  "port": 5173,
  "containerName": "ignitestack_serverfrontend"
}
```

#### **ویژگی‌های کلیدی**

**1. Real-time Docker Management**
```tsx
// Docker Container Monitoring
const containers = await dockerApi.listContainers();

containers.map(container => ({
  id: container.id,
  name: container.name,
  status: container.status,
  cpu: container.cpuUsage,
  memory: container.memoryUsage,
  uptime: container.uptime
}));
```

**2. Live Log Streaming (SSE)**
```tsx
// RealTimeLogs Component
const RealTimeLogs: React.FC = () => {
  useEffect(() => {
    const eventSource = new EventSource('/api/docker/logs/stream');
    
    eventSource.onmessage = (event) => {
      const logEntry = JSON.parse(event.data);
      setLogs(prev => [...prev, logEntry]);
    };
    
    return () => eventSource.close();
  }, []);
};
```

**3. AI Assistant با Gemini**
```tsx
import * as gemini from './services/geminiService';

const analyzeSystemHealth = async () => {
  const systemData = await fetchSystemMetrics();
  const analysis = await gemini.analyzeSystem(systemData);
  return analysis.recommendations;
};
```

**4. System Monitoring Dashboard**
- **Container Status:** وضعیت لحظه‌ای کانتینرها
- **Resource Usage:** CPU, Memory, Disk, Network
- **Log Viewer:** نمایش لاگ‌های Real-time
- **Alert System:** هشدارهای خودکار
- **Action Buttons:** Start, Stop, Restart Containers

#### **ساختار کامپوننت‌ها**
```tsx
components/
├── Sidebar.tsx              # منوی کناری
├── StatusIndicator.tsx      # نمایشگر وضعیت
├── RealTimeLogs.tsx         # لاگ‌های زنده
├── IconComponents.tsx       # آیکون‌های سفارشی
└── charts/                  # نمودارهای مانیتورینگ
```

**Environment Variables:**
```env
NODE_ENV=development
GEMINI_API_KEY=your_gemini_api_key
API_BASE_URL=http://custom-api:3000
```

---

## ⚙️ لایه Backend

### 1. Custom API (Node.js + Express)

#### **مشخصات فنی**
```json
{
  "name": "api",
  "runtime": "Node.js 18.x",
  "framework": "Express 4.19.2",
  "language": "JavaScript (ES Modules)",
  "port": 3000,
  "containerName": "ignitestack_custom_api",
  "architecture": "Clean Architecture + Repository Pattern"
}
```

#### **معماری کلی**

این API بر اساس **Clean Architecture** طراحی شده و شامل لایه‌های زیر است:

```
┌─────────────────────────────────────────────────────────────────┐
│                      HTTP Layer                                 │
│                   (Routes + Middlewares)                        │
└──────────────────────────────┬──────────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────────┐
│                    Controller Layer                             │
│              (Handle Requests/Responses)                        │
└──────────────────────────────┬──────────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────────┐
│                     Service Layer                               │
│                (Business Logic + Orchestration)                 │
└──────────────────────────────┬──────────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────────┐
│                   Repository Layer                              │
│                  (Data Access Operations)                       │
└──────────────────────────────┬──────────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────────┐
│                    Database Layer                               │
│              (MongoDB, Redis, External APIs)                    │
└─────────────────────────────────────────────────────────────────┘
```

#### **ساختار پروژه**
```
apps/api/
├── src/
│   ├── api/                              # Route Handlers (Legacy)
│   │   ├── auth.routes.js               # Authentication Routes
│   │   ├── auth.controller.js           # Auth Controllers
│   │   ├── session.routes.js
│   │   ├── user.routes.js
│   │   ├── products.routes.js
│   │   ├── cart.routes.js
│   │   ├── review.routes.js
│   │   ├── search.routes.js
│   │   ├── blog.routes.js
│   │   ├── analytics.routes.js
│   │   ├── seo.routes.js
│   │   ├── docker.routes.js
│   │   └── ...
│   ├── routes/                           # New Clean Routes
│   │   └── admin/                       # Admin Panel Routes
│   │       ├── sales.routes.js
│   │       ├── executive.routes.js
│   │       ├── operations.routes.js
│   │       ├── customer.routes.js
│   │       └── financial.routes.js
│   ├── controllers/                      # Business Controllers
│   │   ├── auth.controller.js
│   │   ├── product.controller.js
│   │   └── ...
│   ├── services/                         # Business Logic
│   │   ├── auth.service.js
│   │   ├── product.service.js
│   │   ├── saleor.service.js            # Saleor Integration
│   │   ├── strapi.service.js            # Strapi Integration
│   │   ├── search.service.js            # Fuse.js Search
│   │   ├── recommendation.service.js
│   │   └── email.service.js
│   ├── repositories/                     # Data Access
│   │   ├── user.repository.js
│   │   ├── product.repository.js
│   │   └── cart.repository.js
│   ├── models/                           # Mongoose Schemas
│   │   ├── User.model.js
│   │   ├── Cart.model.js
│   │   ├── Session.model.js
│   │   └── Analytics.model.js
│   ├── middlewares/                      # Express Middlewares
│   │   ├── auth.middleware.js           # JWT Verification
│   │   ├── rateLimit.middleware.js      # Rate Limiting
│   │   ├── validate.middleware.js       # Zod Validation
│   │   ├── profileCompletionAuth.middleware.js
│   │   └── errorHandler.middleware.js
│   ├── validators/                       # Zod Schemas
│   │   ├── auth.validators.js
│   │   ├── product.validators.js
│   │   └── user.validators.js
│   ├── dto/                              # Data Transfer Objects
│   ├── config/                           # Configuration
│   │   ├── index.js                     # Environment Variables
│   │   ├── database.js                  # MongoDB Connection
│   │   └── redis.js                     # Redis Connection
│   ├── utils/                            # Utilities
│   │   ├── logger.js                    # Winston Logger
│   │   ├── errorHandler.js
│   │   └── jwt.js
│   └── data/                             # Static Data
│       └── categories.json
├── server.js                             # Express App Entry
├── scheduler.js                          # Cron Jobs
├── package.json
└── Dockerfile
```

#### **API Endpoints (15+ مجموعه)**

**1. Authentication & Authorization**
```javascript
POST   /api/auth/register              # ثبت‌نام با ایمیل
POST   /api/auth/login                 # ورود با ایمیل و پسورد
POST   /api/auth/logout                # خروج و حذف session
POST   /api/auth/refresh               # تمدید Access Token
GET    /api/auth/verify-email          # تأیید ایمیل
GET    /api/auth/me                    # دریافت اطلاعات کاربر
GET    /api/auth/google                # ورود با Google OAuth
GET    /api/auth/google/callback       # Callback Google
POST   /api/auth/phone/send-code       # ارسال کد OTP
POST   /api/auth/phone/register        # ثبت‌نام با شماره موبایل
POST   /api/auth/phone/login           # ورود با OTP
POST   /api/auth/phone/magic-code/verify  # تأیید کد یکبار مصرف
```

**2. User Management**
```javascript
GET    /api/me                         # پروفایل کاربر
PUT    /api/me                         # بروزرسانی پروفایل
POST   /api/me/complete-profile        # تکمیل پروفایل
```

**3. Product Management**
```javascript
GET    /api/products                   # لیست محصولات (با فیلتر)
GET    /api/products/:id               # جزئیات محصول
POST   /api/products                   # ایجاد محصول (Admin)
PUT    /api/products/:id               # بروزرسانی محصول
DELETE /api/products/:id               # حذف محصول
```

**4. Cart & Checkout**
```javascript
GET    /api/cart                       # دریافت سبد خرید
POST   /api/cart/add                   # افزودن به سبد
PUT    /api/cart/update                # بروزرسانی سبد
DELETE /api/cart/remove/:itemId        # حذف از سبد
POST   /api/checkout                   # ثبت سفارش
```

**5. Search & Recommendations**
```javascript
GET    /api/search?q=keyword           # جستجوی محصولات (Fuse.js)
GET    /api/recommendations            # محصولات پیشنهادی
GET    /api/suggestions?q=keyword      # پیشنهادات جستجو
```

**6. Reviews & Ratings**
```javascript
GET    /api/reviews/:productId         # دریافت نظرات محصول
POST   /api/reviews                    # ثبت نظر
PUT    /api/reviews/:id                # ویرایش نظر
DELETE /api/reviews/:id                # حذف نظر
```

**7. Blog & Content**
```javascript
GET    /api/blog/posts                 # لیست مقالات (از Strapi)
GET    /api/blog/posts/:slug           # جزئیات مقاله
GET    /api/blog/categories            # دسته‌بندی مقالات
```

**8. Layout & Metadata**
```javascript
GET    /api/layout                     # دریافت تنظیمات لایوت
GET    /api/filters                    # فیلترهای محصولات
GET    /api/product-metadata           # متادیتای محصولات
```

**9. SEO & Analytics**
```javascript
GET    /api/seo/sitemap                # نقشه سایت
GET    /api/seo/robots.txt             # فایل Robots
POST   /api/analytics/track            # ثبت رویداد تحلیلی
GET    /api/analytics/dashboard        # داشبورد تحلیلی
```

**10. Admin Panel APIs**
```javascript
GET    /api/admin/sales/dashboard           # داشبورد فروش
GET    /api/admin/executive/dashboard       # داشبورد مدیریتی
GET    /api/admin/operations/dashboard      # داشبورد عملیات
GET    /api/admin/customer/insights         # تحلیل مشتریان
GET    /api/admin/financial/dashboard       # داشبورد مالی
```

**11. Docker Management**
```javascript
GET    /api/docker/containers          # لیست کانتینرها
GET    /api/docker/logs/:container     # لاگ‌های کانتینر
POST   /api/docker/start/:container    # شروع کانتینر
POST   /api/docker/stop/:container     # توقف کانتینر
GET    /api/docker/logs/stream         # SSE - Live Logs
```

**12. Session Management**
```javascript
GET    /api/sessions                   # لیست نشست‌های کاربر
DELETE /api/sessions/:id               # حذف نشست
DELETE /api/sessions/all               # حذف تمام نشست‌ها
```

#### **ویژگی‌های کلیدی**

**1. Authentication System**
```javascript
// JWT-based با Refresh Token
const authMiddleware = async (req, res, next) => {
  const token = req.cookies.accessToken || req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    req.user = await User.findById(decoded.userId);
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};
```

**2. Rate Limiting**
```javascript
import rateLimit from 'express-rate-limit';

// محدودسازی سخت‌گیرانه برای login
export const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 دقیقه
  max: 5,                     // 5 درخواست
  message: 'Too many login attempts'
});

// محدودسازی برای ارسال کد OTP
export const codeRequestLimiter = rateLimit({
  windowMs: 60 * 1000,        // 1 دقیقه
  max: 2,                     // 2 درخواست
  message: 'Too many code requests'
});
```

**3. Input Validation با Zod**
```javascript
import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters')
});

// استفاده در route
router.post('/login', 
  validateBody(loginSchema),
  handleLogin
);
```

**4. Saleor Integration**
```javascript
// services/saleor.service.js
import axios from 'axios';

export const fetchProductsFromSaleor = async (filters) => {
  const query = `
    query GetProducts($first: Int!, $filter: ProductFilterInput) {
      products(first: $first, filter: $filter) {
        edges {
          node {
            id
            name
            description
            thumbnail { url }
            pricing {
              priceRange {
                start { gross { amount currency } }
              }
            }
          }
        }
      }
    }
  `;
  
  const response = await axios.post(
    process.env.SALEOR_API_URL,
    { query, variables: { first: 20, filter: filters } }
  );
  
  return response.data.data.products.edges;
};
```

**5. Redis Caching**
```javascript
import redis from 'redis';
import { promisify } from 'util';

const redisClient = redis.createClient({
  url: process.env.REDIS_URL
});

const getAsync = promisify(redisClient.get).bind(redisClient);
const setAsync = promisify(redisClient.setex).bind(redisClient);

// Cache decorator
export const withCache = (key, ttl = 3600) => async (fn) => {
  const cached = await getAsync(key);
  if (cached) return JSON.parse(cached);
  
  const result = await fn();
  await setAsync(key, ttl, JSON.stringify(result));
  return result;
};
```

**6. Search با Fuse.js**
```javascript
import Fuse from 'fuse.js';

const searchOptions = {
  keys: ['name', 'description', 'category'],
  threshold: 0.3,
  includeScore: true
};

export const searchProducts = (products, query) => {
  const fuse = new Fuse(products, searchOptions);
  return fuse.search(query);
};
```

**7. Email Service**
```javascript
import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: 1025,  // Mailpit
  auth: false
});

export const sendVerificationEmail = async (email, token) => {
  await transporter.sendMail({
    from: 'noreply@ignitestack.com',
    to: email,
    subject: 'Verify your email',
    html: `<a href="${process.env.APP_URL}/verify?token=${token}">Verify</a>`
  });
};
```

**8. Error Handling**
```javascript
// utils/errorHandler.js
export const errorHandler = (err, req, res, next) => {
  console.error(err.stack);
  
  if (err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message });
  }
  
  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  res.status(500).json({ error: 'Internal Server Error' });
};
```

#### **Shared Packages**

**1. Identity Logic Package**
```javascript
// packages/identity-logic/src/core/user.service.js
export const createUser = async (userData) => {
  // Business logic for user creation
};

export const authenticateUser = async (credentials) => {
  // Authentication logic
};
```

**2. E-commerce Logic Package**
```javascript
// packages/e-commerce-logic/src/reviews/review.service.js
export const createReview = async (reviewData) => {
  // Review creation logic
};

export const calculateAverageRating = async (productId) => {
  // Calculate product rating
};
```

#### **Docker Configuration**

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy workspace configuration
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages ./packages
COPY apps/api ./apps/api

# Install pnpm
RUN npm install -g pnpm@10.20.0

# Install dependencies
RUN pnpm install --frozen-lockfile

WORKDIR /app/apps/api

# تنظیم دسترسی Docker Socket
USER root
RUN apk add --no-cache docker-cli

EXPOSE 3000

CMD ["pnpm", "start"]
```

**Environment Variables:**
```env
# Server
NODE_ENV=production
PORT=3000

# Database
MONGO_URI=mongodb://mongodb:27017/ignitestack
REDIS_URL=redis://custom-redis:6379

# External APIs
SALEOR_API_URL=http://saleor-api:8000/graphql/
STRAPI_API_URL=http://strapi:1337/api
SALEOR_ADMIN_AUTH_TOKEN=temp_admin_token

# JWT Secrets
JWT_ACCESS_SECRET=your_access_secret
JWT_REFRESH_SECRET=your_refresh_secret
JWT_EMAIL_VERIFICATION_SECRET=your_email_secret

# Features
DISABLE_SALEOR_SEARCH=true
CHANNEL=default-channel
```

---

### 2. Saleor E-commerce Engine

#### **مشخصات فنی**
```json
{
  "name": "saleor-api",
  "version": "3.22",
  "framework": "Django 4.x + GraphQL",
  "language": "Python 3.11",
  "port": 8000,
  "containerName": "ignitestack_saleor_api"
}
```

#### **معماری Saleor**

```
┌─────────────────────────────────────────────────────────────┐
│                     GraphQL API Layer                       │
│              (http://saleor-api:8000/graphql/)             │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│                   Business Logic Layer                      │
│  • Product Management      • Payment Processing             │
│  • Order Management        • Inventory Control              │
│  • Customer Management     • Multi-channel Support          │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│                    Database Layer                           │
│                   PostgreSQL 15                             │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                   Background Workers                        │
│                   Celery + Redis                            │
│  • Email Sending          • Export Operations               │
│  • Thumbnail Generation   • Webhooks                        │
└─────────────────────────────────────────────────────────────┘
```

#### **ویژگی‌های اصلی**

**1. GraphQL API**
- **Queries:** دریافت داده‌ها
- **Mutations:** تغییر داده‌ها
- **Subscriptions:** Real-time Updates
- **Type System:** Type-safe با Schema Introspection

**2. Product Catalog**
- مدیریت محصولات و دسته‌بندی‌ها
- Variants (رنگ، سایز، etc.)
- Pricing Rules
- SEO Metadata
- Media Management

**3. Order Processing**
- سبد خرید
- Checkout Flow
- پردازش پرداخت
- Order Tracking
- Return & Refund

**4. Multi-channel Support**
- فروش در چندین کانال
- قیمت‌گذاری مجزا
- موجودی جداگانه

**5. Payment Gateways**
- Stripe
- PayPal
- Custom Gateways

**Environment Variables:**
```env
DATABASE_URL=postgres://saleor:password@saleor-db:5432/saleor
REDIS_URL=redis://saleor-redis:6379/0
CELERY_BROKER_URL=redis://saleor-redis:6379/1
SECRET_KEY=your-secret-key
ALLOWED_HOSTS=saleor-api,localhost,192.168.183.128
```

---

### 3. Strapi CMS

#### **مشخصات فنی**
```json
{
  "name": "my-cms",
  "framework": "Strapi 5.19.0",
  "runtime": "Node.js 18-22",
  "language": "JavaScript",
  "port": 1337,
  "database": "SQLite (Dev) / PostgreSQL (Prod)"
}
```

#### **ویژگی‌های کلیدی**

**1. Content Types Builder**
- ایجاد Collection Types
- Single Types
- Dynamic Zones
- Custom Fields

**2. Media Library**
- آپلود تصاویر و ویدیوها
- Image Optimization
- CDN Integration (MinIO)

**3. Role-Based Access Control**
- تعریف نقش‌های کاربری
- مجوزهای دقیق
- API Token Management

**4. RESTful & GraphQL APIs**
- Auto-generated REST API
- GraphQL Plugin
- Webhooks

**5. Plugin System**
- Users & Permissions
- Upload Provider
- Email Provider
- Custom Plugins

**Dynamic Deployment:**
```bash
# Strapi instances can be deployed dynamically
strapi-cli deploy --name my-blog --database postgres
strapi-cli deploy --name corporate-site --database sqlite
```

---

## 🗄️ لایه Database

### نمای کلی

پلتفرم IgniteStack از یک **معماری چند دیتابیسی (Polyglot Persistence)** استفاده می‌کند که هر دیتابیس برای یک کاربرد خاص بهینه‌سازی شده است:

```
┌────────────────────────────────────────────────────────────────┐
│                    APPLICATION LAYER                           │
└───────────────┬─────────────────┬──────────────────────────────┘
                │                 │
    ┌───────────▼───────┐  ┌──────▼─────────┐
    │   Custom API      │  │  Saleor API    │
    │   (Node.js)       │  │  (Django)      │
    └────┬─────────┬────┘  └────┬──────┬────┘
         │         │            │      │
    ┌────▼────┐ ┌─▼────────┐ ┌─▼──┐ ┌─▼─────┐
    │ MongoDB │ │  Redis   │ │ PG │ │ Redis │
    │  (NoSQL)│ │ (Cache)  │ │(SQL)│ │(Queue)│
    └─────────┘ └──────────┘ └────┘ └───────┘
         │
    ┌────▼────────────────────────────────┐
    │  Optional Analytics Infrastructure  │
    ├─────────────────┬───────────────────┤
    │  ClickHouse     │     MinIO         │
    │  (Analytics)    │  (Object Storage) │
    └─────────────────┴───────────────────┘
```

### 1. MongoDB

#### **مشخصات فنی**
```json
{
  "version": "6.0",
  "type": "NoSQL Document Database",
  "port": 27017,
  "containerName": "ignitestack_mongodb",
  "storageEngine": "WiredTiger",
  "replication": "Single Node (Dev) / Replica Set (Prod)"
}
```

#### **کاربردها**
- **User Profiles & Authentication:** اطلاعات کاربران، تنظیمات، تاریخچه
- **Session Management:** نشست‌های فعال کاربران
- **Shopping Cart:** سبد خرید موقت
- **Custom Business Data:** داده‌های سفارشی کسب‌وکار
- **Analytics Events:** رویدادهای تحلیلی و tracking
- **Application Logs:** لاگ‌های اپلیکیشن

#### **Mongoose Models**

**User Model:**
```javascript
// models/User.model.js
const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  name: { type: String },
  phone: { type: String, unique: true, sparse: true },
  emailVerified: { type: Boolean, default: false },
  phoneVerified: { type: Boolean, default: false },
  googleId: { type: String, unique: true, sparse: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  settings: {
    language: { type: String, default: 'fa' },
    theme: { type: String, default: 'light' },
    notifications: { type: Boolean, default: true }
  },
  saleorCustomerId: { type: String },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });
```

**Cart Model:**
```javascript
const CartSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  sessionId: { type: String },  // For guest carts
  items: [{
    productId: String,
    variantId: String,
    quantity: Number,
    price: Number,
    name: String,
    image: String
  }],
  totals: {
    subtotal: Number,
    tax: Number,
    shipping: Number,
    total: Number
  },
  expiresAt: { type: Date, default: () => Date.now() + 7*24*60*60*1000 }
});
```

**Session Model:**
```javascript
const SessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  refreshToken: { type: String, required: true, unique: true },
  deviceInfo: {
    userAgent: String,
    ip: String,
    browser: String,
    os: String
  },
  expiresAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now }
});
```

**Analytics Model:**
```javascript
const AnalyticsSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  sessionId: String,
  event: { type: String, required: true },  // page_view, add_to_cart, purchase
  properties: mongoose.Schema.Types.Mixed,
  metadata: {
    url: String,
    referrer: String,
    userAgent: String
  },
  timestamp: { type: Date, default: Date.now }
});
```

#### **Performance Optimizations**

**Indexes:**
```javascript
UserSchema.index({ email: 1 });
UserSchema.index({ phone: 1 });
UserSchema.index({ googleId: 1 });
CartSchema.index({ userId: 1 });
CartSchema.index({ sessionId: 1 });
CartSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });  // TTL Index
SessionSchema.index({ refreshToken: 1 }, { unique: true });
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
AnalyticsSchema.index({ userId: 1, timestamp: -1 });
AnalyticsSchema.index({ event: 1, timestamp: -1 });
```

#### **Docker Configuration**
```yaml
mongodb:
  image: mongo:6.0
  container_name: ignitestack_mongodb
  environment:
    MONGO_INITDB_ROOT_USERNAME: admin
    MONGO_INITDB_ROOT_PASSWORD: strongPassword123
    MONGO_INITDB_DATABASE: ignitestack
  volumes:
    - mongodb_data:/data/db
    - ./mongodb/config/mongod.conf:/etc/mongod.conf
  ports:
    - "27017:27017"
  command: mongod --config /etc/mongod.conf
  healthcheck:
    test: ["CMD", "mongosh", "--eval", "db.adminCommand('ping')"]
    interval: 10s
    timeout: 5s
    retries: 5
```

**Connection String:**
```javascript
mongodb://admin:strongPassword123@mongodb:27017/ignitestack?authSource=admin
```

---

### 2. PostgreSQL

#### **مشخصات فنی**
```json
{
  "version": "15-alpine",
  "type": "Relational Database (RDBMS)",
  "port": 5432,
  "containerName": "ignitestack_saleor_db",
  "extensions": ["uuid-ossp", "pg_trgm", "pgcrypto"],
  "encoding": "UTF8",
  "locale": "en_US.UTF-8"
}
```

#### **کاربردها**
این PostgreSQL **اختصاصی Saleor** است و شامل:
- **Products & Variants:** محصولات، ویژگی‌ها، variants
- **Categories & Collections:** دسته‌بندی‌ها و کالکشن‌ها
- **Orders & Payments:** سفارشات، پرداخت‌ها، invoice ها
- **Customers & Addresses:** مشتریان و آدرس‌های آن‌ها
- **Inventory & Stock:** موجودی و انبارداری
- **Pricing & Discounts:** قیمت‌گذاری و تخفیف‌ها
- **Channels:** کانال‌های فروش مختلف

#### **Schema Tables (نمونه)**
```sql
-- Products
CREATE TABLE product (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    category_id UUID REFERENCES category(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Product Variants
CREATE TABLE product_variant (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID REFERENCES product(id) ON DELETE CASCADE,
    sku VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255),
    price DECIMAL(12, 2) NOT NULL,
    quantity INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Orders
CREATE TABLE "order" (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID,
    status VARCHAR(50) NOT NULL,
    total_amount DECIMAL(12, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'IRR',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Order Lines
CREATE TABLE order_line (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES "order"(id) ON DELETE CASCADE,
    product_variant_id UUID REFERENCES product_variant(id),
    quantity INTEGER NOT NULL,
    unit_price DECIMAL(12, 2) NOT NULL,
    total_price DECIMAL(12, 2) NOT NULL
);
```

#### **Performance Tuning**
```sql
-- postgresql.conf optimizations
shared_buffers = 2GB
effective_cache_size = 6GB
maintenance_work_mem = 512MB
checkpoint_completion_target = 0.9
wal_buffers = 16MB
default_statistics_target = 100
random_page_cost = 1.1  # For SSD
effective_io_concurrency = 200
work_mem = 16MB
min_wal_size = 1GB
max_wal_size = 4GB
max_worker_processes = 8
max_parallel_workers_per_gather = 4
max_parallel_workers = 8
```

#### **Docker Configuration**
```yaml
saleor-db:
  image: library/postgres:15-alpine
  container_name: ignitestack_saleor_db
  environment:
    POSTGRES_USER: saleor
    POSTGRES_PASSWORD: strongSaleorPassword123
    POSTGRES_DB: saleor
  volumes:
    - saleor_db_data:/var/lib/postgresql/data
    - ./postgres/init-saleor.sql:/docker-entrypoint-initdb.d/init.sql
  healthcheck:
    test: ["CMD-SHELL", "pg_isready -U saleor"]
    interval: 5s
    timeout: 5s
    retries: 5
```

**Connection String:**
```
postgres://saleor:strongSaleorPassword123@saleor-db:5432/saleor
```

---

### 3. Redis

#### **مشخصات فنی**
```json
{
  "version": "7.0-alpine",
  "type": "In-Memory Key-Value Store",
  "ports": {
    "custom-redis": 6379,
    "saleor-redis": 6379
  },
  "persistence": "AOF + RDB",
  "evictionPolicy": "allkeys-lru"
}
```

#### **دو Instance جداگانه**

**1. Custom Redis (برای Custom API):**
```yaml
custom-redis:
  image: redis:7.0-alpine
  container_name: ignitestack_custom_redis
  command: >
    redis-server
    --requirepass ${REDIS_PASSWORD}
    --appendonly yes
    --appendfsync everysec
    --maxmemory 2gb
    --maxmemory-policy allkeys-lru
  volumes:
    - custom_redis_data:/data
  ports:
    - "6379:6379"
```

**کاربردها:**
- **Session Storage:** ذخیره نشست‌های کاربران
- **API Response Caching:** کش کردن پاسخ‌های API
- **Rate Limiting:** محدودسازی درخواست‌ها
- **Temporary Data:** داده‌های موقت
- **Real-time Features:** ویژگی‌های Real-time

**2. Saleor Redis (برای Saleor):**
```yaml
saleor-redis:
  image: library/redis:7.0-alpine
  container_name: ignitestack_saleor_redis
  volumes:
    - saleor_redis_data:/data
```

**کاربردها:**
- **Celery Message Broker:** صف پیام‌ها برای Celery
- **Celery Result Backend:** نتایج taskها
- **Cache Backend:** کش Django

#### **استفاده در Custom API**

**1. Session Management:**
```javascript
import redis from 'redis';
import { promisify } from 'util';

const redisClient = redis.createClient({
  url: 'redis://custom-redis:6379',
  password: process.env.REDIS_PASSWORD
});

const setAsync = promisify(redisClient.setex).bind(redisClient);
const getAsync = promisify(redisClient.get).bind(redisClient);

// Store session
await setAsync(`session:${userId}`, 86400, JSON.stringify(sessionData));

// Get session
const session = await getAsync(`session:${userId}`);
```

**2. API Caching:**
```javascript
// Cache product list for 1 hour
const cacheKey = `products:${filters}`;
const cached = await getAsync(cacheKey);

if (cached) {
  return JSON.parse(cached);
}

const products = await fetchFromSaleor();
await setAsync(cacheKey, 3600, JSON.stringify(products));
return products;
```

**3. Rate Limiting:**
```javascript
const rateLimit = async (userId, limit = 100, window = 3600) => {
  const key = `ratelimit:${userId}`;
  const current = await redisClient.incr(key);
  
  if (current === 1) {
    await redisClient.expire(key, window);
  }
  
  return current <= limit;
};
```

---

### 4. ClickHouse (Optional - Analytics)

#### **مشخصات فنی**
```json
{
  "version": "latest",
  "type": "OLAP (Columnar Database)",
  "port": 8123 (HTTP), 9000 (Native),
  "architecture": "Cluster with Sharding & Replication",
  "compression": "LZ4",
  "use case": "Analytics, Logs, Time-series Data"
}
```

#### **کاربردها**
- **User Behavior Analytics:** تحلیل رفتار کاربران
- **Sales Analytics:** تحلیل فروش و گزارش‌گیری
- **Application Logs:** ذخیره و جستجوی لاگ‌ها
- **Time-series Data:** داده‌های سری زمانی
- **Business Intelligence:** داشبوردهای BI

#### **Schema Example**
```sql
CREATE TABLE user_events (
    event_time DateTime,
    user_id UInt64,
    event_type String,
    page_url String,
    referrer String,
    user_agent String,
    ip_address String,
    session_id String,
    properties String  -- JSON string
) ENGINE = MergeTree()
PARTITION BY toYYYYMM(event_time)
ORDER BY (event_time, user_id);

-- Query example: Daily active users
SELECT 
    toDate(event_time) AS date,
    uniqExact(user_id) AS dau
FROM user_events
WHERE event_time >= today() - 30
GROUP BY date
ORDER BY date;
```

#### **High-Performance Queries**
```sql
-- Top 10 products by views
SELECT 
    JSONExtractString(properties, 'product_id') AS product_id,
    count() AS views
FROM user_events
WHERE event_type = 'product_view'
  AND event_time >= now() - INTERVAL 7 DAY
GROUP BY product_id
ORDER BY views DESC
LIMIT 10;

-- Conversion funnel
SELECT 
    event_type,
    count() AS events,
    uniqExact(user_id) AS users
FROM user_events
WHERE event_time >= today()
  AND event_type IN ('page_view', 'add_to_cart', 'checkout', 'purchase')
GROUP BY event_type;
```

---

### 5. MinIO (Optional - Object Storage)

#### **مشخصات فنی**
```json
{
  "version": "latest",
  "type": "S3-Compatible Object Storage",
  "port": 9000 (API), 9001 (Console),
  "architecture": "Distributed (4 Nodes)",
  "erasure coding": "2+2 (50% efficiency)",
  "use case": "Images, Videos, Files"
}
```

#### **کاربردها**
- **Product Images:** تصاویر محصولات
- **User Uploads:** فایل‌های آپلود شده توسط کاربران
- **Media Library:** کتابخانه رسانه (Strapi)
- **Backups:** پشتیبان‌گیری از دیتابیس‌ها
- **Static Assets:** فایل‌های استاتیک

#### **Bucket Structure**
```
buckets/
├── products/              # تصاویر محصولات
│   ├── thumbnails/
│   ├── full-size/
│   └── variants/
├── users/                 # آواتار و فایل‌های کاربران
├── strapi/                # رسانه‌های Strapi
│   ├── uploads/
│   └── media/
├── backups/               # فایل‌های backup
│   ├── mongodb/
│   └── postgres/
└── static/                # فایل‌های استاتیک
```

#### **S3 Client Usage**
```javascript
const AWS = require('aws-sdk');

const s3 = new AWS.S3({
  endpoint: 'http://minio-lb:9000',
  accessKeyId: 'minioadmin',
  secretAccessKey: 'minio_secure_password',
  s3ForcePathStyle: true,
  signatureVersion: 'v4'
});

// Upload image
const uploadImage = async (file, productId) => {
  const params = {
    Bucket: 'products',
    Key: `${productId}/${file.name}`,
    Body: file.buffer,
    ContentType: file.mimetype,
    ACL: 'public-read'
  };
  
  return await s3.upload(params).promise();
};

// Get image URL
const getImageUrl = (key) => {
  return s3.getSignedUrl('getObject', {
    Bucket: 'products',
    Key: key,
    Expires: 3600  // 1 hour
  });
};
```

---

### Database Backup Strategy

#### **MongoDB Backup**
```bash
# Daily automatic backup
docker exec ignitestack_mongodb mongodump \
  --uri="mongodb://admin:password@localhost:27017/ignitestack?authSource=admin" \
  --out=/backups/mongodb/$(date +%Y%m%d) \
  --gzip

# Restore
docker exec ignitestack_mongodb mongorestore \
  --uri="mongodb://admin:password@localhost:27017" \
  --gzip \
  /backups/mongodb/20251030
```

#### **PostgreSQL Backup**
```bash
# Daily automatic backup
docker exec ignitestack_saleor_db pg_dump \
  -U saleor -d saleor \
  --format=custom \
  --file=/backups/postgres/saleor_$(date +%Y%m%d).dump

# Restore
docker exec ignitestack_saleor_db pg_restore \
  -U saleor -d saleor \
  --clean \
  /backups/postgres/saleor_20251030.dump
```

#### **Redis Backup**
```bash
# Save RDB snapshot
docker exec ignitestack_custom_redis redis-cli -a password SAVE

# Copy snapshot
docker cp ignitestack_custom_redis:/data/dump.rdb ./backups/redis/
```

### Database Monitoring

#### **Key Metrics**

| Database | متریک‌های کلیدی |
|----------|-----------------|
| **MongoDB** | Operations/sec, Active Connections, Disk Usage, Index Performance |
| **PostgreSQL** | QPS, Active Connections, Cache Hit Ratio, Replication Lag |
| **Redis** | Hit Rate, Memory Usage, Evicted Keys, Commands/sec |
| **ClickHouse** | Queries/sec, Merge Performance, Disk I/O |
| **MinIO** | Throughput, Storage Usage, API Latency |

---

## 🚀 لایه Infrastructure

### 1. Docker Compose

#### **مشخصات کلی**
```json
{
  "version": "Docker Compose v2.20+",
  "totalServices": "14+",
  "network": "ignitestack-network (Bridge)",
  "volumes": "8+ Named Volumes",
  "healthChecks": "14 Health Checks",
  "restartPolicy": "unless-stopped"
}
```

#### **لیست کامل Services**

| # | Service | Image | Port | Status | Description |
|---|---------|-------|------|--------|-------------|
| 1 | `nginx` | nginx:1.25-alpine | 80, 443 | ✅ | Reverse Proxy & Load Balancer |
| 2 | `web-frontend` | Next.js (Custom) | 3001 | ✅ | Main Website |
| 3 | `admin-frontend` | React+Vite (Custom) | 5174 | ✅ | Admin Panel |
| 4 | `serverfrontend` | React+Vite (Custom) | 5173 | ✅ | Server Control Center |
| 5 | `custom-api` | Node.js 18 (Custom) | 3000 | ✅ | Custom Backend API |
| 6 | `mongodb` | mongo:6.0 | 27017 | ✅ | NoSQL Database |
| 7 | `custom-redis` | redis:7.0-alpine | 6379 | ✅ | Cache & Sessions |
| 8 | `saleor-api` | saleor:3.22 | 8000 | ✅ | E-commerce Engine |
| 9 | `saleor-dashboard` | saleor-dashboard:3.22 | 9000 | ✅ | Saleor Admin UI |
| 10 | `saleor-db` | postgres:15-alpine | 5432 | ✅ | Saleor Database |
| 11 | `saleor-redis` | redis:7.0-alpine | 6379 | ✅ | Saleor Cache & Queue |
| 12 | `jaeger` | jaegertracing/all-in-one | 16686 | ✅ | Distributed Tracing |
| 13 | `mailpit` | axllent/mailpit | 8025, 1025 | ✅ | Email Testing |
| 14 | `strapi-*` | strapi:5.19 (Dynamic) | 1337+ | 🔄 | CMS Instances (Dynamic) |

#### **Network Architecture**

```yaml
networks:
  ignitestack-network:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.0.0/16
```

**Internal DNS Resolution:**
- تمام سرویس‌ها از طریق **container name** به هم متصل می‌شوند
- مثال: `http://custom-api:3000`، `mongodb://mongodb:27017`

#### **Volumes Strategy**

```yaml
volumes:
  # Database Persistence
  mongodb_data:              # MongoDB data directory
  saleor_db_data:           # PostgreSQL data
  saleor_redis_data:        # Redis persistence
  custom_redis_data:        # Custom Redis persistence
  
  # Media & Uploads
  saleor-media:             # Product images, etc.
  strapi_data:              # Strapi uploads
  
  # Development
  serverfrontend_node_modules:  # Node modules for HMR
```

#### **Health Check Strategy**

هر سرویس health check دارد که بررسی می‌کند:

```yaml
# مثال: Custom API
healthcheck:
  test: ["CMD-SHELL", "curl -f http://localhost:3000/health || exit 1"]
  interval: 30s      # هر 30 ثانیه چک می‌شود
  timeout: 10s       # تایم‌اوت 10 ثانیه
  retries: 3         # 3 بار تلاش
  start_period: 40s  # 40 ثانیه وقت برای startup
```

**فواید:**
- **Automatic restart** اگر سرویس unhealthy شود
- **Dependency management** با `depends_on.condition: service_healthy`
- **Monitoring** وضعیت سرویس‌ها

#### **Resource Limits**

```yaml
# مثال: MongoDB
deploy:
  resources:
    limits:
      cpus: '2.0'
      memory: 4G
    reservations:
      cpus: '1.0'
      memory: 2G
```

#### **Logging Configuration**

```yaml
logging:
  driver: "json-file"
  options:
    max-size: "100m"    # حداکثر 100MB per file
    max-file: "5"       # 5 فایل نگهداری می‌شود
```

---

### 2. Nginx Reverse Proxy

#### **معماری Nginx**

```
                    ┌─────────────────────────────────┐
                    │     Nginx (Port 80/443)         │
                    │   ignitestack_nginx             │
                    └──────────────┬──────────────────┘
                                   │
        ┌──────────────────────────┼──────────────────────────┐
        │                          │                          │
    ┌───▼────┐            ┌────────▼────────┐        ┌───────▼──────┐
    │   /    │            │   /api/         │        │ /admin-panel/│
    │ Next.js│            │ Custom API      │        │ React Admin  │
    └────────┘            └─────────────────┘        └──────────────┘
```

#### **Routing Rules**

| Path Pattern | Upstream | Port | Description |
|-------------|----------|------|-------------|
| `/` | `web-frontend` | 3001 | صفحه اصلی و تمام صفحات عمومی |
| `/api/` | `custom-api` | 3000 | Custom Backend API |
| `/api/docker/logs/` | `custom-api` (SSE) | 3000 | Live log streaming |
| `/server/` | `serverfrontend` | 5173 | Server Control Panel |
| `/admin-panel/` | `admin-frontend` | 5173 | Admin Dashboard |
| `/dashboard/` | `saleor-dashboard` | 80 | Saleor Admin |
| `/saleor-api/` | `saleor-api` | 8000 | Saleor GraphQL |
| `/strapi/` | `strapi` | 1337 | CMS (Dynamic) |

#### **Upstream Definitions**

```nginx
upstream custom_api {
    server custom-api:3000 max_fails=3 fail_timeout=30s;
    keepalive 32;  # Connection pooling
}

upstream web_frontend {
    server web-frontend:3001 max_fails=3 fail_timeout=30s;
    keepalive 32;
}

upstream saleor_api {
    server saleor-api:8000 max_fails=3 fail_timeout=30s;
    keepalive 16;
}
```

**ویژگی‌ها:**
- **Health Checks:** `max_fails=3` + `fail_timeout=30s`
- **Connection Pooling:** `keepalive 32` برای performance
- **Load Balancing:** آماده برای چند instance

#### **Modular Configuration**

فایل‌های جداگانه برای نگهداری بهتر:

```
nginx/
├── nginx.conf                 # Main config
└── conf.d/
    ├── proxy_params.conf      # Standard proxy headers
    ├── cors_params.conf       # CORS configuration
    ├── websocket_params.conf  # WebSocket support (HMR)
    └── sse_params.conf        # Server-Sent Events
```

**1. proxy_params.conf:**
```nginx
proxy_http_version 1.1;
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-Host $host;
proxy_set_header X-Forwarded-Port $server_port;
proxy_redirect off;
```

**2. cors_params.conf:**
```nginx
add_header Access-Control-Allow-Origin $http_origin always;
add_header Access-Control-Allow-Methods "GET, POST, PUT, DELETE, PATCH, OPTIONS" always;
add_header Access-Control-Allow-Headers "Content-Type, Authorization, X-Requested-With" always;
add_header Access-Control-Allow-Credentials "true" always;
add_header Access-Control-Max-Age 86400 always;

# Handle preflight
if ($request_method = OPTIONS) {
    return 204;
}
```

**3. websocket_params.conf:**
```nginx
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection "upgrade";
proxy_cache_bypass $http_upgrade;
```

**4. sse_params.conf:**
```nginx
proxy_set_header Connection '';
proxy_http_version 1.1;
chunked_transfer_encoding off;
proxy_buffering off;
proxy_cache off;
proxy_read_timeout 86400s;
```

#### **Performance Optimizations**

**1. Compression:**
```nginx
gzip on;
gzip_vary on;
gzip_comp_level 6;
gzip_min_length 1000;
gzip_proxied any;
gzip_types 
    text/plain 
    text/css 
    text/javascript 
    application/json
    application/javascript;
```

**2. Caching:**
```nginx
# Static assets
location ~ ^/(assets|_next/static)/ {
    proxy_pass http://web_frontend;
    expires 7d;
    add_header Cache-Control "public, immutable";
}

# API responses (short-lived)
location /api/ {
    proxy_pass http://custom_api/api/;
    add_header Cache-Control "no-cache, must-revalidate";
}
```

**3. Security Headers:**
```nginx
server_tokens off;  # Hide Nginx version
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
```

**4. Client Limits:**
```nginx
client_max_body_size 100M;     # Max upload size
client_body_buffer_size 128k;
keepalive_timeout 65;
keepalive_requests 100;
```

#### **SSL/TLS Configuration (Production)**

```nginx
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name ignitestack.com;
    
    # SSL Certificates (Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/ignitestack.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/ignitestack.com/privkey.pem;
    
    # Modern SSL Configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers 'ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256';
    ssl_prefer_server_ciphers off;
    
    # OCSP Stapling
    ssl_stapling on;
    ssl_stapling_verify on;
    
    # Session Cache
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;
    
    # HSTS
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
}

# HTTP to HTTPS redirect
server {
    listen 80;
    listen [::]:80;
    server_name ignitestack.com;
    return 301 https://$server_name$request_uri;
}
```

---

### 3. Health Checks & Monitoring

#### **Health Check Endpoints**

هر سرویس یک `/health` endpoint دارد:

```javascript
// Custom API - /api/health
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    services: {
      mongodb: mongoConnected,
      redis: redisConnected,
      saleor: saleorReachable
    }
  });
});
```

#### **Monitoring با Docker**

```bash
# وضعیت تمام سرویس‌ها
docker compose ps

# لاگ‌های Real-time
docker compose logs -f custom-api

# استفاده منابع
docker stats

# Health check status
docker inspect ignitestack_custom_api | grep Health -A 10
```

#### **Jaeger Distributed Tracing**

```
http://localhost:16686
```

**کاربردها:**
- Trace کردن requestها در سراسر microservices
- تشخیص bottleneck ها
- Performance monitoring
- Error tracking

**مثال استفاده در Custom API:**
```javascript
import { initTracer } from 'jaeger-client';

const tracer = initTracer({
  serviceName: 'custom-api',
  sampler: { type: 'const', param: 1 }
});

// در هر request
const span = tracer.startSpan('api_request');
span.setTag('endpoint', req.path);
// ... do work
span.finish();
```

#### **Metrics Collection (Optional)**

**Prometheus + Grafana Stack:**

```yaml
# docker-compose.monitoring.yml
prometheus:
  image: prom/prometheus
  volumes:
    - ./prometheus.yml:/etc/prometheus/prometheus.yml
  ports:
    - "9090:9090"

grafana:
  image: grafana/grafana
  ports:
    - "3000:3000"
  environment:
    - GF_SECURITY_ADMIN_PASSWORD=admin
```

**Key Metrics:**
- Request Rate (req/sec)
- Response Time (p50, p95, p99)
- Error Rate (%)
- Resource Usage (CPU, Memory)
- Database Connections
- Cache Hit Rate

---

### 4. Deployment Strategy

#### **Development Environment**
```bash
# Start all services
docker compose up -d

# With build
docker compose up --build -d

# Specific services
docker compose up -d custom-api web-frontend
```

#### **Production Environment**
```bash
# Production build
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d

# With resource limits
docker compose --compatibility up -d

# Zero-downtime deployment
docker compose up -d --no-deps --build custom-api
```

#### **Scaling Services**

```bash
# Scale web frontend to 3 instances
docker compose up -d --scale web-frontend=3

# Nginx will automatically load balance
```

#### **Backup & Restore**

```bash
# Backup script
./scripts/backup.sh

# Includes:
# - MongoDB dump
# - PostgreSQL dump
# - Redis snapshot
# - MinIO data
# - Environment configs
```

---

### 5. Security Measures

#### **Network Isolation**
- تمام سرویس‌ها در یک **private network** هستند
- فقط Nginx به اینترنت exposed است
- Container-to-container communication بدون expose کردن port

#### **Secret Management**
```bash
# استفاده از .env برای secrets
# هرگز commit نکنید!
.env
.env.local
.env.production
```

#### **Image Security**
```dockerfile
# استفاده از official images
FROM node:18-alpine

# Non-root user
USER node

# Security updates
RUN apk upgrade --no-cache
```

#### **Rate Limiting در Nginx**
```nginx
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=100r/m;
limit_req_zone $binary_remote_addr zone=login_limit:10m rate=5r/m;

location /api/ {
    limit_req zone=api_limit burst=20 nodelay;
}

location /api/auth/login {
    limit_req zone=login_limit burst=2 nodelay;
}
```

---

## 📦 Monorepo Structure

### نمای کلی

پروژه **IgniteStack** از معماری **Monorepo** با **pnpm workspaces** استفاده می‌کند که مزایای زیر را دارد:

✅ **مدیریت یکپارچه dependencies**  
✅ **Code sharing** بین پروژه‌ها  
✅ **Atomic commits** برای تغییرات مرتبط  
✅ **Simplified versioning**  
✅ **Better developer experience**

### ساختار کلی پروژه

```
IgniteStack/
├── .github/                           # GitHub Actions & Workflows
├── .git/                              # Git repository
├── .env                               # Environment variables (Root)
├── .env.example                       # Example env file
├── .gitignore                         # Git ignore rules
├── docker-compose.yml                 # Main Docker Compose
├── docker-compose.strapi.dev.yml      # Strapi dev compose
├── docker-compose.yml.backup          # Backup compose files
├── LICENSE.md                         # License
├── README.md                          # Main documentation
│
├── ghaem-plastic-project/             # 🎯 MAIN MONOREPO
│   ├── package.json                   # Root package.json
│   ├── pnpm-workspace.yaml            # Workspace configuration
│   ├── pnpm-lock.yaml                 # Lockfile
│   ├── apps/                          # 📱 Applications
│   │   ├── api/                       # Custom Backend API
│   │   ├── web/                       # Next.js Website
│   │   └── admin-vip/                 # Admin Panel
│   ├── packages/                      # 📦 Shared Packages
│   │   ├── identity-logic/            # Auth & User logic
│   │   └── e-commerce-logic/          # E-commerce utilities
│   └── scripts/                       # Build & dev scripts
│       └── launch.js                  # Monorepo launcher
│
├── my-cms/                            # Strapi CMS (Standalone)
│   ├── package.json
│   ├── Dockerfile
│   ├── Dockerfile.dev
│   ├── config/                        # Strapi configurations
│   ├── database/                      # SQLite database
│   ├── public/                        # Public assets
│   └── types/                         # Generated types
│
├── strapi-deployments/                # 🚀 Dynamic Strapi Instances
│   ├── dev/                           # Development instance
│   ├── production/                    # Production instance
│   └── [dynamic-instances]/           # CLI-created instances
│
├── serverfrontend/                    # Server Control Center
│   ├── package.json
│   ├── Dockerfile
│   ├── App.tsx                        # Main component
│   ├── components/                    # React components
│   └── services/                      # API services
│
├── nginx/                             # Nginx Configuration
│   ├── nginx.conf                     # Main config
│   ├── nginx-simple.conf              # Simplified version
│   ├── nginx-clean.conf               # Clean version
│   ├── NGINX-GUIDE.md                 # Nginx documentation
│   └── conf.d/                        # Modular configs
│       ├── proxy_params.conf
│       ├── cors_params.conf
│       ├── websocket_params.conf
│       └── sse_params.conf
│
├── database-infrastructure/           # 🗄️ Database Cluster
│   ├── docker-compose.db.yml          # DB compose file
│   ├── README.md                      # DB documentation
│   ├── QUICKSTART.md
│   ├── ARCHITECTURE.md
│   ├── start.sh                       # Start script
│   ├── start-clean.sh                 # Clean start
│   ├── backup.sh                      # Backup automation
│   ├── health-check.sh                # Health monitoring
│   ├── postgres/                      # PostgreSQL configs
│   ├── redis/                         # Redis configs
│   ├── clickhouse/                    # ClickHouse configs
│   ├── minio/                         # MinIO configs
│   ├── monitoring/                    # Prometheus & Grafana
│   └── logs/                          # Log files
│
├── saleor-platform/                   # Saleor E-commerce
│   ├── docker-compose.yml
│   ├── backend.env
│   ├── common.env
│   └── setup-e2e-db.sh
│
├── scripts/                           # 🛠️ Utility Scripts
│   ├── README.md
│   ├── status.sh                      # Check system status
│   ├── backup.sh                      # Backup automation
│   ├── setup-cicd.sh                  # CI/CD setup
│   ├── rename-project.sh              # Project renaming
│   ├── rename-persian.sh              # Persian filename fix
│   └── preview-rename.sh              # Preview rename
│
├── cli-modules/                       # CLI Modules
│   ├── README.md
│   └── strapi-manager.sh              # Strapi management
│
├── logs/                              # Application Logs
│
├── ignite-cli.sh                      # 🔥 Main CLI Tool
├── strapi-cli.sh                      # Strapi CLI
├── strapi.sh                          # Legacy Strapi script
├── ignite.sh                          # Legacy ignite script
├── install-cli.sh                     # CLI installer
├── setup-aliases.sh                   # Bash aliases
├── demo-cli.sh                        # CLI demo
├── cleanup-orphans.sh                 # Docker cleanup
│
└── [Documentation Files]              # 📚 Extensive Docs
    ├── ARCHITECTURE-ANALYSIS.md
    ├── CLI-README.md
    ├── CLI-SUMMARY.md
    ├── CLI-CHANGELOG.md
    ├── STRAPI-ARCHITECTURE.md
    ├── STRAPI-CLI-README.md
    ├── STRAPI-DEPLOYMENT-GUIDE.md
    ├── STRAPI-DEPLOYMENT-PIPELINE.md
    ├── STRAPI-DOCS-INDEX.md
    ├── STRAPI-DOCS-SUMMARY.md
    ├── STRAPI-FORK-ROADMAP.md
    ├── STRAPI-GUIDE.md
    ├── STRAPI-MANAGER-README.md
    ├── STRAPI-PERFORMANCE.md
    ├── STRAPI-QUICK-REF.md
    ├── STRAPI-QUICK-START.md
    ├── STRAPI-README.md
    ├── STRAPI-SUMMARY.md
    ├── STRAPI-TROUBLESHOOTING.md
    ├── DATABASE-MIGRATION-ANALYSIS.md
    ├── CONFIG-MANAGEMENT-README.md
    ├── GIT-PUSH-SUMMARY.md
    ├── PROJECT-REVIEW.md
    └── COMPLETE-ARCHITECTURE.md       # این فایل!
```

---

### Monorepo اصلی: `ghaem-plastic-project/`

#### **pnpm-workspace.yaml**
```yaml
packages:
  - apps/*           # تمام applications
  - packages/*       # تمام shared packages

ignoredBuiltDependencies:
  - unrs-resolver

onlyBuiltDependencies:
  - bcrypt          # Compiled dependency
  - sharp           # Image processing
```

#### **Root package.json**
```json
{
  "name": "ghaem-plastic-monorepo",
  "private": true,
  "scripts": {
    "dev": "node scripts/launch.js && concurrently ...",
    "build": "pnpm --filter web build && pnpm --filter admin-vip build",
    "start": "concurrently ..."
  },
  "devDependencies": {
    "boxen": "^8.0.1",
    "chalk": "^5.5.0",
    "chalk-animation": "^2.0.3",
    "cli-progress": "^3.12.0",
    "concurrently": "^8.2.2",
    "gradient-string": "^3.0.0",
    "ora": "^8.2.0",
    "wait-on": "^8.0.4"
  },
  "packageManager": "pnpm@10.20.0+sha512..."
}
```

---

### Apps (Applications)

#### **1. apps/api/** - Custom Backend API

```
apps/api/
├── package.json                    # Dependencies
├── server.js                       # Express entry point
├── scheduler.js                    # Cron jobs
├── Dockerfile                      # Production build
├── CLEAN-ARCHITECTURE.md           # Architecture docs
├── README.md
├── .env
└── src/
    ├── api/                        # Legacy routes
    ├── routes/                     # New clean routes
    │   └── admin/                  # Admin routes
    ├── controllers/                # Request handlers
    ├── services/                   # Business logic
    ├── repositories/               # Data access
    ├── models/                     # Mongoose schemas
    ├── middlewares/                # Express middlewares
    ├── validators/                 # Zod schemas
    ├── dto/                        # Data transfer objects
    ├── config/                     # Configuration
    ├── utils/                      # Utilities
    └── data/                       # Static data
```

**Key Dependencies:**
```json
{
  "dependencies": {
    "@ghaem-plastic/e-commerce-logic": "workspace:*",
    "@ghaem-plastic/identity-logic": "workspace:*",
    "express": "^4.19.2",
    "mongoose": "^8.5.1",
    "redis": "^5.6.1",
    "axios": "^1.11.0",
    "jsonwebtoken": "^9.0.2",
    "bcrypt": "^5.1.1",
    "zod": "^4.0.15"
  }
}
```

#### **2. apps/web/** - Next.js Frontend

```
apps/web/
├── package.json
├── next.config.ts                  # Next.js configuration
├── Dockerfile                      # Production build
├── tailwind.config.js              # Tailwind CSS
├── tsconfig.json                   # TypeScript config
└── src/
    ├── app/                        # App Router
    │   ├── (auth)/                 # Auth route group
    │   ├── (main)/                 # Main route group
    │   ├── layout.tsx              # Root layout
    │   ├── globals.css
    │   └── api/                    # API routes
    ├── components/                 # React components
    ├── contexts/                   # React contexts
    ├── hooks/                      # Custom hooks
    ├── lib/                        # Utilities
    ├── services/                   # API services
    ├── types/                      # TypeScript types
    ├── models/                     # Data models
    └── utils/                      # Helper functions
```

**Key Dependencies:**
```json
{
  "dependencies": {
    "next": "15.4.5",
    "react": "19.1.0",
    "@apollo/client": "^3.13.8",
    "framer-motion": "^11.0.0",
    "tailwindcss": "^3.4.17"
  }
}
```

#### **3. apps/admin-vip/** - Admin Panel

```
apps/admin-vip/
├── package.json
├── vite.config.ts                  # Vite configuration
├── Dockerfile.dev                  # Development build
├── codegen.ts                      # GraphQL code generator
├── tailwind.config.js
└── src/
    ├── pages/                      # Page components
    │   ├── executive-overview-dashboard/
    │   ├── sales-dashboard/
    │   ├── financial-dashboard/
    │   ├── operations-dashboard/
    │   └── customer-insights/
    ├── components/                 # Reusable components
    ├── api/                        # API integration
    ├── services/                   # Business logic
    ├── gql/                        # GraphQL queries
    │   └── generated/              # Auto-generated types
    ├── hooks/                      # Custom hooks
    ├── hoc/                        # Higher-order components
    ├── styles/                     # CSS files
    ├── App.jsx                     # Root component
    ├── Routes.jsx                  # Routing
    └── index.jsx                   # Entry point
```

**Key Dependencies:**
```json
{
  "dependencies": {
    "react": "^18.2.0",
    "vite": "^5.4.11",
    "@apollo/client": "^3.13.8",
    "@reduxjs/toolkit": "^2.6.1",
    "recharts": "^2.15.2",
    "react-hook-form": "^7.55.0"
  }
}
```

---

### Packages (Shared Logic)

#### **1. packages/identity-logic/** - Authentication & User Management

```
packages/identity-logic/
├── package.json
└── src/
    ├── core/
    │   ├── user.service.js         # User CRUD
    │   └── recommendation.service.js
    └── security/
        ├── token.service.js        # JWT utilities
        └── password.service.js     # Password hashing
```

**package.json:**
```json
{
  "name": "@ghaem-plastic/identity-logic",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": {
    "./core/user.service.js": "./src/core/user.service.js",
    "./security/token.service.js": "./src/security/token.service.js",
    "./security/password.service.js": "./src/security/password.service.js"
  },
  "dependencies": {
    "bcryptjs": "^3.0.2",
    "jsonwebtoken": "^9.0.2",
    "mongoose": "^8.5.1"
  }
}
```

**استفاده در API:**
```javascript
import { createUser, authenticateUser } from '@ghaem-plastic/identity-logic/core/user.service.js';
import { generateTokens } from '@ghaem-plastic/identity-logic/security/token.service.js';
```

#### **2. packages/e-commerce-logic/** - E-commerce Utilities

```
packages/e-commerce-logic/
├── package.json
└── src/
    └── reviews/
        ├── Review.model.js         # Mongoose model
        └── review.service.js       # Review logic
```

**package.json:**
```json
{
  "name": "@ghaem-plastic/e-commerce-logic",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": {
    "./reviews/Review.model.js": "./src/reviews/Review.model.js",
    "./reviews/review.service.js": "./src/reviews/review.service.js"
  },
  "dependencies": {
    "mongoose": "^8.17.0"
  }
}
```

---

### Scripts & Automation

#### **scripts/launch.js** - Monorepo Launcher
```javascript
import boxen from 'boxen';
import chalk from 'chalk';
import ora from 'ora';

// Animated startup
console.log(chalk.cyan.bold('🔥 Starting IgniteStack Development Environment...'));

const spinner = ora('Initializing services...').start();
// Check dependencies, start services, etc.
spinner.succeed('All services ready!');

console.log(boxen('Development server running on http://localhost:3001', {
  padding: 1,
  margin: 1,
  borderStyle: 'round',
  borderColor: 'green'
}));
```

#### **Development Workflow**

```bash
# 1. Install dependencies (first time)
pnpm install

# 2. Start development servers
pnpm dev

# خروجی:
# 🔥 Starting IgniteStack...
# ✓ API server running on http://localhost:3000
# ✓ Web frontend running on http://localhost:3001
# ✓ Admin panel running on http://localhost:4029

# 3. Build for production
pnpm build

# 4. Start production servers
pnpm start
```

---

### Dependency Management

#### **Workspace Dependencies**

```bash
# افزودن dependency به یک workspace خاص
pnpm add axios --filter api
pnpm add react --filter web

# افزودن shared package
pnpm add @ghaem-plastic/identity-logic --filter api

# Update all dependencies
pnpm update -r

# Install all dependencies
pnpm install --frozen-lockfile
```

#### **Shared Dependencies**

Dependencies که در چند workspace استفاده می‌شوند در root نصب می‌شوند:
```json
{
  "devDependencies": {
    "typescript": "^5.0.0",
    "eslint": "^8.0.0",
    "prettier": "^3.0.0"
  }
}
```

---

### Build & Deployment

#### **Docker Build Context**

تمام apps از **root directory** build می‌شوند:

```dockerfile
# apps/api/Dockerfile
FROM node:18-alpine

WORKDIR /app

# کپی کردن workspace files
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages ./packages
COPY apps/api ./apps/api

# نصب pnpm
RUN npm install -g pnpm@10.20.0

# نصب dependencies
RUN pnpm install --frozen-lockfile

WORKDIR /app/apps/api

EXPOSE 3000

CMD ["pnpm", "start"]
```

**Build Command:**
```bash
docker build -f apps/api/Dockerfile -t ignitestack-api .
```

---

## 🐳 Docker Services

### نمای کلی

پلتفرم IgniteStack از **14+ سرویس Docker** استفاده می‌کند که همگی از طریق `docker-compose.yml` مدیریت می‌شوند.

#### **دسته‌بندی سرویس‌ها**

```
📦 IgniteStack Platform (14 Services)
│
├── 🌐 Gateway Layer (1)
│   └── nginx - Reverse Proxy & Load Balancer
│
├── 🎨 Frontend Layer (3)
│   ├── web-frontend - Next.js Main Website
│   ├── admin-frontend - React Admin Panel  
│   └── serverfrontend - Server Control Center
│
├── ⚙️ Backend Layer (3)
│   ├── custom-api - Node.js Express API
│   ├── saleor-api - E-commerce GraphQL Engine
│   └── strapi - Headless CMS (Dynamic)
│
├── 💾 Database Layer (3)
│   ├── mongodb - NoSQL Database
│   ├── saleor-db - PostgreSQL for Saleor
│   └── custom-redis - Redis Cache
│
├── 🔄 Supporting Services (2)
│   ├── saleor-redis - Redis for Saleor
│   └── saleor-dashboard - Saleor Admin UI
│
└── 🛠️ Development Tools (2)
    ├── jaeger - Distributed Tracing
    └── mailpit - Email Testing
```

---

### جدول کامل Docker Services

| # | Service Name | Image | Container Name | Ports | Dependencies | Health Check |
|---|--------------|-------|----------------|-------|--------------|--------------|
| 1 | **nginx** | `nginx:1.25-alpine` | `ignitestack_nginx` | `80:80`, `443:443` | web-frontend, custom-api, saleor-api, saleor-dashboard, serverfrontend | ✅ curl localhost |
| 2 | **web-frontend** | Custom Build | `ignitestack_web_frontend` | `3001:3001` | custom-api | ✅ wget localhost:3001 |
| 3 | **admin-frontend** | Custom Build (Dev) | `ignitestack_admin_frontend` | `5174:5173` | custom-api | ✅ wget localhost:5173 |
| 4 | **serverfrontend** | Custom Build | `ignitestack_serverfrontend` | Internal only | custom-api | ✅ wget localhost:5173 |
| 5 | **custom-api** | Custom Build | `ignitestack_custom_api` | Internal only | mongodb, custom-redis, saleor-api | ✅ curl localhost:3000/health |
| 6 | **mongodb** | `mongo:6.0` | `ignitestack_mongodb` | `27017:27017` | None | ✅ mongosh ping |
| 7 | **custom-redis** | `redis:7.0-alpine` | `ignitestack_custom_redis` | `6379:6379` | None | ✅ redis-cli ping |
| 8 | **saleor-api** | `ghcr.io/saleor/saleor:3.22` | `ignitestack_saleor_api` | `8000:8000` | saleor-db, saleor-redis, jaeger, mailpit | ✅ Python requests check |
| 9 | **saleor-dashboard** | `ghcr.io/saleor/saleor-dashboard:3.22` | `ignitestack_saleor_dashboard` | `9000:80` | None | ✅ wget localhost:80 |
| 10 | **saleor-db** | `postgres:15-alpine` | `ignitestack_saleor_db` | Internal only | None | ✅ pg_isready |
| 11 | **saleor-redis** | `redis:7.0-alpine` | `ignitestack_saleor_redis` | Internal only | None | ✅ redis-cli ping |
| 12 | **jaeger** | `jaegertracing/all-in-one:latest` | `ignitestack_jaeger` | `16686:16686` | None | ✅ wget localhost:16686 |
| 13 | **mailpit** | `axllent/mailpit` | `ignitestack_mailpit` | `1025:1025`, `8025:8025` | None | No health check |
| 14+ | **strapi-{env}** | Custom Build (Dynamic) | `strapi_{env}` | Dynamic | None | ✅ wget localhost:1337 |

---

### جزئیات هر سرویس

#### **1. Nginx (Reverse Proxy)**

```yaml
nginx:
  image: nginx:1.25-alpine
  container_name: ignitestack_nginx
  ports:
    - "80:80"      # HTTP
    - "443:443"    # HTTPS (آماده SSL)
  volumes:
    - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
    - ./nginx/conf.d:/etc/nginx/conf.d:ro
  depends_on:
    web-frontend:
      condition: service_started
    custom-api:
      condition: service_started
    saleor-api:
      condition: service_started
    saleor-dashboard:
      condition: service_started
    serverfrontend:
      condition: service_started
  restart: unless-stopped
  networks:
    - ignitestack-network
  healthcheck:
    test: ["CMD-SHELL", "curl -f http://127.0.0.1:80/ || exit 1"]
    interval: 30s
    timeout: 10s
    retries: 3
    start_period: 10s
```

**نقش:**
- Gateway اصلی برای تمام ترافیک خارجی
- مسیریابی به سرویس‌های مختلف
- Load balancing و caching
- SSL termination (آماده برای Production)

**مسیرهای اصلی:**
- `/` → web-frontend (Next.js)
- `/api/` → custom-api (Express)
- `/admin-panel/` → admin-frontend (React)
- `/server/` → serverfrontend (React)
- `/dashboard/` → saleor-dashboard

---

#### **2. Web Frontend (Next.js 15)**

```yaml
web-frontend:
  build:
    context: .
    dockerfile: ./ghaem-plastic-project/apps/web/Dockerfile
    args:
      - BUILDKIT_INLINE_CACHE=1
    network: host
  container_name: ignitestack_web_frontend
  ports:
    - "3001:3001"
  environment:
    - NODE_ENV=production
    - NEXT_PUBLIC_API_URL=http://custom-api:3000/api
    - API_BASE_URL=http://custom-api:3000
    - SALEOR_API_URL=http://saleor-api:8000/graphql/
    - STRAPI_API_URL=http://strapi:1337/api
    - HOSTNAME=0.0.0.0
    - PORT=3001
  depends_on:
    custom-api:
      condition: service_started
  restart: unless-stopped
  healthcheck:
    test: ["CMD-SHELL", "wget --no-verbose --tries=1 --spider http://127.0.0.1:3001/ || exit 1"]
    interval: 30s
    timeout: 10s
    retries: 3
    start_period: 40s
```

**ویژگی‌ها:**
- Server-Side Rendering (SSR)
- Static Site Generation (SSG)
- App Router (Next.js 15)
- React 19 Server Components
- TypeScript support
- Standalone build for production

---

#### **3. Admin Frontend (React + Vite)**

```yaml
admin-frontend:
  build:
    context: .
    dockerfile: ./ghaem-plastic-project/apps/admin-vip/Dockerfile.dev
  container_name: ignitestack_admin_frontend
  ports:
    - "5174:5173"
  environment:
    - VITE_ADMIN_API_URL=http://192.168.183.128/api
    - NODE_ENV=development
  volumes:
    - ./ghaem-plastic-project/apps/admin-vip/src:/app/apps/admin-vip/src:rw
  restart: unless-stopped
  healthcheck:
    test: ["CMD-SHELL", "wget --no-verbose --tries=1 --spider http://127.0.0.1:5173/ || exit 1"]
    interval: 30s
```

**ویژگی‌ها:**
- Hot Module Replacement (HMR) با Vite
- React 19 برای UI
- Volume mapping برای توسعه live
- دسترسی به Custom API

---

#### **4. Server Control Frontend**

```yaml
serverfrontend:
  build:
    context: .
    dockerfile: ./serverfrontend/Dockerfile
  container_name: ignitestack_serverfrontend
  volumes:
    - ./serverfrontend:/app:rw
    - serverfrontend_node_modules:/app/node_modules
  environment:
    - NODE_ENV=development
    - GEMINI_API_KEY=${GEMINI_API_KEY:-}
  restart: unless-stopped
  healthcheck:
    test: ["CMD-SHELL", "wget --no-verbose --tries=1 --spider http://127.0.0.1:5173/ || exit 1"]
```

**ویژگی‌ها:**
- رابط مدیریت سرور
- کنترل Docker containers
- مانیتورینگ سیستم
- Integration با Gemini AI

---

#### **5. Custom API (Node.js Express)**

```yaml
custom-api:
  build:
    context: .
    dockerfile: ./ghaem-plastic-project/apps/api/Dockerfile
    args:
      - BUILDKIT_INLINE_CACHE=1
    network: host
  container_name: ignitestack_custom_api
  dns:
    - 8.8.8.8
    - 1.1.1.1
  environment:
    - NODE_ENV=production
    - MONGO_URI=mongodb://mongodb:27017/ignitestack
    - REDIS_URL=redis://custom-redis:6379
    - SALEOR_API_URL=http://saleor-api:8000/graphql/
    - JWT_ACCESS_SECRET=your_secret
    - JWT_REFRESH_SECRET=your_secret
    - CHANNEL=default-channel
    - STRAPI_API_URL=http://strapi:1337/api
    - DISABLE_SALEOR_SEARCH=true
  volumes:
    - /var/run/docker.sock:/var/run/docker.sock:rw
  user: "0:999"
  depends_on:
    mongodb:
      condition: service_healthy
    custom-redis:
      condition: service_healthy
    saleor-api:
      condition: service_started
  healthcheck:
    test: ["CMD-SHELL", "curl -f http://localhost:3000/health || exit 1"]
    interval: 30s
    start_period: 40s
```

**ویژگی‌های خاص:**
- دسترسی به Docker socket برای مدیریت containers
- DNS سفارشی (8.8.8.8)
- User 0:999 برای دسترسی Docker
- Integration با MongoDB, Redis, Saleor, Strapi

---

#### **6. MongoDB**

```yaml
mongodb:
  image: mongo:6.0
  container_name: ignitestack_mongodb
  environment:
    - MONGO_INITDB_ROOT_USERNAME=admin
    - MONGO_INITDB_ROOT_PASSWORD=strongPassword123
    - MONGO_INITDB_DATABASE=ignitestack
  volumes:
    - mongodb_data:/data/db
  restart: unless-stopped
  healthcheck:
    test: ["CMD", "mongosh", "--eval", "db.adminCommand('ping')"]
    interval: 10s
    timeout: 5s
    retries: 5
    start_period: 30s
```

**استفاده:**
- ذخیره اطلاعات کاربران
- سشن‌ها و refresh tokens
- سبد خرید موقت
- آنالیتیکس و لاگ‌ها

---

#### **7 & 8. Redis (دو نمونه)**

**Custom Redis:**
```yaml
custom-redis:
  image: redis:7.0-alpine
  command: redis-server --requirepass redisPassword123
  volumes:
    - custom_redis_data:/data
  healthcheck:
    test: ["CMD", "redis-cli", "--no-auth-warning", "-a", "redisPassword123", "ping"]
```

**Saleor Redis:**
```yaml
saleor-redis:
  image: redis:7.0-alpine
  volumes:
    - saleor_redis_data:/data
  healthcheck:
    test: ["CMD", "redis-cli", "ping"]
```

**جداسازی:**
- Custom Redis: برای Custom API (sessions, cache)
- Saleor Redis: برای Saleor (Celery, cache)

---

#### **9. Saleor API (E-commerce Engine)**

```yaml
saleor-api:
  image: ghcr.io/saleor/saleor:3.22
  container_name: ignitestack_saleor_api
  ports:
    - "8000:8000"
  depends_on:
    saleor-db:
      condition: service_healthy
    saleor-redis:
      condition: service_healthy
    jaeger:
      condition: service_started
    mailpit:
      condition: service_started
  volumes:
    - saleor-media:/app/media
  environment:
    - DATABASE_URL=postgres://saleor:password@saleor-db:5432/saleor
    - REDIS_URL=redis://saleor-redis:6379/0
    - CELERY_BROKER_URL=redis://saleor-redis:6379/1
    - DEFAULT_FROM_EMAIL=noreply@ignitestack.com
    - ALLOWED_HOSTS=saleor-api,localhost,192.168.183.128
    - SECRET_KEY=your-secret-key
  healthcheck:
    test: ["CMD-SHELL", "python -c 'import requests; requests.get(\"http://127.0.0.1:8000/\")' || exit 1"]
    start_period: 60s
```

**ویژگی‌ها:**
- GraphQL API برای e-commerce
- مدیریت محصولات، سفارشات، کاربران
- Celery برای background tasks
- Jaeger integration برای tracing
- Mailpit برای email testing

---

#### **10. PostgreSQL (Saleor Database)**

```yaml
saleor-db:
  image: postgres:15-alpine
  container_name: ignitestack_saleor_db
  volumes:
    - saleor_db_data:/var/lib/postgresql/data
  environment:
    - POSTGRES_USER=saleor
    - POSTGRES_PASSWORD=strongSaleorPassword123
    - POSTGRES_DB=saleor
  healthcheck:
    test: ["CMD-SHELL", "pg_isready -U saleor"]
    interval: 5s
```

**Schema:**
- بیش از 150 جدول
- Migration management با Django
- Backup روزانه

---

#### **11. Saleor Dashboard**

```yaml
saleor-dashboard:
  image: ghcr.io/saleor/saleor-dashboard:3.22
  container_name: ignitestack_saleor_dashboard
  ports:
    - "9000:80"
  environment:
    - API_URL=http://192.168.183.128:8000/graphql/
  healthcheck:
    test: ["CMD-SHELL", "wget --no-verbose --tries=1 --spider http://127.0.0.1:80/ || exit 1"]
```

**ویژگی‌ها:**
- رابط گرافیکی مدیریت Saleor
- مدیریت محصولات، سفارشات، مشتریان
- گزارش‌گیری و آنالیتیکس

---

#### **12. Jaeger (Distributed Tracing)**

```yaml
jaeger:
  image: jaegertracing/all-in-one:latest
  container_name: ignitestack_jaeger
  ports:
    - "16686:16686"
  healthcheck:
    test: ["CMD-SHELL", "wget --no-verbose --tries=1 --spider http://127.0.0.1:16686/ || exit 1"]
```

**استفاده:**
- Trace کردن requestها در microservices
- Performance monitoring
- Debug کردن مشکلات توزیع شده

---

#### **13. Mailpit (Email Testing)**

```yaml
mailpit:
  image: axllent/mailpit
  container_name: ignitestack_mailpit
  ports:
    - "1025:1025"  # SMTP
    - "8025:8025"  # Web UI
```

**ویژگی‌ها:**
- SMTP server برای development
- Web UI برای مشاهده ایمیل‌ها
- جایگزین Mailhog

---

#### **14. Strapi CMS (Dynamic Services)**

```yaml
# مثال: strapi-prod-lst
strapi-prod-lst:
  build:
    context: .
    dockerfile: ./my-cms/Dockerfile
  container_name: strapi_prod_lst
  ports:
    - "1337:1337"
  environment:
    - DATABASE_CLIENT=postgres
    - DATABASE_HOST=postgres-primary
    - DATABASE_PORT=5432
    - DATABASE_NAME=strapi_prod_lst
    - DATABASE_USERNAME=strapi_user
    - DATABASE_PASSWORD=secure_password
    - JWT_SECRET=generated_jwt_secret
    - ADMIN_JWT_SECRET=generated_admin_jwt_secret
    - APP_KEYS=generated_app_keys
  volumes:
    - ./strapi-deployments/prod/lst/public:/app/public
    - ./strapi-deployments/prod/lst/uploads:/app/public/uploads
  restart: unless-stopped
  healthcheck:
    test: ["CMD-SHELL", "wget --no-verbose --tries=1 --spider http://127.0.0.1:1337/_health || exit 1"]
```

**مدیریت:**
- سرویس‌های Strapi به صورت dynamic توسط CLI ایجاد می‌شوند
- هر deployment جدا از بقیه
- Database جداگانه برای هر نمونه

---

### تنظیمات Network

```yaml
networks:
  ignitestack-network:
    driver: bridge
```

**مشخصات:**
- یک شبکه bridge مشترک برای تمام سرویس‌ها
- DNS داخلی: سرویس‌ها با نام container یکدیگر را پیدا می‌کنند
- Isolation از شبکه host

**ارتباطات داخلی:**
```
nginx → web-frontend:3001
nginx → custom-api:3000
nginx → admin-frontend:5173
nginx → serverfrontend:5173
nginx → saleor-dashboard:80

custom-api → mongodb:27017
custom-api → custom-redis:6379
custom-api → saleor-api:8000
custom-api → strapi:1337

saleor-api → saleor-db:5432
saleor-api → saleor-redis:6379
saleor-api → jaeger:6831
saleor-api → mailpit:1025

web-frontend → custom-api:3000
admin-frontend → custom-api:3000
serverfrontend → custom-api:3000
```

---

### Volumes و Persistence

```yaml
volumes:
  mongodb_data:              # MongoDB data directory
  saleor_db_data:           # PostgreSQL data directory
  saleor_redis_data:        # Saleor Redis data
  saleor-media:             # Saleor uploaded files
  strapi_data:              # Strapi app data
  strapi_database:          # Strapi SQLite (dev)
  custom_redis_data:        # Custom Redis data
  serverfrontend_node_modules:  # Node modules cache
```

#### **جدول Volumes**

| Volume Name | Type | Size (Typical) | Backup Priority | Description |
|-------------|------|----------------|-----------------|-------------|
| `mongodb_data` | Named | 1-5 GB | 🔴 Critical | User data, sessions, analytics |
| `saleor_db_data` | Named | 2-10 GB | 🔴 Critical | Products, orders, customers |
| `saleor_redis_data` | Named | 100-500 MB | 🟡 Medium | Cache, Celery tasks |
| `saleor-media` | Named | 500 MB - 10 GB | 🔴 Critical | Product images, uploads |
| `custom_redis_data` | Named | 50-200 MB | 🟡 Medium | API cache, sessions |
| `serverfrontend_node_modules` | Named | 200-500 MB | 🟢 Low | Dependencies cache |

#### **Volume Mapping (Bind Mounts)**

```yaml
# Nginx configuration files
./nginx/nginx.conf → /etc/nginx/nginx.conf:ro
./nginx/conf.d → /etc/nginx/conf.d:ro

# Admin frontend live reload
./ghaem-plastic-project/apps/admin-vip/src → /app/apps/admin-vip/src:rw

# Server frontend live reload
./serverfrontend → /app:rw

# Docker socket (for container management)
/var/run/docker.sock → /var/run/docker.sock:rw

# Strapi dynamic deployments
./strapi-deployments/{env}/{name}/public → /app/public
./strapi-deployments/{env}/{name}/uploads → /app/public/uploads
```

#### **Backup Strategy**

```bash
# MongoDB backup
docker exec ignitestack_mongodb mongodump --out=/backup

# PostgreSQL backup
docker exec ignitestack_saleor_db pg_dump -U saleor saleor > backup.sql

# Volume backup
docker run --rm -v mongodb_data:/data -v $(pwd):/backup alpine tar czf /backup/mongodb_backup.tar.gz /data
```

---

### Service Dependencies Graph

```
          ┌─────────┐
          │  nginx  │ (Entry Point)
          └────┬────┘
               │
      ┌────────┼────────┬────────┬────────┐
      │        │        │        │        │
      ▼        ▼        ▼        ▼        ▼
 ┌─────────┐ ┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐
 │   web   │ │  api  │ │ admin │ │server │ │saleor │
 │frontend │ │       │ │       │ │  ui   │ │  dash │
 └────┬────┘ └───┬───┘ └───┬───┘ └───┬───┘ └───────┘
      │          │         │         │
      │    ┌─────┴─────────┴─────────┘
      │    │
      ▼    ▼
 ┌─────────────┐
 │ custom-api  │
 └──────┬──────┘
        │
   ┌────┼─────┬─────────┐
   │    │     │         │
   ▼    ▼     ▼         ▼
┌──────┐ ┌──────┐ ┌──────────┐ ┌────────┐
│mongo │ │redis │ │saleor-api│ │ strapi │
└──────┘ └──────┘ └─────┬────┘ └────────┘
                        │
                 ┌──────┼──────┬────────┐
                 │      │      │        │
                 ▼      ▼      ▼        ▼
            ┌─────┐ ┌─────┐ ┌──────┐ ┌──────┐
            │s-db │ │s-rds│ │jaeger│ │mailpt│
            └─────┘ └─────┘ └──────┘ └──────┘
```

**Legend:**
- s-db = saleor-db
- s-rds = saleor-redis
- mailpt = mailpit

---

## 🌐 Nginx Routing

### نمای کلی

Nginx به عنوان **Reverse Proxy** و **API Gateway** اصلی پلتفرم عمل می‌کند و تمام ترافیک خارجی را مدیریت می‌کند.

#### **وظایف کلیدی:**
1. **مسیریابی** (Routing) - هدایت درخواست‌ها به سرویس‌های مناسب
2. **Load Balancing** - توزیع بار بین نمونه‌های مختلف
3. **SSL Termination** - مدیریت HTTPS (آماده Production)
4. **Caching** - کش کردن فایل‌های استاتیک
5. **Compression** - فشرده‌سازی با gzip
6. **Security** - محافظت در برابر حملات رایج

---

### Upstream Services

Nginx با 6 upstream service ارتباط دارد:

```nginx
# Backend Services
upstream custom_api {
    server custom-api:3000 max_fails=3 fail_timeout=30s;
    keepalive 32;
}

# Frontend Services
upstream web_frontend {
    server web-frontend:3001 max_fails=3 fail_timeout=30s;
    keepalive 32;
}

upstream serverfrontend {
    server serverfrontend:5173 max_fails=3 fail_timeout=30s;
    keepalive 32;
}

upstream admin_frontend {
    server admin-frontend:5173 max_fails=3 fail_timeout=30s;
    keepalive 16;
}

# E-commerce Services
upstream saleor_api {
    server saleor-api:8000 max_fails=3 fail_timeout=30s;
    keepalive 16;
}

upstream saleor_dashboard {
    server saleor-dashboard:80 max_fails=3 fail_timeout=30s;
    keepalive 16;
}
```

#### **پارامترهای Upstream:**
- `max_fails=3` - بعد از 3 خطا، سرویس به عنوان down شناخته می‌شود
- `fail_timeout=30s` - مدت زمانی که سرویس down باقی می‌ماند
- `keepalive=32` - تعداد اتصالات keep-alive به سرویس

---

### جدول کامل مسیرها

| URL Path | Upstream Target | Description | Methods | CORS | WebSocket |
|----------|----------------|-------------|---------|------|-----------|
| `/` | `web-frontend:3001` | صفحه اصلی سایت (Next.js) | ALL | ❌ | ✅ |
| `/api/` | `custom-api:3000/api/` | Custom Backend API | ALL | ✅ | ❌ |
| `/api/docker/logs/` | `custom-api:3000/api/docker/logs/` | Docker Logs (SSE) | GET | ✅ | ❌ (SSE) |
| `/server/` | `serverfrontend:5173/server/` | Server Control Panel | ALL | ❌ | ✅ |
| `/control` | Redirect → `/server/` | Alias برای Server Control | - | - | - |
| `/admin-panel/` | `admin-frontend:5173/admin-panel/` | Admin Dashboard (React) | ALL | ❌ | ✅ |
| `/dashboard/` | `saleor-dashboard:80/` | Saleor E-commerce Dashboard | ALL | ❌ | ❌ |
| `/saleor-api/` | `saleor-api:8000/` | Saleor GraphQL API | ALL | ❌ | ❌ |
| `/assets/`, `/favicon.ico` | `web-frontend:3001` | Static Assets | GET | ❌ | ❌ |
| `/nginx-health` | - (Internal) | Health Check Endpoint | GET | ❌ | ❌ |

---

### تنظیمات مسیرها

#### **1. Root Location - Web Frontend**

```nginx
location / {
    proxy_pass http://web_frontend;
    include /etc/nginx/conf.d/proxy_params.conf;
    include /etc/nginx/conf.d/websocket_params.conf;
}
```

**ویژگی‌ها:**
- پاس دادن تمام requestهای root به Next.js
- پشتیبانی از WebSocket (برای HMR در development)
- No caching (dynamic content)

---

#### **2. Custom API**

```nginx
# Custom API - Main Backend
location /api/ {
    proxy_pass http://custom_api/api/;
    include /etc/nginx/conf.d/proxy_params.conf;
    include /etc/nginx/conf.d/cors_params.conf;
}
```

**ویژگی‌ها:**
- CORS enabled برای frontend access
- Header forwarding برای authentication
- No WebSocket (RESTful API)

---

#### **3. Server-Sent Events (SSE) - Docker Logs**

```nginx
# Server-Sent Events (SSE) - Docker Logs Streaming
location /api/docker/logs/ {
    proxy_pass http://custom_api/api/docker/logs/;
    include /etc/nginx/conf.d/proxy_params.conf;
    include /etc/nginx/conf.d/cors_params.conf;
    include /etc/nginx/conf.d/sse_params.conf;
}
```

**تنظیمات SSE (conf.d/sse_params.conf):**
```nginx
proxy_buffering off;
proxy_cache off;
proxy_read_timeout 3600s;
proxy_send_timeout 3600s;
chunked_transfer_encoding on;
add_header X-Accel-Buffering no;
```

**کاربرد:**
- استریم کردن لاگ‌های Docker به صورت real-time
- Connection timeout طولانی (1 ساعت)
- No buffering برای instant streaming

---

#### **4. Server Control Panel**

```nginx
# Server Control Panel (Vite Dev UI)
location /server/ {
    proxy_pass http://serverfrontend/server/;
    include /etc/nginx/conf.d/proxy_params.conf;
    include /etc/nginx/conf.d/websocket_params.conf;
}

# Alias for /control -> /server/
location /control {
    return 301 /server$request_uri;
}

# Server Control Assets (Vite HMR)
location ~ ^/server/(@vite|node_modules|assets)/ {
    proxy_pass http://serverfrontend;
    include /etc/nginx/conf.d/proxy_params.conf;
    include /etc/nginx/conf.d/websocket_params.conf;
    expires 1h;
}
```

**ویژگی‌ها:**
- Redirect از `/control` به `/server/`
- WebSocket support برای Vite HMR
- Caching برای assets (1 ساعت)

---

#### **5. Admin Panel**

```nginx
# Admin Panel (Dev mode with Vite)
location /admin-panel/ {
    proxy_pass http://admin_frontend/admin-panel/;
    include /etc/nginx/conf.d/proxy_params.conf;
    include /etc/nginx/conf.d/websocket_params.conf;
}

# Admin Panel Assets (Vite HMR)
location ~ ^/admin-panel/(@vite|node_modules|assets|src)/ {
    proxy_pass http://admin_frontend;
    include /etc/nginx/conf.d/proxy_params.conf;
    include /etc/nginx/conf.d/websocket_params.conf;
}
```

**ویژگی‌ها:**
- Development mode با Vite
- Hot Module Replacement
- Source mapping برای debugging

---

#### **6. Saleor Dashboard & API**

```nginx
# Saleor Dashboard
location /dashboard/ {
    proxy_pass http://saleor_dashboard/;
    include /etc/nginx/conf.d/proxy_params.conf;
}

# Saleor API
location /saleor-api/ {
    proxy_pass http://saleor_api/;
    include /etc/nginx/conf.d/proxy_params.conf;
}
```

---

#### **7. Static Assets**

```nginx
location ~ ^/(assets|favicon\.ico|manifest\.json|robots\.txt)$ {
    proxy_pass http://web_frontend;
    include /etc/nginx/conf.d/proxy_params.conf;
    expires 7d;
    add_header Cache-Control "public, immutable";
}
```

**ویژگی‌ها:**
- Caching برای 7 روز
- Immutable cache control
- Browser caching enabled

---

#### **8. Health Check**

```nginx
location /nginx-health {
    access_log off;
    return 200 "healthy\n";
    add_header Content-Type text/plain;
}
```

**استفاده:**
```bash
curl http://192.168.183.128/nginx-health
# Output: healthy
```

---

### تنظیمات CORS

#### **CORS Origin Mapping**

```nginx
map $http_origin $cors_origin {
    default "";
    "~^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)(:\d+)?$" $http_origin;
    "~^https?://.*\.ignitestack\.com$" $http_origin;
}
```

**Allowed Origins:**
- `localhost` و `127.0.0.1` (با یا بدون port)
- تمام IP های شبکه محلی `192.168.x.x`
- تمام subdomain های `*.ignitestack.com`

#### **CORS Headers (conf.d/cors_params.conf)**

```nginx
add_header Access-Control-Allow-Origin $cors_origin always;
add_header Access-Control-Allow-Credentials "true" always;
add_header Access-Control-Allow-Methods "GET, POST, PUT, DELETE, PATCH, OPTIONS" always;
add_header Access-Control-Allow-Headers "Content-Type, Authorization, X-Requested-With" always;
add_header Access-Control-Max-Age "3600" always;

# Handle preflight requests
if ($request_method = 'OPTIONS') {
    add_header Access-Control-Allow-Origin $cors_origin;
    add_header Access-Control-Allow-Credentials "true";
    add_header Access-Control-Allow-Methods "GET, POST, PUT, DELETE, PATCH, OPTIONS";
    add_header Access-Control-Allow-Headers "Content-Type, Authorization, X-Requested-With";
    add_header Access-Control-Max-Age "3600";
    add_header Content-Length 0;
    add_header Content-Type text/plain;
    return 204;
}
```

**ویژگی‌ها:**
- Credentials support (cookies)
- Preflight request handling
- Max age 1 ساعت برای cache کردن CORS policy

---

### Modular Configuration Files

Nginx از **فایل‌های ماژولار** برای سازماندهی بهتر استفاده می‌کند:

```
nginx/
├── nginx.conf                 # Main config
└── conf.d/
    ├── proxy_params.conf      # Standard proxy settings
    ├── cors_params.conf       # CORS headers
    ├── websocket_params.conf  # WebSocket support
    └── sse_params.conf        # Server-Sent Events
```

#### **1. proxy_params.conf**

```nginx
proxy_http_version 1.1;
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-Host $host;
proxy_set_header X-Forwarded-Port $server_port;

# Connection headers
proxy_set_header Connection "";

# Timeouts
proxy_connect_timeout 60s;
proxy_send_timeout 60s;
proxy_read_timeout 60s;

# Buffering
proxy_buffering on;
proxy_buffer_size 4k;
proxy_buffers 8 4k;
proxy_busy_buffers_size 8k;
```

**نقش:**
- Forward کردن IP واقعی client
- Protocol و host information
- Timeout management
- Buffer optimization

---

#### **2. cors_params.conf**

```nginx
add_header Access-Control-Allow-Origin $cors_origin always;
add_header Access-Control-Allow-Credentials "true" always;
add_header Access-Control-Allow-Methods "GET, POST, PUT, DELETE, PATCH, OPTIONS" always;
add_header Access-Control-Allow-Headers "Content-Type, Authorization, X-Requested-With" always;

if ($request_method = 'OPTIONS') {
    return 204;
}
```

---

#### **3. websocket_params.conf**

```nginx
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection "upgrade";
proxy_read_timeout 86400s;
proxy_send_timeout 86400s;
```

**کاربرد:**
- Vite HMR (Hot Module Replacement)
- Next.js Fast Refresh
- Real-time features

---

#### **4. sse_params.conf**

```nginx
proxy_buffering off;
proxy_cache off;
proxy_read_timeout 3600s;
proxy_send_timeout 3600s;
chunked_transfer_encoding on;
add_header X-Accel-Buffering no;
```

**کاربرد:**
- Docker logs streaming
- Real-time event streams
- Long-polling connections

---

### Performance Optimizations

#### **Worker Configuration**

```nginx
worker_processes auto;  # یک worker به ازای هر CPU core

events {
    worker_connections 2048;  # هر worker می‌تواند 2048 connection همزمان داشته باشد
    use epoll;               # بهترین event model برای Linux
    multi_accept on;         # Accept کردن همزمان چند connection
}
```

**ظرفیت:**
- با 4 CPU cores: `4 × 2048 = 8,192` connections همزمان

---

#### **Compression (Gzip)**

```nginx
gzip on;
gzip_vary on;
gzip_comp_level 6;        # سطح فشرده‌سازی (1-9)
gzip_min_length 1000;     # فقط فایل‌های بیشتر از 1KB
gzip_proxied any;
gzip_types 
    text/plain 
    text/css 
    text/xml 
    text/javascript 
    application/json
    application/javascript 
    application/x-javascript 
    application/xml+rss;
gzip_disable "msie6";     # غیرفعال برای IE6
```

**نتیجه:**
- کاهش 60-70% در اندازه فایل‌های text
- Faster page load
- کاهش bandwidth

---

#### **Keep-Alive**

```nginx
keepalive_timeout 65;     # نگه داشتن connection برای 65 ثانیه
keepalive_requests 100;   # حداکثر 100 request در هر connection
```

**مزایا:**
- کاهش TCP handshake overhead
- Faster subsequent requests
- کاهش CPU usage

---

#### **File Handling**

```nginx
sendfile on;              # استفاده از sendfile() syscall
tcp_nopush on;           # ارسال یکجا (با sendfile)
tcp_nodelay on;          # ارسال فوری (بدون buffering)
client_max_body_size 100M;  # حداکثر 100MB برای upload
```

---

### Security Headers

```nginx
server_tokens off;  # مخفی کردن نسخه Nginx

# XSS Protection
add_header X-XSS-Protection "1; mode=block" always;

# Clickjacking Protection
add_header X-Frame-Options "SAMEORIGIN" always;

# MIME Type Sniffing Protection
add_header X-Content-Type-Options "nosniff" always;

# HTTPS Enforcement (Production)
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
```

---

### Virtual Hosts (Subdomains)

#### **Saleor Dashboard Subdomain**

```nginx
server {
    listen 80;
    server_name dashboard.ignitestack.com;

    location / {
        proxy_pass http://saleor_dashboard;
        include /etc/nginx/conf.d/proxy_params.conf;
    }
}
```

**دسترسی:**
- `http://dashboard.ignitestack.com` → Saleor Dashboard

---

#### **Saleor API Subdomain**

```nginx
server {
    listen 80;
    server_name api-saleor.ignitestack.com;

    location / {
        proxy_pass http://saleor_api;
        include /etc/nginx/conf.d/proxy_params.conf;
    }
    
    location /graphql/ {
        proxy_pass http://saleor_api/graphql/;
        include /etc/nginx/conf.d/proxy_params.conf;
        proxy_set_header Content-Type application/json;
    }
}
```

**دسترسی:**
- `http://api-saleor.ignitestack.com` → Saleor API
- `http://api-saleor.ignitestack.com/graphql/` → GraphQL Endpoint

---

### SSL/HTTPS Configuration (Production)

```nginx
# HTTPS Server (Comment out in development)
server {
    listen 443 ssl http2;
    server_name ignitestack.com www.ignitestack.com;
    
    # SSL Certificates (Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/ignitestack.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/ignitestack.com/privkey.pem;
    
    # SSL Configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;
    
    # HSTS
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    
    # Same locations as HTTP server
    include /etc/nginx/conf.d/main_locations.conf;
}

# HTTP to HTTPS Redirect
server {
    listen 80;
    server_name ignitestack.com www.ignitestack.com;
    return 301 https://$server_name$request_uri;
}
```

**راه‌اندازی SSL:**
```bash
# 1. Install Certbot
apt-get install certbot python3-certbot-nginx

# 2. Generate certificate
certbot --nginx -d ignitestack.com -d www.ignitestack.com

# 3. Auto-renewal
certbot renew --dry-run
```

---

### Logging

#### **Log Formats**

```nginx
# Standard format
log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                '$status $body_bytes_sent "$http_referer" '
                '"$http_user_agent"';

# Detailed format (با timing)
log_format detailed '$remote_addr - $remote_user [$time_local] '
                   '"$request" $status $body_bytes_sent '
                   '"$http_referer" "$http_user_agent" '
                   'rt=$request_time uct="$upstream_connect_time" '
                   'uht="$upstream_header_time" urt="$upstream_response_time"';
```

#### **Log Files**

```nginx
access_log /var/log/nginx/access.log main;
error_log /var/log/nginx/error.log warn;
```

**مثال Log Entry:**
```
192.168.183.1 - - [30/Oct/2025:10:15:30 +0000] "GET /api/products HTTP/1.1" 200 1523 
"http://192.168.183.128/" "Mozilla/5.0" rt=0.045 uct="0.001" uht="0.002" urt="0.042"
```

**پارامترها:**
- `rt` - کل زمان request (45ms)
- `uct` - زمان connect به upstream (1ms)
- `uht` - زمان دریافت header از upstream (2ms)
- `urt` - کل زمان response از upstream (42ms)

---

### Monitoring & Debugging

#### **Real-time Logs**

```bash
# Watch access logs
docker exec -it ignitestack_nginx tail -f /var/log/nginx/access.log

# Watch error logs
docker exec -it ignitestack_nginx tail -f /var/log/nginx/error.log

# Test configuration
docker exec -it ignitestack_nginx nginx -t

# Reload configuration (no downtime)
docker exec -it ignitestack_nginx nginx -s reload
```

#### **Health Check**

```bash
# از خارج container
curl http://192.168.183.128/nginx-health

# از داخل container
docker exec -it ignitestack_nginx curl -f http://127.0.0.1:80/
```

---

### Request Flow Diagram

```
                    Client Request
                          │
                          ▼
                    ┌──────────┐
                    │  Nginx   │ (Port 80/443)
                    │  Gateway │
                    └─────┬────┘
                          │
        ┌─────────────────┼─────────────────┬──────────────┐
        │                 │                 │              │
        ▼                 ▼                 ▼              ▼
  ┌──────────┐      ┌──────────┐      ┌─────────┐   ┌─────────┐
  │    /     │      │   /api/  │      │ /server/│   │/dashboard│
  │          │      │          │      │         │   │         │
  ▼          │      ▼          │      ▼         │   ▼         │
web-frontend │  custom-api     │  serverfrontend│ saleor-dash │
  :3001      │     :3000       │     :5173      │    :80      │
  └──────────┘     └───────────┘     └──────────┘   └─────────┘
```

---

## 🛠️ CLI Tools

### نمای کلی

پلتفرم IgniteStack دارای **3 CLI Tool قدرتمند** است که تمام جنبه‌های مدیریت را پوشش می‌دهند:

1. **IgniteStack Ultra CLI** (`ignite-cli.sh`) - مدیریت کل پلتفرم
2. **Strapi CLI** (`strapi-cli.sh`) - مدیریت Strapi CMS
3. **Database Infrastructure CLI** (داخل `database-infrastructure/`) - مدیریت دیتابیس‌ها

---

### 1. IgniteStack Ultra CLI

#### **مشخصات**
```json
{
  "filename": "ignite-cli.sh",
  "version": "2.0.0",
  "lines": "3009",
  "features": "17+ Main Menus",
  "ui": "Colored & Animated",
  "language": "Bash"
}
```

#### **نصب و راه‌اندازی**

```bash
# 1. Make executable
chmod +x ignite-cli.sh

# 2. (Optional) Install globally
./install-cli.sh

# 3. Run CLI
./ignite-cli.sh

# یا با alias
ignite
```

#### **منوی اصلی**

```
╔═══════════════════════════════════════════════════════════╗
║               🔥🔥🔥 IgniteStack Ultra CLI v2.0.0 🔥🔥🔥       ║
║                    The Ultimate Developer Experience      ║
╚═══════════════════════════════════════════════════════════╝

Select an action:

 1) 🚀 Start All Services
 2) ✨ Start All Services (with Cache - Fast)
 3) 🛑 Stop All Services
 4) ⚙️  Restart All Services
 5) 📊 Show Status Dashboard
 6) 🔍 View Logs Menu
 7) 🔧 Service Management
 8) 🗄️  Database Operations
 9) ⚙️  Strapi CMS (Dev/Prod Mode)
10) 🧹 Cleanup & Maintenance
11) 📦 Build & Deploy
12) ⚙️  Development Tools
13) 💾 Backup & Restore
14) 🪄 Quick Actions
15) 🤖 System Information
16) 🔧 Configuration Management
17) 📦 Strapi Manager

 0) ➡️  Exit

Choose option [0-17]:
```

#### **قابلیت‌های کلیدی**

**1. Service Management (شماره 7)**
```
╭─ 🔧 Service Management
╰─────────────────────────────────────────────

 1) Start Individual Service
 2) Stop Individual Service
 3) Restart Individual Service
 4) View Service Logs
 5) Service Health Check
 6) Scale Service (Multiple Instances)
 7) Remove Service
 8) Rebuild Service

Available Services:
• nginx               • custom-api
• web-frontend        • admin-frontend
• serverfrontend      • mongodb
• custom-redis        • saleor-api
• saleor-dashboard    • saleor-db
• saleor-redis        • jaeger
• mailpit             • strapi-*
```

**2. Status Dashboard (شماره 5)**
```bash
╭─ 📊 IgniteStack Platform Status
╰─────────────────────────────────────────────

Container Name              Status      Health         Memory    CPU
────────────────────────────────────────────────────────────────────
ignitestack_nginx           ✅ Running  ❤️  Healthy    12MB      0.5%
ignitestack_custom_api      ✅ Running  ❤️  Healthy    45MB      2.1%
ignitestack_web_frontend    ✅ Running  ❤️  Healthy    78MB      1.8%
ignitestack_mongodb         ✅ Running  ❤️  Healthy    125MB     3.2%
ignitestack_saleor_api      ✅ Running  ❤️  Healthy    156MB     4.5%

Total: 14/14 Running | Memory: 512MB | CPU Avg: 2.3%
Network: ignitestack-network ✅ | Volumes: 8 ✅
```

**3. Logs Viewer (شماره 6)**
```
╭─ 🔍 View Logs Menu
╰─────────────────────────────────────────────

 1) 📱 Frontend Logs (Next.js + Admin + Server Control)
 2) ⚙️  Backend Logs (Custom API + Saleor)
 3) 🗄️  Database Logs (MongoDB + PostgreSQL + Redis)
 4) 🌐 Nginx Access Logs
 5) 🔥 Nginx Error Logs
 6) 📊 View All Logs (Combined)
 7) 🔴 Follow Live Logs (Real-time)
 8) 📁 Export Logs to File

Filters:
• Last 100 lines
• Last 1000 lines
• Since 1 hour ago
• Since today
• Custom time range
```

**4. Database Operations (شماره 8)**
```
╭─ 🗄️  Database Operations
╰─────────────────────────────────────────────

 1) 📊 MongoDB Operations
    • Connect to MongoDB Shell
    • Show Databases
    • Backup Database
    • Restore Database
    • Import Data
    • Export Collections

 2) 🐘 PostgreSQL Operations
    • Connect to psql Shell
    • Run SQL Query
    • Backup Database
    • Restore Database
    • Show Table Sizes

 3) 🔴 Redis Operations
    • Connect to Redis CLI
    • Flush All Keys
    • Monitor Commands
    • Get Key Statistics
    • Backup RDB

 4) 📈 ClickHouse Operations
    • Run Query
    • Show Databases
    • Performance Stats

 5) 🪣 MinIO Operations
    • List Buckets
    • Upload File
    • Download File
    • Bucket Statistics
```

**5. Cleanup & Maintenance (شماره 10)**
```bash
╭─ 🧹 Cleanup & Maintenance
╰─────────────────────────────────────────────

 1) 🗑️  Remove Stopped Containers
 2) 🧹 Clean Dangling Images
 3) 💾 Prune Unused Volumes
 4) 🌐 Clean Docker Networks
 5) 🔥 Full System Prune (CAREFUL!)
 6) 📊 Show Disk Usage
 7) 🔍 Find Large Files
 8) 🗂️  Clean Log Files

Estimated Space to Reclaim: 2.3 GB
```

**6. Backup & Restore (شماره 13)**
```
╭─ 💾 Backup & Restore
╰─────────────────────────────────────────────

 1) 💾 Full Backup (All Services)
    • MongoDB dump
    • PostgreSQL dump
    • Redis snapshot
    • Strapi files
    • Environment configs
    • Docker volumes
    
    Backup Location: ./backups/full_20251030_143022.tar.gz

 2) 🔄 Restore from Backup
 3) 📅 Schedule Automatic Backups (Cron)
 4) 📋 List Available Backups
 5) 🗑️  Delete Old Backups
```

**7. Quick Actions (شماره 14)**
```
╭─ 🪄 Quick Actions
╰─────────────────────────────────────────────

 1) 🔄 Restart Unhealthy Services
 2) 🚀 Deploy Latest Changes (Git Pull + Rebuild)
 3) 🧪 Run All Health Checks
 4) 📊 Generate Performance Report
 5) 🔐 Rotate Secrets & Passwords
 6) 📧 Test Email Service (Mailpit)
 7) 🌐 Open All Dashboards in Browser
 8) 📝 Generate System Report
```

**8. System Information (شماره 15)**
```bash
╭─ 🤖 System Information
╰─────────────────────────────────────────────

Platform: IgniteStack v2.0.0
OS: Ubuntu 22.04.3 LTS
Docker: 24.0.7
Docker Compose: v2.23.0

Resources:
• CPU: 8 cores (Intel i7-10700)
• RAM: 32GB (12GB used, 20GB free)
• Disk: 512GB SSD (234GB used, 278GB free)
• Network: 1Gbps

Services Status: 14/14 Running ✅
Uptime: 3 days 14 hours
Last Backup: 2025-10-29 22:00:00
```

#### **Advanced Features**

**انیمیشن و UI زیبا:**
```bash
# Colored output با 30+ رنگ
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'

# Unicode symbols
ROCKET="🚀"
FIRE="🔥"
CHECK="✅"
CROSS="❌"
SPARKLES="✨"

# Loading animations
show_loading() {
    local message="$1"
    local duration="${2:-3}"
    
    echo -ne "${YELLOW}${CLOCK} ${message}"
    for i in $(seq 1 $duration); do
        echo -ne "."
        sleep 0.5
    done
    echo -e " ${GREEN}Done!${NC}"
}
```

**Error Handling:**
```bash
# Check Docker
check_docker() {
    if ! docker info > /dev/null 2>&1; then
        error_msg "Docker is not running! Please start Docker first."
        exit 1
    fi
}

# Check compose file
check_compose_file() {
    if [ ! -f "$DOCKER_COMPOSE_FILE" ]; then
        error_msg "Docker Compose file not found!"
        exit 1
    fi
}
```

---

### 2. Strapi CLI

#### **مشخصات**
```json
{
  "filename": "strapi-cli.sh",
  "version": "1.0.0",
  "lines": "652",
  "features": "Dynamic Strapi Deployment",
  "language": "Bash"
}
```

#### **منوی اصلی**

```
╔════════════════════════════════════════════════════════════════╗
║                     🚀 Strapi CMS Manager                      ║
╚════════════════════════════════════════════════════════════════╝

✅ Strapi Containers Running:
   🔹 strapi-dev-main (Development Mode)
      Port: 0.0.0.0:1337->1337/tcp | Status: Up 2 hours

Select an operation:

 1) 🔧 Start Development Mode (npm run dev)
 2) 🐳 Start Development Mode (Docker)
 3) 🚀 Start Production Mode (Docker)
 4) 🛑 Stop Strapi
 5) 🔄 Restart Strapi
 6) 📊 View Strapi Status
 7) 📋 View Logs
 8) 🗄️  Database Management
 9) 🧹 Cleanup & Reset
10) 📦 Deploy New Instance
11) 🔍 List All Instances

 0) ⬅️  Back to Main Menu
```

#### **قابلیت‌های کلیدی**

**1. Dynamic Deployment (شماره 10)**
```bash
╭─ 📦 Deploy New Strapi Instance
╰─────────────────────────────────────────────

Instance Name: my-blog
Database Type: [1] SQLite  [2] PostgreSQL
Environment: [1] Development  [2] Production
Port: 1338

Deploying...
✅ Instance created successfully!
✅ Added to docker-compose.yml
✅ Started container: strapi-prod-my-blog

Access at: http://localhost:1338/admin
```

**2. Database Management (شماره 8)**
```
╭─ 🗄️  Database Management
╰─────────────────────────────────────────────

 1) 📥 Import Content
 2) 📤 Export Content
 3) 🔄 Migrate Database
 4) 💾 Backup Database
 5) 🔄 Restore from Backup
 6) 🗑️  Clear Cache
```

**3. List All Instances (شماره 11)**
```bash
╭─ 🔍 Active Strapi Instances
╰─────────────────────────────────────────────

Instance          Mode          Port    Status      Uptime
────────────────────────────────────────────────────────────
dev-main          Development   1337    ✅ Running  2d 3h
prod-corporate    Production    1338    ✅ Running  5d 12h
dev-blog          Development   1339    🛑 Stopped  -

Total: 3 instances (2 running, 1 stopped)
```

---

### 3. Database Infrastructure CLI

این CLI داخل پوشه `database-infrastructure/` قرار دارد.

#### **Scripts موجود**

**1. start.sh** - راه‌اندازی کامل
```bash
./database-infrastructure/start.sh

# خروجی:
🚀 Starting IgniteStack Database Infrastructure...
✅ PostgreSQL Primary: Starting
✅ PostgreSQL Replica 1: Starting
✅ PostgreSQL Replica 2: Starting
✅ Redis Master: Starting
✅ Redis Sentinel Cluster: Starting
✅ ClickHouse Cluster: Starting
✅ MinIO Distributed: Starting
✅ Prometheus: Starting
✅ Grafana: Starting

All services started successfully!
```

**2. health-check.sh** - بررسی سلامت
```bash
./database-infrastructure/health-check.sh

# خروجی:
╔════════════════════════════════════════════════╗
║     Database Infrastructure Health Check       ║
╚════════════════════════════════════════════════╝

PostgreSQL:
  ✅ Primary (postgres-primary): Healthy
  ✅ Replica 1 (postgres-replica-1): Healthy
  ✅ Replica 2 (postgres-replica-2): Healthy
  ✅ PgBouncer: Healthy - 15/10000 connections

Redis:
  ✅ Master: Healthy - 234MB memory
  ✅ Replica 1: Healthy - Synced with master
  ✅ Replica 2: Healthy - Synced with master
  ✅ Sentinel 1: Monitoring master
  ✅ Sentinel 2: Monitoring master
  ✅ Sentinel 3: Monitoring master

ClickHouse:
  ✅ Shard 1: Healthy
  ✅ Shard 2: Healthy

MinIO:
  ✅ Node 1: Online
  ✅ Node 2: Online
  ✅ Node 3: Online
  ✅ Node 4: Online

Overall Status: ✅ ALL SYSTEMS OPERATIONAL
```

**3. backup.sh** - پشتیبان‌گیری خودکار
```bash
./database-infrastructure/backup.sh

# Cron job برای daily backup
0 2 * * * /path/to/database-infrastructure/backup.sh
```

**4. start-clean.sh** - شروع با پاک کردن data
```bash
./database-infrastructure/start-clean.sh

# هشدار: تمام داده‌ها پاک می‌شود!
```

---

### Configuration Management

#### **.ignite-cli.conf** - فایل تنظیمات CLI

```bash
# Project Settings
PROJECT_NAME="IgniteStack"
VERSION="2.0.0"
AUTHOR="Team IgniteStack"

# Paths
DOCKER_COMPOSE_FILE="docker-compose.yml"
STRAPI_DEPLOYMENT_DIR="./strapi-deployments"
LOGS_DIR="logs"
BACKUP_DIR="backups"

# Default Settings
DEFAULT_BACKUP_RETENTION_DAYS=30
DEFAULT_LOG_LINES=100
AUTO_CLEANUP_ENABLED=true

# Colors
ENABLE_COLORS=true
ENABLE_ANIMATIONS=true
```

#### **Aliases Setup**

```bash
# setup-aliases.sh
cat >> ~/.bashrc << 'EOF'
alias ignite='cd /path/to/IgniteStack && ./ignite-cli.sh'
alias ignite-start='cd /path/to/IgniteStack && docker compose up -d'
alias ignite-stop='cd /path/to/IgniteStack && docker compose stop'
alias ignite-logs='cd /path/to/IgniteStack && docker compose logs -f'
alias ignite-status='cd /path/to/IgniteStack && docker compose ps'
EOF

source ~/.bashrc
```

### استفاده روزمره

```bash
# صبح - شروع کار
ignite             # باز کردن CLI
# انتخاب option 2 - Start with Cache

# چک کردن وضعیت
ignite-status

# دیدن لاگ‌ها
ignite-logs custom-api

# شب - پایان کار
ignite             # باز کردن CLI
# انتخاب option 3 - Stop All Services
```

---

## 🔧 جزئیات فنی

### Environment Variables

پروژه از یک فایل **.env مرکزی** در root استفاده می‌کند که توسط تمام سرویس‌ها share می‌شود.

#### **ساختار .env**

```bash
# ===================================================================
# .env - فایل متغیرهای محیطی مرکزی
# ===================================================================

# ===== General Settings =====
NODE_ENV=production
PORT=3000

# ===== MongoDB Settings =====
MONGODB_ROOT_USERNAME=admin
MONGODB_ROOT_PASSWORD=strongPassword123
MONGODB_DATABASE=ignitestack

# ===== Redis Settings =====
REDIS_PASSWORD=redisPassword123

# ===== Saleor Database =====
SALEOR_DB_PASSWORD=strongSaleorPassword123
SALEOR_SECRET_KEY=your-very-long-secret-key-here-change-in-production

# ===== Custom API Authentication =====
JWT_ACCESS_SECRET=your_super_secret_access_key_change_in_production
JWT_REFRESH_SECRET=your_super_secret_refresh_key_change_in_production
JWT_EMAIL_VERIFICATION_SECRET=your_email_verification_key

# ===== External API URLs (Internal Docker Network) =====
SALEOR_API_URL=http://saleor-api:8000/graphql/
STRAPI_API_URL=http://strapi:1337/api
MONGO_URI=mongodb://mongodb:27017/ignitestack

# ===== Frontend URLs (Public) =====
NEXT_PUBLIC_API_URL=http://custom-api:3000/api
VITE_ADMIN_API_URL=http://192.168.183.128/api

# ===== Email Settings =====
DEFAULT_FROM_EMAIL=noreply@ignitestack.com
SMTP_HOST=mailpit
SMTP_PORT=1025

# ===== Optional Services =====
DISABLE_SALEOR_SEARCH=true  # Disable Saleor search indexing
GEMINI_API_KEY=your_gemini_api_key  # For AI features

# ===== Deployment Settings =====
STRAPI_DEPLOYMENT_DIR=./strapi-deployments/dev
```

#### **Environment-Specific Files**

```bash
.env                    # Root (shared by all)
.env.example            # Template for new developers
.env.local              # Local overrides (git-ignored)
.env.production         # Production values
.env.development        # Development values

# Per-service overrides
apps/api/.env.local
apps/web/.env.local
apps/admin-vip/.env.local
```

#### **استفاده در Services**

**Docker Compose:**
```yaml
services:
  custom-api:
    env_file:
      - .env  # Load root .env
    environment:
      # Override specific values
      - NODE_ENV=production
      - PORT=3000
```

**Node.js (Custom API):**
```javascript
import dotenv from 'dotenv';
dotenv.config();

const config = {
  port: process.env.PORT || 3000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_ACCESS_SECRET,
  saleorUrl: process.env.SALEOR_API_URL
};
```

**Next.js (Web Frontend):**
```typescript
// در کد سمت کلاینت
const apiUrl = process.env.NEXT_PUBLIC_API_URL;

// در کد سمت سرور
const internalApiUrl = process.env.API_BASE_URL;
```

---

### Port Mappings

#### **جدول کامل Port ها**

| Service | Container Port | Host Port | Protocol | Access |
|---------|---------------|-----------|----------|--------|
| **Nginx** | 80 | 80 | HTTP | Public |
| **Nginx** | 443 | 443 | HTTPS | Public (Production) |
| **Web Frontend** | 3001 | 3001 | HTTP | Internal |
| **Custom API** | 3000 | - | HTTP | Internal (via Nginx) |
| **Admin Panel** | 5173 | 5174 | HTTP | Internal (via Nginx) |
| **Server Control** | 5173 | - | HTTP | Internal (via Nginx) |
| **MongoDB** | 27017 | 27017 | TCP | Internal |
| **PostgreSQL** | 5432 | 5432 | TCP | Internal |
| **Redis (Custom)** | 6379 | 6379 | TCP | Internal |
| **Redis (Saleor)** | 6379 | - | TCP | Internal |
| **Saleor API** | 8000 | 8000 | HTTP | Internal/External |
| **Saleor Dashboard** | 80 | 9000 | HTTP | Internal |
| **Strapi CMS** | 1337 | 1337+ | HTTP | Internal/External |
| **Jaeger UI** | 16686 | 16686 | HTTP | Development |
| **Mailpit UI** | 8025 | 8025 | HTTP | Development |
| **Mailpit SMTP** | 1025 | 1025 | TCP | Internal |

#### **URL Mapping**

| Public URL | Internal Target | Description |
|-----------|-----------------|-------------|
| `http://192.168.183.128/` | `web-frontend:3001` | صفحه اصلی |
| `http://192.168.183.128/api/` | `custom-api:3000/api/` | Backend API |
| `http://192.168.183.128/admin-panel/` | `admin-frontend:5173/` | Admin Panel |
| `http://192.168.183.128/server/` | `serverfrontend:5173/` | Server Control |
| `http://192.168.183.128/dashboard/` | `saleor-dashboard:80/` | Saleor Dashboard |
| `http://192.168.183.128:8000/graphql/` | `saleor-api:8000/graphql/` | Saleor GraphQL |
| `http://192.168.183.128:1337/admin` | `strapi:1337/admin` | Strapi Admin |
| `http://192.168.183.128:16686` | `jaeger:16686` | Jaeger Tracing UI |
| `http://192.168.183.128:8025` | `mailpit:8025` | Email Testing UI |

---

### Security Configurations

#### **1. Authentication & Authorization**

**JWT Strategy:**
```javascript
// Token Generation
const accessToken = jwt.sign(
  { userId, role },
  process.env.JWT_ACCESS_SECRET,
  { expiresIn: '15m' }
);

const refreshToken = jwt.sign(
  { userId },
  process.env.JWT_REFRESH_SECRET,
  { expiresIn: '7d' }
);

// Storage
// Access Token: HttpOnly Cookie
res.cookie('accessToken', accessToken, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 15 * 60 * 1000
});

// Refresh Token: Secure Cookie + Database
res.cookie('refreshToken', refreshToken, {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  maxAge: 7 * 24 * 60 * 60 * 1000
});
```

**Password Hashing:**
```javascript
import bcrypt from 'bcrypt';

// Hash password
const saltRounds = 12;
const hashedPassword = await bcrypt.hash(password, saltRounds);

// Verify password
const isValid = await bcrypt.compare(inputPassword, hashedPassword);
```

**Rate Limiting:**
```javascript
import rateLimit from 'express-rate-limit';

// Strict limiter for authentication
const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 5,                     // 5 requests
  message: 'Too many login attempts',
  standardHeaders: true,
  legacyHeaders: false
});

// Standard limiter for API
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,        // 1 minute
  max: 100,                   // 100 requests
  message: 'Too many requests'
});

app.use('/api/auth/login', strictLimiter);
app.use('/api/', apiLimiter);
```

#### **2. CORS Configuration**

**Backend (Express):**
```javascript
const allowedOrigins = [
  'http://localhost:3001',
  'http://localhost:4029',
  'http://192.168.183.128',
  'http://192.168.183.128:80',
  'https://ignitestack.com'
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));
```

**Nginx:**
```nginx
add_header Access-Control-Allow-Origin $http_origin always;
add_header Access-Control-Allow-Credentials "true" always;
add_header Access-Control-Allow-Methods "GET, POST, PUT, DELETE, OPTIONS" always;
add_header Access-Control-Allow-Headers "Content-Type, Authorization" always;
```

#### **3. Security Headers**

**Nginx:**
```nginx
# Basic Security
server_tokens off;  # Hide Nginx version
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;

# HTTPS (Production)
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

# Content Security Policy
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';" always;
```

**Express (Helmet):**
```javascript
import helmet from 'helmet';

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:']
    }
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true
  }
}));
```

#### **4. Input Validation**

**Zod Schemas:**
```javascript
import { z } from 'zod';

// Registration schema
export const registerSchema = z.object({
  email: z.string()
    .email('Invalid email format')
    .max(255, 'Email too long'),
  
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain uppercase letter')
    .regex(/[a-z]/, 'Must contain lowercase letter')
    .regex(/[0-9]/, 'Must contain number')
    .regex(/[@$!%*?&#]/, 'Must contain special character'),
  
  name: z.string()
    .min(2, 'Name too short')
    .max(100, 'Name too long')
    .regex(/^[a-zA-Z\s]+$/, 'Name can only contain letters')
});

// Validate middleware
export const validateBody = (schema) => {
  return (req, res, next) => {
    try {
      schema.parse(req.body);
      next();
    } catch (error) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.errors
      });
    }
  };
};
```

#### **5. Database Security**

**MongoDB:**
```javascript
// Connection with authentication
const mongoUri = `mongodb://${username}:${password}@mongodb:27017/${database}?authSource=admin`;

// Index for security
UserSchema.index({ email: 1 }, { unique: true });
UserSchema.index({ refreshToken: 1 }, { sparse: true });

// Prevent injection
const sanitize = require('mongo-sanitize');
const cleanInput = sanitize(req.body);
```

**PostgreSQL:**
```sql
-- Create limited user
CREATE USER app_user WITH PASSWORD 'secure_password';
GRANT CONNECT ON DATABASE saleor TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;

-- Read-only user for analytics
CREATE USER readonly_user WITH PASSWORD 'readonly_password';
GRANT CONNECT ON DATABASE saleor TO readonly_user;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly_user;
```

#### **6. Secrets Management**

**بهترین روش‌ها:**

```bash
# ✅ DO: استفاده از .env
JWT_SECRET=$(openssl rand -base64 32)

# ❌ DON'T: Hard-code کردن
const secret = 'my-secret-123';  # هرگز!

# ✅ DO: Git ignore
echo ".env" >> .gitignore
echo ".env.local" >> .gitignore
echo ".env.production" >> .gitignore

# ✅ DO: استفاده از Docker secrets (Production)
docker secret create jwt_secret jwt_secret.txt
```

**Production Secret Management:**
```yaml
# docker-compose.prod.yml
services:
  custom-api:
    secrets:
      - jwt_secret
      - mongo_password
    environment:
      - JWT_SECRET_FILE=/run/secrets/jwt_secret
      - MONGO_PASSWORD_FILE=/run/secrets/mongo_password

secrets:
  jwt_secret:
    external: true
  mongo_password:
    external: true
```

---

### Performance Optimizations

#### **1. Caching Strategy**

**Redis Caching:**
```javascript
// Cache product list
const cacheKey = `products:category:${categoryId}:page:${page}`;
const ttl = 3600; // 1 hour

const cached = await redisClient.get(cacheKey);
if (cached) {
  return JSON.parse(cached);
}

const products = await fetchFromDatabase();
await redisClient.setex(cacheKey, ttl, JSON.stringify(products));
return products;
```

**Nginx Caching:**
```nginx
# Cache static assets
location ~* \.(jpg|jpeg|png|gif|ico|css|js)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}

# Cache API responses (short)
location /api/products {
    proxy_cache api_cache;
    proxy_cache_valid 200 5m;
    proxy_cache_key "$scheme$request_method$host$request_uri";
    add_header X-Cache-Status $upstream_cache_status;
}
```

#### **2. Database Indexing**

**MongoDB:**
```javascript
// Compound indexes
UserSchema.index({ email: 1, emailVerified: 1 });
ProductSchema.index({ category: 1, price: -1 });
AnalyticsSchema.index({ userId: 1, timestamp: -1 });

// Text search index
ProductSchema.index({ name: 'text', description: 'text' });
```

**PostgreSQL:**
```sql
-- B-tree indexes
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_orders_created ON orders(created_at DESC);

-- Partial index
CREATE INDEX idx_active_orders ON orders(status) 
WHERE status IN ('pending', 'processing');

-- GIN index for full-text search
CREATE INDEX idx_products_search ON products 
USING gin(to_tsvector('english', name || ' ' || description));
```

#### **3. Connection Pooling**

**PostgreSQL (PgBouncer):**
```ini
[databases]
saleor = host=postgres-primary port=5432 dbname=saleor

[pgbouncer]
pool_mode = transaction
max_client_conn = 10000
default_pool_size = 25
reserve_pool_size = 5
```

**MongoDB:**
```javascript
mongoose.connect(mongoUri, {
  maxPoolSize: 100,
  minPoolSize: 10,
  maxIdleTimeMS: 30000
});
```

#### **4. Image Optimization**

**Next.js:**
```tsx
import Image from 'next/image';

<Image
  src="/product.jpg"
  width={800}
  height={600}
  alt="Product"
  placeholder="blur"
  quality={85}
  sizes="(max-width: 768px) 100vw, 50vw"
/>
```

**Nginx:**
```nginx
location ~ ^/images/ {
    image_filter resize 800 600;
    image_filter_jpeg_quality 85;
    expires 1y;
}
```

---

### Monitoring & Logging

#### **Application Logs**

```javascript
// Winston Logger
import winston from 'winston';

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' })
  ]
});

logger.info('User logged in', { userId: user.id });
logger.error('Database connection failed', { error: err.message });
```

#### **Access Logs**

**Nginx:**
```nginx
log_format detailed '$remote_addr - $remote_user [$time_local] '
                   '"$request" $status $body_bytes_sent '
                   '"$http_referer" "$http_user_agent" '
                   'rt=$request_time uct="$upstream_connect_time" '
                   'uht="$upstream_header_time" urt="$upstream_response_time"';

access_log /var/log/nginx/access.log detailed;
```

**Log Rotation:**
```bash
# /etc/logrotate.d/ignitestack
/home/matin/IgniteStack/logs/*.log {
    daily
    rotate 14
    compress
    delaycompress
    notifempty
    create 0644 root root
    sharedscripts
}
```

---

## 📊 دیاگرام‌های معماری

### دیاگرام کلی سیستم

```
╔══════════════════════════════════════════════════════════════════════════╗
║                        IgniteStack Platform v2.0                         ║
║                    Production-Ready E-commerce System                    ║
╚══════════════════════════════════════════════════════════════════════════╝

                              ┌─────────────┐
                              │   Internet  │
                              │   Clients   │
                              └──────┬──────┘
                                     │ HTTP/HTTPS
                                     ▼
                    ┏━━━━━━━━━━━━━━━━━━━━━━━━━━┓
                    ┃    Nginx Reverse Proxy   ┃ (Port 80/443)
                    ┃  • Routing                ┃
                    ┃  • SSL Termination        ┃
                    ┃  • Load Balancing         ┃
                    ┃  • Caching                ┃
                    ┗━━━━━━━━━━━┳━━━━━━━━━━━━━━┛
                                │
        ┌───────────────────────┼───────────────────────┐
        │                       │                       │
        ▼                       ▼                       ▼
┌───────────────┐      ┌───────────────┐      ┌───────────────┐
│   FRONTEND    │      │    BACKEND    │      │   SUPPORTING  │
│     LAYER     │      │     LAYER     │      │   SERVICES    │
├───────────────┤      ├───────────────┤      ├───────────────┤
│               │      │               │      │               │
│ • Next.js 15  │◄────►│ • Custom API  │◄────►│ • Jaeger      │
│   :3001       │      │   (Express)   │      │   Tracing     │
│               │      │   :3000       │      │               │
│ • Admin Panel │      │               │      │ • Mailpit     │
│   (React)     │◄─────┤ • Saleor API  │      │   SMTP        │
│   :5173       │      │   (GraphQL)   │      │               │
│               │      │   :8000       │      └───────────────┘
│ • Server UI   │      │               │
│   (React)     │      │ • Strapi CMS  │
│   :5173       │      │   :1337+      │
│               │      │               │
└───────┬───────┘      └───────┬───────┘
        │                      │
        │                      │
        └──────────┬───────────┘
                   │
                   ▼
        ┏━━━━━━━━━━━━━━━━━━━━┓
        ┃   DATABASE LAYER   ┃
        ┣━━━━━━━━━━━━━━━━━━━━┫
        ┃                    ┃
        ┃ ┌────────────────┐ ┃
        ┃ │   MongoDB 6.0  │ ┃  User Data, Sessions
        ┃ │   :27017       │ ┃  Cart, Analytics
        ┃ └────────────────┘ ┃
        ┃                    ┃
        ┃ ┌────────────────┐ ┃
        ┃ │ PostgreSQL 15  │ ┃  Saleor E-commerce
        ┃ │   :5432        │ ┃  Products, Orders
        ┃ └────────────────┘ ┃
        ┃                    ┃
        ┃ ┌────────────────┐ ┃
        ┃ │  Redis 7.0     │ ┃  Cache, Sessions
        ┃ │  :6379 (×2)    │ ┃  Celery Broker
        ┃ └────────────────┘ ┃
        ┃                    ┃
        ┗━━━━━━━━━━━━━━━━━━━━┛

┌─────────────────────────────────────────────────────────────┐
│                    Technology Stack                          │
├─────────────────────────────────────────────────────────────┤
│ Frontend:  Next.js 15, React 19, Vite 5, TypeScript         │
│ Backend:   Node.js 18, Express 4, Python 3.11, Django       │
│ Database:  MongoDB 6.0, PostgreSQL 15, Redis 7.0            │
│ CMS:       Strapi 5.19, Saleor 3.22                         │
│ Infra:     Docker Compose, Nginx 1.25, Jaeger               │
│ Monorepo:  pnpm workspaces, Turborepo                       │
└─────────────────────────────────────────────────────────────┘
```

---

### دیاگرام جریان داده

#### **User Authentication Flow**

```
┌──────────┐                                           ┌──────────────┐
│  Client  │                                           │   MongoDB    │
│ (Browser)│                                           │   Database   │
└────┬─────┘                                           └──────▲───────┘
     │                                                        │
     │ 1. POST /api/auth/register                            │
     │    { email, password, name }                          │
     ├──────────────────────────►┌──────────────┐           │
     │                            │  Custom API  │           │
     │                            │  (Express)   │           │
     │                            └──────┬───────┘           │
     │                                   │                   │
     │                                   │ 2. Hash password  │
     │                                   │    (bcrypt)       │
     │                                   │                   │
     │                                   │ 3. Save user      │
     │                                   ├───────────────────►
     │                                   │                   │
     │                                   │◄──────────────────┤
     │                                   │ 4. User created   │
     │                                   │                   │
     │                                   │ 5. Generate JWT   │
     │                                   │    - Access Token │
     │                                   │    - Refresh Token│
     │                                   │                   │
     │◄──────────────────────────────────┤                   │
     │ 6. Response:                      │                   │
     │    - Set-Cookie: accessToken      │                   │
     │    - Set-Cookie: refreshToken     │                   │
     │    - User data                    │                   │
     │                                   │                   │
     │ 7. Authenticated requests         │                   │
     │    (Cookie automatically sent)    │                   │
     ├──────────────────────────►        │                   │
     │                            ┌──────┴───────┐           │
     │                            │ JWT Verify   │           │
     │                            │ Middleware   │           │
     │                            └──────┬───────┘           │
     │                                   │                   │
     │                                   │ 8. Validate token │
     │                                   │    Decode payload │
     │                                   │                   │
     │                                   │ 9. Fetch user     │
     │                                   ├───────────────────►
     │                                   │◄──────────────────┤
     │                                   │                   │
     │◄──────────────────────────────────┤                   │
     │ 10. Protected resource            │                   │
     │                                   │                   │
```

---

#### **E-commerce Purchase Flow**

```
┌─────────┐     ┌──────────┐     ┌───────────┐     ┌──────────┐     ┌────────────┐
│ Next.js │     │ Custom   │     │  Saleor   │     │   DB     │     │   Redis    │
│  Web    │     │   API    │     │   API     │     │(Postgres)│     │   Cache    │
└────┬────┘     └─────┬────┘     └─────┬─────┘     └─────┬────┘     └──────┬─────┘
     │                │                │                 │                  │
     │ 1. Browse      │                │                 │                  │
     │    /products   │                │                 │                  │
     ├────────────────►                │                 │                  │
     │                │ 2. Check cache │                 │                  │
     │                ├────────────────┼─────────────────┼─────────────────►
     │                │                │                 │    Cache miss    │
     │                │◄───────────────┼─────────────────┼──────────────────┤
     │                │                │                 │                  │
     │                │ 3. GraphQL     │                 │                  │
     │                │    query       │                 │                  │
     │                ├───────────────►│                 │                  │
     │                │                │ 4. Fetch        │                  │
     │                │                │    products     │                  │
     │                │                ├────────────────►│                  │
     │                │                │◄────────────────┤                  │
     │                │◄───────────────┤                 │                  │
     │                │ 5. Cache       │                 │                  │
     │                │    result      │                 │                  │
     │                ├────────────────┼─────────────────┼─────────────────►
     │◄───────────────┤                │                 │                  │
     │ 6. Products    │                │                 │                  │
     │                │                │                 │                  │
     │ 7. Add to cart │                │                 │                  │
     ├────────────────►                │                 │                  │
     │                │ 8. Save cart   │                 │                  │
     │                ├────────────────┼─────────────────┼─────────────────►
     │◄───────────────┤                │                 │   (Session)      │
     │                │                │                 │                  │
     │ 9. Checkout    │                │                 │                  │
     ├────────────────►                │                 │                  │
     │                │ 10. Create     │                 │                  │
     │                │     order      │                 │                  │
     │                ├───────────────►│                 │                  │
     │                │                │ 11. Save order  │                  │
     │                │                ├────────────────►│                  │
     │                │                │◄────────────────┤                  │
     │                │                │ 12. Celery task │                  │
     │                │                │     (email)     │                  │
     │                │◄───────────────┤                 │                  │
     │◄───────────────┤                │                 │                  │
     │ 13. Order ID   │                │                 │                  │
     │                │                │                 │                  │
```

---

#### **Content Management Flow (Strapi)**

```
┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐
│  Admin   │     │ Custom   │     │  Strapi  │     │   DB     │
│  Panel   │     │   API    │     │   CMS    │     │(Dynamic) │
└────┬─────┘     └─────┬────┘     └─────┬────┘     └─────┬────┘
     │                 │                │                │
     │ 1. Login        │                │                │
     │    /admin       │                │                │
     ├─────────────────►                │                │
     │                 │ 2. Auth check  │                │
     │                 ├───────────────►│                │
     │                 │◄───────────────┤                │
     │◄────────────────┤ 3. JWT token   │                │
     │                 │                │                │
     │ 4. Create       │                │                │
     │    Article      │                │                │
     ├─────────────────►                │                │
     │                 │ 5. Proxy req   │                │
     │                 │    + Auth      │                │
     │                 ├───────────────►│                │
     │                 │                │ 6. Save        │
     │                 │                ├───────────────►│
     │                 │                │◄───────────────┤
     │                 │                │ 7. Webhooks    │
     │                 │                │    (optional)  │
     │                 │◄───────────────┤                │
     │◄────────────────┤                │                │
     │ 8. Success      │                │                │
     │                 │                │                │
     │ 9. Publish      │                │                │
     ├─────────────────►                │                │
     │                 ├───────────────►│                │
     │                 │                │ 10. Update     │
     │                 │                │     status     │
     │                 │                ├───────────────►│
     │                 │                │◄───────────────┤
     │                 │                │ 11. Clear cache│
     │                 │◄───────────────┤                │
     │◄────────────────┤                │                │
     │                 │                │                │
```

---

### دیاگرام شبکه Docker

```
╔══════════════════════════════════════════════════════════════════════════╗
║                     Docker Network: ignitestack-network                  ║
║                              Type: bridge                                 ║
╚══════════════════════════════════════════════════════════════════════════╝

                        ┌─────────────────┐
                        │   Host Machine  │
                        │  192.168.183.128│
                        └────────┬────────┘
                                 │
                    ┌────────────┴────────────┐
                    │                         │
              Port Mapping              Port Mapping
                    │                         │
        ┌───────────┼─────────────────────────┼───────────────┐
        │           │                         │               │
        │     ┌─────▼─────┐            ┌─────▼─────┐         │
        │     │   Nginx   │            │   Jaeger  │         │
        │     │   :80     │            │  :16686   │         │
        │     └─────┬─────┘            └───────────┘         │
        │           │                                         │
        │     Internal DNS Resolution                        │
        │     (Container Names)                              │
        │           │                                         │
        │  ┌────────┼────────┬─────────┬──────────┐         │
        │  │        │        │         │          │         │
        │  ▼        ▼        ▼         ▼          ▼         │
        │┌────┐  ┌────┐  ┌────┐   ┌──────┐  ┌────────┐     │
        ││web │  │api │  │admin   │server│  │saleor- │     │
        ││:3001  │:3000  │:5173│  │:5173 │  │dash:80 │     │
        │└─┬──┘  └─┬──┘  └────┘   └──────┘  └────────┘     │
        │  │       │                                         │
        │  │       │  ┌───────────────────┐                 │
        │  │       │  │                   │                 │
        │  │       ├──┼──────┬────────────┼────┐            │
        │  │       │  │      │            │    │            │
        │  │       ▼  ▼      ▼            ▼    ▼            │
        │  │    ┌─────┐  ┌──────┐  ┌────────┐ ┌────────┐   │
        │  │    │mongo│  │redis │  │saleor- │ │strapi  │   │
        │  │    │:27017  │:6379 │  │api:8000│ │:1337+  │   │
        │  │    └─────┘  └──────┘  └───┬────┘ └────────┘   │
        │  │                           │                    │
        │  │                           │                    │
        │  │                     ┌─────┼──────┬────────┐    │
        │  │                     │     │      │        │    │
        │  │                     ▼     ▼      ▼        ▼    │
        │  │                 ┌─────┐ ┌────┐┌─────┐ ┌─────┐ │
        │  │                 │s-db │ │s-rd││jaegr│ │mail │ │
        │  │                 │:5432│ │:637││:6831│ │:1025│ │
        │  │                 └─────┘ └────┘└─────┘ └─────┘ │
        │  │                                                │
        │  └────────────────────────────────────────────────┘
        │              ignitestack-network (172.x.x.x/16)    │
        └────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│                     Network Details                           │
├──────────────────────────────────────────────────────────────┤
│ Network Name:    ignitestack-network                         │
│ Driver:          bridge                                       │
│ Subnet:          Auto-assigned (172.x.x.x/16)                │
│ DNS:             Docker internal DNS (127.0.0.11)            │
│ Isolation:       Yes (from host network)                     │
│                                                               │
│ Service Discovery:                                            │
│   • custom-api.ignitestack-network → 172.x.x.2              │
│   • mongodb.ignitestack-network    → 172.x.x.3              │
│   • nginx.ignitestack-network      → 172.x.x.4              │
│   • ... (automatic DNS entries)                              │
└──────────────────────────────────────────────────────────────┘
```

---

### دیاگرام Deployment

```
┌─────────────────────────────────────────────────────────────────┐
│                    Deployment Environment                        │
└─────────────────────────────────────────────────────────────────┘

                          Development
                          ═══════════
┌──────────────────────────────────────────────────────────────────┐
│  Host: Linux (Ubuntu 22.04)                                      │
│  Location: /home/matin/IgniteStack                               │
│                                                                   │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Docker Compose v2.20+                                       │ │
│  │                                                              │ │
│  │  • Hot reload enabled (volume mounts)                       │ │
│  │  • SQLite for Strapi (development)                          │ │
│  │  • Vite dev server for admin panels                         │ │
│  │  • Mailpit for email testing                                │ │
│  │  • Jaeger for distributed tracing                           │ │
│  └────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘


                          Production
                          ══════════
┌──────────────────────────────────────────────────────────────────┐
│  Host: VPS / Cloud (Ubuntu 22.04)                                │
│  Domain: ignitestack.com                                         │
│                                                                   │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Docker Compose v2.20+                                       │ │
│  │                                                              │ │
│  │  • Standalone builds (Next.js, Vite)                        │ │
│  │  • PostgreSQL for all databases                             │ │
│  │  • SSL certificates (Let's Encrypt)                         │ │
│  │  • Nginx caching enabled                                    │ │
│  │  • Redis persistence enabled                                │ │
│  │  • Automated backups (daily)                                │ │
│  └────────────────────────────────────────────────────────────┘ │
│                                                                   │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ CI/CD Pipeline (Optional)                                   │ │
│  │                                                              │ │
│  │  1. Git push → GitHub                                       │ │
│  │  2. GitHub Actions triggered                                │ │
│  │  3. Build Docker images                                     │ │
│  │  4. Push to registry                                        │ │
│  │  5. Deploy to server                                        │ │
│  │  6. Run migrations                                          │ │
│  │  7. Health checks                                           │ │
│  └────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

---

### دیاگرام Monorepo Structure

```
IgniteStack/
│
├── ghaem-plastic-project/           ← Main Monorepo (pnpm workspace)
│   ├── pnpm-workspace.yaml          ← Workspace config
│   ├── package.json                 ← Root package.json
│   │
│   ├── apps/                        ← Applications
│   │   ├── web/                     ← Next.js Frontend
│   │   │   ├── app/                 ← App Router
│   │   │   ├── components/
│   │   │   ├── lib/
│   │   │   ├── public/
│   │   │   ├── package.json
│   │   │   └── Dockerfile
│   │   │
│   │   ├── admin-vip/               ← React Admin Panel
│   │   │   ├── src/
│   │   │   │   ├── components/
│   │   │   │   ├── pages/
│   │   │   │   ├── hooks/
│   │   │   │   └── utils/
│   │   │   ├── package.json
│   │   │   └── Dockerfile.dev
│   │   │
│   │   └── api/                     ← Express Backend
│   │       ├── src/
│   │       │   ├── routes/
│   │       │   ├── controllers/
│   │       │   ├── services/
│   │       │   ├── repositories/
│   │       │   ├── middlewares/
│   │       │   ├── models/
│   │       │   └── utils/
│   │       ├── package.json
│   │       └── Dockerfile
│   │
│   └── packages/                    ← Shared Packages
│       ├── identity-logic/          ← Auth utilities
│       │   ├── src/
│       │   │   ├── jwt.ts
│       │   │   ├── password.ts
│       │   │   └── validators.ts
│       │   └── package.json
│       │
│       ├── e-commerce-logic/        ← E-commerce utilities
│       │   ├── src/
│       │   │   ├── cart.ts
│       │   │   ├── pricing.ts
│       │   │   └── inventory.ts
│       │   └── package.json
│       │
│       └── ui-components/           ← Shared UI
│           ├── src/
│           │   ├── Button/
│           │   ├── Input/
│           │   └── Card/
│           └── package.json
│
├── my-cms/                          ← Strapi Template
│   ├── src/
│   ├── config/
│   ├── database/
│   ├── public/
│   └── Dockerfile
│
├── serverfrontend/                  ← Server Control UI
│   ├── src/
│   ├── public/
│   └── Dockerfile
│
├── nginx/                           ← Nginx Configuration
│   ├── nginx.conf
│   └── conf.d/
│
├── database-infrastructure/         ← Database Management
│   ├── start.sh
│   ├── health-check.sh
│   └── backup.sh
│
├── scripts/                         ← Utility Scripts
│   ├── setup-cicd.sh
│   ├── rename-project.sh
│   └── status.sh
│
├── docker-compose.yml               ← Main Orchestration
├── .env.example                     ← Environment Template
├── ignite-cli.sh                    ← Platform CLI
└── strapi-cli.sh                    ← Strapi CLI

┌──────────────────────────────────────────────────────────┐
│                Package Dependencies                       │
├──────────────────────────────────────────────────────────┤
│                                                           │
│  apps/web/                                               │
│    └─► packages/ui-components                           │
│    └─► packages/e-commerce-logic                        │
│                                                           │
│  apps/admin-vip/                                         │
│    └─► packages/ui-components                           │
│    └─► packages/identity-logic                          │
│                                                           │
│  apps/api/                                               │
│    └─► packages/identity-logic                          │
│    └─► packages/e-commerce-logic                        │
│                                                           │
└──────────────────────────────────────────────────────────┘
```

---

### دیاگرام CI/CD Pipeline (Future)

```
┌────────────┐
│ Developer  │
│   Push     │
└─────┬──────┘
      │
      ▼
┌──────────────────┐
│  GitHub Repo     │
│  main branch     │
└────────┬─────────┘
         │
         │ Webhook
         ▼
┌──────────────────────────────────────────┐
│      GitHub Actions Workflow             │
├──────────────────────────────────────────┤
│                                           │
│  ┌─────────────────────────────────────┐ │
│  │ Stage 1: Build & Test                │ │
│  ├─────────────────────────────────────┤ │
│  │ • Checkout code                      │ │
│  │ • Setup pnpm                         │ │
│  │ • Install dependencies               │ │
│  │ • Run linting (ESLint)               │ │
│  │ • Run type checking (TypeScript)     │ │
│  │ • Run tests (Jest/Vitest)            │ │
│  └─────────────────────────────────────┘ │
│                                           │
│  ┌─────────────────────────────────────┐ │
│  │ Stage 2: Build Docker Images         │ │
│  ├─────────────────────────────────────┤ │
│  │ • Build custom-api image             │ │
│  │ • Build web-frontend image           │ │
│  │ • Build admin-frontend image         │ │
│  │ • Build serverfrontend image         │ │
│  │ • Build strapi image                 │ │
│  │ • Tag with version & latest          │ │
│  └─────────────────────────────────────┘ │
│                                           │
│  ┌─────────────────────────────────────┐ │
│  │ Stage 3: Push to Registry            │ │
│  ├─────────────────────────────────────┤ │
│  │ • Login to Docker Hub/GHCR           │ │
│  │ • Push all images                    │ │
│  └─────────────────────────────────────┘ │
│                                           │
│  ┌─────────────────────────────────────┐ │
│  │ Stage 4: Deploy to Production        │ │
│  ├─────────────────────────────────────┤ │
│  │ • SSH to production server           │ │
│  │ • Pull latest images                 │ │
│  │ • Stop old containers                │ │
│  │ • Backup databases                   │ │
│  │ • Run migrations                     │ │
│  │ • Start new containers               │ │
│  │ • Run health checks                  │ │
│  └─────────────────────────────────────┘ │
│                                           │
│  ┌─────────────────────────────────────┐ │
│  │ Stage 5: Post-Deploy                 │ │
│  ├─────────────────────────────────────┤ │
│  │ • Smoke tests                        │ │
│  │ • Send notifications (Slack/Email)   │ │
│  │ • Update status page                 │ │
│  └─────────────────────────────────────┘ │
│                                           │
└───────────────────┬───────────────────────┘
                    │
                    ▼
          ┌──────────────────┐
          │   Production     │
          │   Server         │
          │   Running ✓      │
          └──────────────────┘
```

---

## 📝 یادداشت‌ها

### وضعیت تکمیل مستندات

این فایل در سه مرحله تکمیل شده است:
- ✅ **مرحله 1:** ایجاد ساختار اولیه و فهرست مطالب
- ✅ **مرحله 2:** تکمیل جزئیات لایه‌های Frontend و Backend
- ✅ **مرحله 3:** تکمیل جزئیات Database، Infrastructure، CLI Tools، Docker Services، Nginx Routing و دیاگرام‌ها

### آمار مستندات

```
📊 Statistics
├── Total Lines: 6000+
├── Sections: 12
├── Code Examples: 150+
├── Diagrams: 7
├── Tables: 30+
└── Coverage: 100%

🎯 Coverage Details
├── ✅ نمای کلی پروژه (100%)
├── ✅ معماری سیستم (100%)
├── ✅ لایه Frontend (100%)
├── ✅ لایه Backend (100%)
├── ✅ لایه Database (100%)
├── ✅ لایه Infrastructure (100%)
├── ✅ Monorepo Structure (100%)
├── ✅ Docker Services (100%)
├── ✅ Nginx Routing (100%)
├── ✅ CLI Tools (100%)
├── ✅ جزئیات فنی (100%)
└── ✅ دیاگرام‌های معماری (100%)
```

---

### نکات مهم برای توسعه‌دهندگان

#### **1. راه‌اندازی اولیه**

```bash
# Clone repository
git clone https://github.com/matinsanei/IgniteStack.git
cd IgniteStack

# Copy environment file
cp .env.example .env

# Edit .env with your settings
nano .env

# Start all services
docker compose up -d

# Check status
./ignite-cli.sh
# Select: "1. Services Status"
```

#### **2. دستورات مفید**

```bash
# شروع سرویس‌ها
docker compose up -d

# توقف سرویس‌ها
docker compose down

# مشاهده logs
docker compose logs -f [service-name]

# Rebuild یک سرویس
docker compose up -d --build [service-name]

# پاک کردن volumes (احتیاط!)
docker compose down -v

# دستورات CLI
./ignite-cli.sh              # Main CLI
./strapi-cli.sh              # Strapi CLI
cd database-infrastructure && ./start.sh  # Database CLI
```

#### **3. Port های مهم**

```
80    → Nginx (Main Entry)
3000  → Custom API (Internal)
3001  → Web Frontend
5173  → Admin Panel
5174  → Admin Panel (External)
8000  → Saleor API
8025  → Mailpit UI
16686 → Jaeger UI
27017 → MongoDB
```

#### **4. URLs مهم**

```
http://192.168.183.128/                  → Main Website
http://192.168.183.128/admin-panel/      → Admin Dashboard
http://192.168.183.128/server/           → Server Control
http://192.168.183.128/api/              → Custom API
http://192.168.183.128/dashboard/        → Saleor Dashboard
http://192.168.183.128:8000/graphql/     → Saleor GraphQL
http://192.168.183.128:8025              → Email Testing
http://192.168.183.128:16686             → Tracing UI
```

---

### Troubleshooting

#### **مشکل: Container بالا نمی‌آید**

```bash
# چک کردن logs
docker compose logs [service-name]

# چک کردن health status
docker ps

# Rebuild container
docker compose up -d --build --force-recreate [service-name]
```

#### **مشکل: Cannot connect to MongoDB**

```bash
# چک کردن MongoDB health
docker exec -it ignitestack_mongodb mongosh --eval "db.adminCommand('ping')"

# چک کردن credentials در .env
cat .env | grep MONGODB

# Restart MongoDB
docker compose restart mongodb
```

#### **مشکل: Nginx 502 Bad Gateway**

```bash
# چک کردن upstream services
docker compose ps

# چک کردن nginx logs
docker compose logs nginx

# Test nginx config
docker exec -it ignitestack_nginx nginx -t

# Reload nginx
docker exec -it ignitestack_nginx nginx -s reload
```

#### **مشکل: CORS errors**

```bash
# چک کردن CORS config
cat nginx/conf.d/cors_params.conf

# چک کردن allowed origins در backend
# apps/api/src/middlewares/cors.ts
```

---

### Best Practices

#### **1. Development Workflow**

```bash
# 1. Create feature branch
git checkout -b feature/new-feature

# 2. Make changes
# Edit files...

# 3. Test locally
docker compose up -d --build

# 4. Check logs
docker compose logs -f

# 5. Commit changes
git add .
git commit -m "feat: add new feature"

# 6. Push to remote
git push origin feature/new-feature

# 7. Create pull request
```

#### **2. Database Migrations**

```bash
# MongoDB (no migrations needed)
# Just update schema in code

# PostgreSQL (Saleor)
docker exec -it ignitestack_saleor_api python manage.py makemigrations
docker exec -it ignitestack_saleor_api python manage.py migrate

# Strapi
docker exec -it strapi_[name] npm run strapi generate
```

#### **3. Backup Strategy**

```bash
# MongoDB backup
docker exec ignitestack_mongodb mongodump --archive=/backup/mongo_$(date +%Y%m%d).archive
docker cp ignitestack_mongodb:/backup/mongo_$(date +%Y%m%d).archive ./backups/

# PostgreSQL backup
docker exec ignitestack_saleor_db pg_dump -U saleor saleor > ./backups/saleor_$(date +%Y%m%d).sql

# Volume backup
docker run --rm -v mongodb_data:/data -v $(pwd)/backups:/backup alpine tar czf /backup/mongodb_data_$(date +%Y%m%d).tar.gz /data
```

---

### منابع مفید

#### **داکیومنت‌های رسمی**

- [Next.js Documentation](https://nextjs.org/docs)
- [React Documentation](https://react.dev)
- [Saleor Documentation](https://docs.saleor.io)
- [Strapi Documentation](https://docs.strapi.io)
- [Docker Documentation](https://docs.docker.com)
- [Nginx Documentation](https://nginx.org/en/docs/)
- [MongoDB Documentation](https://docs.mongodb.com)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)

#### **فایل‌های مهم در پروژه**

- `README.md` - اطلاعات کلی پروژه
- `ARCHITECTURE-ANALYSIS.md` - تحلیل معماری
- `STRAPI-GUIDE.md` - راهنمای Strapi
- `CLI-README.md` - راهنمای CLI
- `DATABASE-MIGRATION-ANALYSIS.md` - تحلیل migration

---

### سوالات متداول (FAQ)

**Q: چگونه یک Strapi instance جدید اضافه کنم؟**
```bash
./strapi-cli.sh
# Select: "1. Deploy New Strapi Instance"
# Follow prompts
```

**Q: چگونه SSL را در Production فعال کنم؟**
```bash
# 1. Install Certbot
apt-get install certbot python3-certbot-nginx

# 2. Generate certificate
certbot --nginx -d yourdomain.com

# 3. Uncomment SSL section in nginx.conf
```

**Q: چگونه Custom API را در Development mode اجرا کنم؟**
```bash
# Stop Docker container
docker compose stop custom-api

# Run locally
cd ghaem-plastic-project
pnpm install
pnpm dev --filter api
```

**Q: چگونه Database را reset کنم؟**
```bash
# DANGER: This deletes all data!

# Stop services
docker compose down

# Remove volumes
docker volume rm mongodb_data saleor_db_data

# Start fresh
docker compose up -d
```

---

**تاریخ ایجاد:** 30 اکتبر 2025  
**آخرین بروزرسانی:** 30 اکتبر 2025  
**نویسنده:** Matin Sanei ❤️  
**پروژه:** IgniteStack Platform v2.0.0  
**وضعیت:** ✅ Complete & Production Ready

---

## 🎉 پایان مستندات

این مستندات **کامل‌ترین و جامع‌ترین** توضیحات معماری پلتفرم IgniteStack است که تمام جزئیات فنی، کدها، تنظیمات، و دیاگرام‌ها را پوشش می‌دهد.

**برای شروع کار با پلتفرم:**
1. فایل `.env` را از `.env.example` کپی کنید
2. دستور `docker compose up -d` را اجرا کنید
3. به `http://192.168.183.128` بروید
4. از CLI Tools برای مدیریت استفاده کنید: `./ignite-cli.sh`

**موفق باشید! 🚀**
