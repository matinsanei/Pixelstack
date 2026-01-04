/**
 * Mock Data for Operations Command Center
 */

export const operationsKPIData = [
  {
    title: 'Active Orders',
    value: 1247,
    change: 8.3,
    changeType: 'positive',
    icon: 'Package',
    priority: 'high'
  },
  {
    title: 'Average Processing Time',
    value: '2.3 hours',
    change: -12.5,
    changeType: 'positive',
    icon: 'Clock',
    priority: 'medium'
  },
  {
    title: 'On-Time Completion Rate',
    value: 94.2,
    change: 3.1,
    changeType: 'positive',
    icon: 'CheckCircle',
    priority: 'high',
    unit: 'percentage'
  },
  {
    title: 'Active Issues',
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
    customer: 'Ali Ahmadi',
    products: 3,
    total: 2850000,
    status: 'processing',
    priority: 'high',
    timestamp: new Date(Date.now() - 300000).toISOString(),
    location: 'Tehran'
  },
  {
    id: 'ORD-2025-10846',
    customer: 'Fatima Rezaei',
    products: 1,
    total: 1250000,
    status: 'pending',
    priority: 'medium',
    timestamp: new Date(Date.now() - 600000).toISOString(),
    location: 'Isfahan'
  },
  {
    id: 'ORD-2025-10845',
    customer: 'Mohammad Karimi',
    products: 5,
    total: 4500000,
    status: 'shipped',
    priority: 'high',
    timestamp: new Date(Date.now() - 900000).toISOString(),
    location: 'Mashhad'
  },
  {
    id: 'ORD-2025-10844',
    customer: 'Zahra Mohammadi',
    products: 2,
    total: 1800000,
    status: 'delivered',
    priority: 'low',
    timestamp: new Date(Date.now() - 1200000).toISOString(),
    location: 'Shiraz'
  }
];

export const inventoryAlertsData = [
  {
    name: 'Electronics',
    stockLevel: 15, // percentage
    totalProducts: 245,
    lowStockItems: 12,
    outOfStockItems: 3,
    needsReorder: true,
    reorderUrgency: 'high',
    lastUpdated: new Date(Date.now() - 1800000).toISOString()
  },
  {
    name: 'Clothing',
    stockLevel: 78,
    totalProducts: 189,
    lowStockItems: 5,
    outOfStockItems: 0,
    needsReorder: false,
    reorderUrgency: 'low',
    lastUpdated: new Date(Date.now() - 900000).toISOString()
  },
  {
    name: 'Home & Garden',
    stockLevel: 45,
    totalProducts: 156,
    lowStockItems: 18,
    outOfStockItems: 2,
    needsReorder: true,
    reorderUrgency: 'medium',
    lastUpdated: new Date(Date.now() - 3600000).toISOString()
  },
  {
    name: 'Sports',
    stockLevel: 92,
    totalProducts: 98,
    lowStockItems: 2,
    outOfStockItems: 0,
    needsReorder: false,
    reorderUrgency: 'low',
    lastUpdated: new Date(Date.now() - 7200000).toISOString()
  },
  {
    name: 'Books',
    stockLevel: 23,
    totalProducts: 312,
    lowStockItems: 45,
    outOfStockItems: 8,
    needsReorder: true,
    reorderUrgency: 'critical',
    lastUpdated: new Date(Date.now() - 5400000).toISOString()
  },
  {
    name: 'Beauty',
    stockLevel: 67,
    totalProducts: 134,
    lowStockItems: 12,
    outOfStockItems: 1,
    needsReorder: true,
    reorderUrgency: 'medium',
    lastUpdated: new Date(Date.now() - 2700000).toISOString()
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
    user: 'Mohammad Rezaei',
    action: 'Processing order #10847',
    timestamp: new Date(Date.now() - 120000).toISOString(),
    status: 'success'
  },
  {
    id: 2,
    user: 'Fatima Ahmadi',
    action: 'Confirming warehouse stock',
    timestamp: new Date(Date.now() - 240000).toISOString(),
    status: 'success'
  },
  {
    id: 3,
    user: 'Ali Karimi',
    action: 'Resolving payment issue',
    timestamp: new Date(Date.now() - 360000).toISOString(),
    status: 'warning'
  }
];

export const pipelineData = [
  {
    id: 'placed',
    name: 'Placed',
    count: 247,
    avgTime: 5, // minutes
    issues: 3,
    isBottleneck: false
  },
  {
    id: 'confirmed',
    name: 'Confirmed',
    count: 189,
    avgTime: 12, // minutes
    issues: 1,
    isBottleneck: false
  },
  {
    id: 'processing',
    name: 'Processing',
    count: 156,
    avgTime: 45, // minutes
    issues: 8,
    isBottleneck: true
  },
  {
    id: 'shipped',
    name: 'Shipped',
    count: 134,
    avgTime: 180, // minutes (3 hours)
    issues: 2,
    isBottleneck: false
  },
  {
    id: 'delivered',
    name: 'Delivered',
    count: 521,
    avgTime: 1440, // minutes (24 hours)
    issues: 0,
    isBottleneck: false
  }
];
