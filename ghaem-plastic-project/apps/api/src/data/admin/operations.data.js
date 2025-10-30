/**
 * Mock Data for Operations Command Center
 */

export const operationsKPIData = [
  {
    title: 'سفارشات فعال',
    value: 1247,
    change: 8.3,
    changeType: 'positive',
    icon: 'Package',
    priority: 'high'
  },
  {
    title: 'میانگین زمان پردازش',
    value: '2.3 ساعت',
    change: -12.5,
    changeType: 'positive',
    icon: 'Clock',
    priority: 'medium'
  },
  {
    title: 'نرخ تکمیل به موقع',
    value: 94.2,
    change: 3.1,
    changeType: 'positive',
    icon: 'CheckCircle',
    priority: 'high',
    unit: 'percentage'
  },
  {
    title: 'مشکلات فعال',
    value: 23,
    change: 15.0,
    changeType: 'negative',
    icon: 'AlertTriangle',
    priority: 'critical'
  }
];

export const realtimeOrdersData = [
  {
    id: 'ORD-2025-10847',
    customer: 'علی احمدی',
    products: 3,
    total: 2850000,
    status: 'processing',
    priority: 'high',
    timestamp: new Date(Date.now() - 300000).toISOString(),
    location: 'تهران'
  },
  {
    id: 'ORD-2025-10846',
    customer: 'فاطمه رضایی',
    products: 1,
    total: 1250000,
    status: 'pending',
    priority: 'medium',
    timestamp: new Date(Date.now() - 600000).toISOString(),
    location: 'اصفهان'
  },
  {
    id: 'ORD-2025-10845',
    customer: 'محمد کریمی',
    products: 5,
    total: 4500000,
    status: 'shipped',
    priority: 'high',
    timestamp: new Date(Date.now() - 900000).toISOString(),
    location: 'مشهد'
  },
  {
    id: 'ORD-2025-10844',
    customer: 'زهرا محمدی',
    products: 2,
    total: 1800000,
    status: 'delivered',
    priority: 'low',
    timestamp: new Date(Date.now() - 1200000).toISOString(),
    location: 'شیراز'
  }
];

export const inventoryAlertsData = [
  {
    id: 1,
    product: 'گوشی سامسونگ S24',
    sku: 'SAM-S24-BLK',
    currentStock: 5,
    minStock: 20,
    status: 'critical',
    warehouse: 'انبار مرکزی تهران'
  },
  {
    id: 2,
    product: 'لپ‌تاپ ایسوس ROG',
    sku: 'ASUS-ROG-15',
    currentStock: 12,
    minStock: 15,
    status: 'warning',
    warehouse: 'انبار اصفهان'
  },
  {
    id: 3,
    product: 'هدفون سونی WH-1000',
    sku: 'SONY-WH1000',
    currentStock: 8,
    minStock: 10,
    status: 'warning',
    warehouse: 'انبار مشهد'
  }
];

export const systemHealthData = [
  {
    service: 'API Gateway',
    status: 'healthy',
    uptime: 99.9,
    responseTime: 45,
    requests: 125430
  },
  {
    service: 'Database',
    status: 'healthy',
    uptime: 100,
    responseTime: 12,
    requests: 89520
  },
  {
    service: 'Cache Server',
    status: 'healthy',
    uptime: 99.8,
    responseTime: 3,
    requests: 456780
  },
  {
    service: 'Payment Gateway',
    status: 'degraded',
    uptime: 98.5,
    responseTime: 850,
    requests: 12450
  },
  {
    service: 'Email Service',
    status: 'healthy',
    uptime: 99.7,
    responseTime: 120,
    requests: 34560
  }
];

export const performanceMetricsData = [
  { timestamp: '09:00', cpu: 45, memory: 62, requests: 850 },
  { timestamp: '10:00', cpu: 52, memory: 65, requests: 1200 },
  { timestamp: '11:00', cpu: 68, memory: 71, requests: 1850 },
  { timestamp: '12:00', cpu: 75, memory: 78, requests: 2100 },
  { timestamp: '13:00', cpu: 82, memory: 85, requests: 2450 },
  { timestamp: '14:00', cpu: 71, memory: 80, requests: 1950 },
  { timestamp: '15:00', cpu: 65, memory: 75, requests: 1650 },
  { timestamp: '16:00', cpu: 58, memory: 70, requests: 1400 }
];

export const teamActivityData = [
  {
    id: 1,
    user: 'محمد رضایی',
    action: 'پردازش سفارش #10847',
    timestamp: new Date(Date.now() - 120000).toISOString(),
    status: 'success'
  },
  {
    id: 2,
    user: 'فاطمه احمدی',
    action: 'تایید موجودی انبار',
    timestamp: new Date(Date.now() - 240000).toISOString(),
    status: 'success'
  },
  {
    id: 3,
    user: 'علی کریمی',
    action: 'رفع مشکل پرداخت',
    timestamp: new Date(Date.now() - 360000).toISOString(),
    status: 'warning'
  }
];
