export interface ABTestVariant {
  id: string;        // 'A', 'B', یا هر شناسه دلخواه
  name: string;
  percentage: number; // 0-100، جمع درصدها باید 100 باشد
  config?: Record<string, any>; // تنظیمات اختصاصی این variant (مثلاً رنگ دکمه)
}

export interface ABTest {
  id: string;
  projectId: string;
  pluginId: string;
  name: string;
  description?: string;
  status: 'draft' | 'running' | 'paused' | 'completed';
  startDate?: string;
  endDate?: string;
  variants: ABTestVariant[];
  trafficAllocation: number; 
  createdAt: string;
  updatedAt: string;
}

export interface ABTestStats {
  testId: string;
  totalImpressions: number;
  totalConversions: number;
  variantStats: Record<string, {
    impressions: number;
    conversions: number;
    rate: number;
  }>;
  lastUpdated: string;
}