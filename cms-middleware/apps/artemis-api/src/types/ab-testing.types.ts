export interface ABTestVariant {
  id: string;
  name: string;
  percentage: number;
  config?: Record<string, any>;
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