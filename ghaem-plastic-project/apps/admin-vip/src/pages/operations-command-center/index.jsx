import React, { useState, useEffect } from 'react';
import Header from '../../components/ui/Header';
import GlobalControlBar from './components/GlobalControlBar';
import MetricsStrip from './components/MetricsStrip';
import OrderPipelineVisualization from './components/OrderPipelineVisualization';
import AlertFeed from './components/AlertFeed';
import InventoryHeatmap from './components/InventoryHeatmap';
import { operationsApi } from '../../services/adminApi';
import { useDashboard } from '../../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay } from '../../components/LoadingStates';

const OperationsCommandCenter = () => {
  // 🔌 اتصال به API
  const { data: dashboardData, loading, error, refetch } = useDashboard(operationsApi.getDashboard);
  
  const [refreshInterval, setRefreshInterval] = useState(30);
  const [alertFilter, setAlertFilter] = useState('all');
  const [currentShift, setCurrentShift] = useState('morning');
  const [connectionStatus, setConnectionStatus] = useState('connected');
  const [selectedMetric, setSelectedMetric] = useState(null);

  // 📊 استخراج data از API یا استفاده از mock برای fallback
  const [metrics] = useState(dashboardData?.kpis ? {
    orderProcessingRate: dashboardData.kpis[0]?.value || 247,
    orderGrowth: dashboardData.kpis[0]?.change || 12.5,
    peakOrderRate: dashboardData.kpis[0]?.benchmark || 312,
    fulfillmentEfficiency: dashboardData.kpis[1]?.value || 94.2,
    fulfillmentImprovement: dashboardData.kpis[1]?.change || 3.1,
    inventoryAlerts: dashboardData.kpis[2]?.value || 23,
    newAlerts: 5,
    criticalAlerts: 3,
    lowStockAlerts: 20,
    averageResponseTime: dashboardData.kpis[3]?.value || 95,
    responseImprovement: dashboardData.kpis[3]?.change || 8.3,
    bestResponseTime: 45
  } : {
    orderProcessingRate: 247,
    orderGrowth: 12.5,
    peakOrderRate: 312,
    fulfillmentEfficiency: 94.2,
    fulfillmentImprovement: 3.1,
    inventoryAlerts: 23,
    newAlerts: 5,
    criticalAlerts: 3,
    lowStockAlerts: 20,
    averageResponseTime: 95,
    responseImprovement: 8.3,
    bestResponseTime: 45
  });

  // Mock data for order pipeline
  const [pipelineData] = useState([
    {
      id: 'placed',
      count: 156,
      avgTime: 15,
      issues: 2,
      isBottleneck: false
    },
    {
      id: 'confirmed',
      count: 142,
      avgTime: 45,
      issues: 1,
      isBottleneck: false
    },
    {
      id: 'processing',
      count: 89,
      avgTime: 180,
      issues: 8,
      isBottleneck: true
    },
    {
      id: 'shipped',
      count: 67,
      avgTime: 120,
      issues: 3,
      isBottleneck: false
    },
    {
      id: 'delivered',
      count: 234,
      avgTime: 60,
      issues: 0,
      isBottleneck: false
    }
  ]);

  // استخراج alerts از API یا mock  
  const alerts = dashboardData?.teamActivity || [
    {
      id: 1,
      severity: 'critical',
      title: 'Inventory Critical Low',
      message: 'Electronics category has reached critical stock levels',
      timestamp: new Date(Date.now() - 300000),
      category: 'Inventory',
      source: 'Warehouse System',
      details: {
        affectedItems: '15 products in Electronics category',
        recommendedAction: 'Initiate emergency reorder for top-selling items',
        impact: 'Potential stockout within 2-3 hours at current sales rate'
      }
    },
    {
      id: 2,
      severity: 'warning',
      title: 'Processing Bottleneck Detected',
      message: 'Order processing stage showing delays above normal threshold',
      timestamp: new Date(Date.now() - 600000),
      category: 'Operations',
      source: 'Pipeline Monitor',
      details: {
        affectedItems: '89 orders currently in processing queue',
        recommendedAction: 'Allocate additional processing resources',
        impact: 'Average processing time increased by 25%'
      }
    },
    {
      id: 3,
      severity: 'info',
      title: 'Peak Hour Approaching',
      message: 'Historical data indicates peak order volume expected in 30 minutes',
      timestamp: new Date(Date.now() - 900000),
      category: 'Forecast',
      source: 'Analytics Engine',
      details: {
        affectedItems: 'All operational departments',
        recommendedAction: 'Prepare additional staff and resources',
        impact: 'Expected 40% increase in order volume'
      }
    },
    {
      id: 4,
      severity: 'warning',
      title: 'Shipping Delay Alert',
      message: 'Carrier XYZ reporting delays in Zone 3 deliveries',
      timestamp: new Date(Date.now() - 1200000),
      category: 'Logistics',
      source: 'Shipping API',
      details: {
        affectedItems: '23 shipments to Zone 3',
        recommendedAction: 'Switch to alternative carrier for new shipments',
        impact: 'Delivery delays of 1-2 business days expected'
      }
    },
    {
      id: 5,
      severity: 'critical',
      title: 'Payment Gateway Error',
      message: 'Primary payment processor experiencing intermittent failures',
      timestamp: new Date(Date.now() - 1800000),
      category: 'Payment',
      source: 'Payment System',
      details: {
        affectedItems: 'All online transactions',
        recommendedAction: 'Activate backup payment processor',
        impact: 'Potential revenue loss and customer frustration'
      }
    }
  ];

  // استخراج inventory data از API یا استفاده از mock
  const inventoryData = dashboardData?.inventoryAlerts ? 
    // TODO: تبدیل فرمت inventoryAlerts به فرمت مورد نیاز component
    [] : 
    [
    {
      name: 'Electronics',
      stockLevel: 15,
      totalItems: 1250,
      inStock: 187,
      reserved: 45,
      lowStockItems: 23,
      needsReorder: true,
      suggestedReorderQty: 500
    },
    {
      name: 'Clothing',
      stockLevel: 67,
      totalItems: 2100,
      inStock: 1407,
      reserved: 156,
      lowStockItems: 8,
      needsReorder: false,
      suggestedReorderQty: 0
    },
    {
      name: 'Home & Garden',
      stockLevel: 43,
      totalItems: 890,
      inStock: 383,
      reserved: 67,
      lowStockItems: 12,
      needsReorder: true,
      suggestedReorderQty: 300
    },
    {
      name: 'Sports',
      stockLevel: 82,
      totalItems: 650,
      inStock: 533,
      reserved: 89,
      lowStockItems: 2,
      needsReorder: false,
      suggestedReorderQty: 0
    },
    {
      name: 'Books',
      stockLevel: 91,
      totalItems: 1800,
      inStock: 1638,
      reserved: 234,
      lowStockItems: 1,
      needsReorder: false,
      suggestedReorderQty: 0
    },
    {
      name: 'Toys',
      stockLevel: 28,
      totalItems: 450,
      inStock: 126,
      reserved: 34,
      lowStockItems: 18,
      needsReorder: true,
      suggestedReorderQty: 200
    },
    {
      name: 'Beauty',
      stockLevel: 55,
      totalItems: 780,
      inStock: 429,
      reserved: 78,
      lowStockItems: 6,
      needsReorder: false,
      suggestedReorderQty: 0
    },
    {
      name: 'Automotive',
      stockLevel: 73,
      totalItems: 320,
      inStock: 234,
      reserved: 23,
      lowStockItems: 3,
      needsReorder: false,
      suggestedReorderQty: 0
    }
  ];

  // Auto-refresh simulation
  useEffect(() => {
    const interval = setInterval(() => {
      // Simulate real-time updates
      setConnectionStatus(prev => prev === 'connected' ? 'connected' : 'connected');
    }, refreshInterval * 1000);

    return () => clearInterval(interval);
  }, [refreshInterval]);

  const handleRefreshIntervalChange = (interval) => {
    setRefreshInterval(interval);
  };

  const handleAlertFilterChange = (filter) => {
    setAlertFilter(filter);
  };

  const handleShiftChange = (shift) => {
    setCurrentShift(shift);
  };

  const handleMetricClick = (metricType) => {
    setSelectedMetric(metricType);
    // In a real app, this would open a detailed view or modal
    console.log(`Clicked metric: ${metricType}`);
  };

  const handleStageClick = (stageId) => {
    // In a real app, this would show detailed stage information
    console.log(`Clicked stage: ${stageId}`);
  };

  const handleAlertClick = (alert) => {
    // In a real app, this would show detailed alert information
    console.log(`Clicked alert:`, alert);
  };

  const handleAlertDismiss = (alertId) => {
    // In a real app, this would dismiss the alert
    console.log(`Dismissed alert: ${alertId}`);
  };

  const handleCategoryClick = (category) => {
    // In a real app, this would show detailed category information
    console.log(`Clicked category:`, category);
  };

  const handleReorderClick = (categories) => {
    // In a real app, this would initiate reorder process
    console.log(`Reorder requested for:`, categories);
  };

  // ⏳ Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-16">
          <div className="max-w-[1600px] mx-auto px-6 py-8">
            <LoadingSpinner message="در حال بارگذاری مرکز عملیات..." size="lg" />
          </div>
        </main>
      </div>
    );
  }

  // ❌ Error State  
  if (error) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-16">
          <div className="max-w-[1600px] mx-auto px-6 py-8">
            <ErrorDisplay error={error} onRetry={refetch} />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="pt-16">
        {/* Global Control Bar */}
        <GlobalControlBar
          onRefreshIntervalChange={handleRefreshIntervalChange}
          onAlertFilterChange={handleAlertFilterChange}
          onShiftChange={handleShiftChange}
          refreshInterval={refreshInterval}
          alertFilter={alertFilter}
          currentShift={currentShift}
          connectionStatus={connectionStatus}
        />

        {/* Primary Metrics Strip */}
        <MetricsStrip
          metrics={metrics}
          onMetricClick={handleMetricClick}
        />

        {/* Main Dashboard Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 p-6">
          {/* Main Dashboard Area (12 cols equivalent) */}
          <div className="xl:col-span-3 space-y-6">
            {/* Order Pipeline Visualization */}
            <OrderPipelineVisualization
              pipelineData={pipelineData}
              onStageClick={handleStageClick}
            />

            {/* Inventory Heatmap */}
            <InventoryHeatmap
              inventoryData={inventoryData}
              onCategoryClick={handleCategoryClick}
              onReorderClick={handleReorderClick}
            />
          </div>

          {/* Right Panel (4 cols equivalent) */}
          <div className="xl:col-span-1">
            <div className="sticky top-24">
              <AlertFeed
                alerts={alerts}
                filter={alertFilter}
                onAlertClick={handleAlertClick}
                onAlertDismiss={handleAlertDismiss}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default OperationsCommandCenter;