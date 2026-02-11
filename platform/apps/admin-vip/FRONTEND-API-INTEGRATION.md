# Frontend API Integration Guide

این راهنما نحوه اتصال کامپوننت‌های فرانت به Admin Panel APIs را توضیح می‌دهد.

## 📁 ساختار فایل‌های ایجاد شده

```
apps/admin-vip/src/
├── services/
│   └── adminApi.js          # تمام API calls
├── hooks/
│   └── useAdminApi.js       # Custom hooks برای data fetching
├── components/
│   └── LoadingStates.jsx    # Loading & Error components
└── hoc/
    └── withDashboardData.jsx # HOC برای dashboardها
```

## 🚀 نحوه استفاده

### روش 1: استفاده از Custom Hook (پیشنهادی)

```jsx
import { salesApi } from '../../services/adminApi';
import { useDashboard } from '../../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay } from '../../components/LoadingStates';

function SalesAnalytics() {
  const { data, loading, error, refetch } = useDashboard(salesApi.getDashboard);

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorDisplay error={error} onRetry={refetch} />;

  // استفاده از data
  const kpiData = data?.kpis || [];
  const revenueData = data?.revenue || [];

  return (
    <div>
      {/* کامپوننت‌های dashboard */}
    </div>
  );
}
```

### روش 2: استفاده از HOC

```jsx
import { withDashboardData } from '../../hoc/withDashboardData';
import { salesApi } from '../../services/adminApi';

function SalesAnalytics({ dashboardData, refetch }) {
  const kpiData = dashboardData?.kpis || [];
  // ...
}

export default withDashboardData(
  salesApi.getDashboard,
  SalesAnalytics,
  { loadingMessage: 'در حال بارگذاری داشبورد فروش...' }
);
```

### روش 3: استفاده مستقیم از API

```jsx
import { salesApi } from '../../services/adminApi';

async function loadData() {
  try {
    const kpis = await salesApi.getKPIs();
    const revenue = await salesApi.getRevenueData();
    // ...
  } catch (error) {
    console.error('Failed to load data:', error);
  }
}
```

## 📊 API های موجود

### Sales Analytics
```javascript
import { salesApi } from '../../services/adminApi';

// دریافت KPIs
const kpis = await salesApi.getKPIs();

// دریافت نمودار درآمد
const revenue = await salesApi.getRevenueData();

// دریافت قیف فروش
const funnel = await salesApi.getSalesFunnel();

// دریافت محصولات برتر
const products = await salesApi.getTopProducts(10);

// دریافت عملکرد منطقه‌ای
const regional = await salesApi.getRegionalPerformance();

// دریافت کل داشبورد (همه داده‌ها یکجا)
const dashboard = await salesApi.getDashboard();
```

### Executive Overview
```javascript
import { executiveApi } from '../../services/adminApi';

const kpis = await executiveApi.getKPIs();
const comparative = await executiveApi.getComparativeMetrics();
const alerts = await executiveApi.getPerformanceAlerts('critical');
const revenue = await executiveApi.getRevenueBreakdown();
const performers = await executiveApi.getTopPerformers();
const dashboard = await executiveApi.getDashboard();
```

### Operations Center
```javascript
import { operationsApi } from '../../services/adminApi';

const kpis = await operationsApi.getKPIs();
const orders = await operationsApi.getRealtimeOrders('pending');
const inventory = await operationsApi.getInventoryAlerts();
const health = await operationsApi.getSystemHealth();
const performance = await operationsApi.getPerformanceMetrics();
const activity = await operationsApi.getTeamActivity();
const dashboard = await operationsApi.getDashboard();
```

### Customer Intelligence
```javascript
import { customerApi } from '../../services/adminApi';

const segments = await customerApi.getSegments();
const cohort = await customerApi.getCohortAnalysis();
const behavior = await customerApi.getBehaviorPatterns();
const ltv = await customerApi.getLifetimeValue();
const churn = await customerApi.getChurnData();
const engagement = await customerApi.getEngagementMetrics();
const dashboard = await customerApi.getDashboard();
```

### Financial Performance
```javascript
import { financialApi } from '../../services/adminApi';

const kpis = await financialApi.getKPIs();
const profit = await financialApi.getProfitMargin();
const cashFlow = await financialApi.getCashFlow();
const expenses = await financialApi.getExpenseBreakdown();
const streams = await financialApi.getRevenueStreams();
const ratios = await financialApi.getFinancialRatios();
const dashboard = await financialApi.getDashboard();
```

## ⚙️ تنظیمات

در فایل `.env` آدرس API را تنظیم کنید:

```env
VITE_ADMIN_API_URL=http://localhost/api
```

## 🔄 Auto-Refresh

برای به‌روزرسانی خودکار:

```jsx
import { useAdminApiWithRefresh } from '../../hooks/useAdminApi';

// Refresh هر 30 ثانیه
const { data, loading, error } = useAdminApiWithRefresh(
  salesApi.getDashboard,
  30000
);
```

## 📝 نمونه کامل

```jsx
import React from 'react';
import Header from '../../components/ui/Header';
import { salesApi } from '../../services/adminApi';
import { useDashboard } from '../../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay, DashboardSection } from '../../components/LoadingStates';

const SalesAnalyticsDashboard = () => {
  const { data, loading, error, refetch } = useDashboard(salesApi.getDashboard);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="pt-16">
        <div className="max-w-[1600px] mx-auto px-6 py-8">
          <DashboardSection loading={loading} error={error} onRetry={refetch}>
            {/* KPIs */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {data?.kpis?.map((kpi, index) => (
                <KPICard key={index} {...kpi} />
              ))}
            </div>

            {/* Revenue Chart */}
            <RevenueChart data={data?.revenue || []} />

            {/* Sales Funnel */}
            <SalesFunnelChart data={data?.funnel || []} />
          </DashboardSection>
        </div>
      </main>
    </div>
  );
};

export default SalesAnalyticsDashboard;
```

## ✅ وضعیت Implementation

- [x] **Sales Analytics** - کامل شده ✨
- [ ] **Executive Overview** - در انتظار
- [ ] **Operations Center** - در انتظار
- [ ] **Customer Intelligence** - در انتظار
- [ ] **Financial Performance** - در انتظار

## 🐛 Debugging

برای دیدن لاگ‌های API:

```javascript
// در adminApi.js خط 20-22
console.log('API Response:', data);
```

## 📞 پشتیبانی

در صورت مشکل با API:
1. چک کنید nginx در حال اجرا باشد
2. چک کنید custom-api container سالم باشد: `docker ps | grep custom-api`
3. تست endpoint: `curl http://localhost/api/admin/sales/kpis`
