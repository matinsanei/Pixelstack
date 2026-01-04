import React, { useState, useEffect, useCallback } from 'react';
import Header from '../../components/ui/Header';
import GlobalControlBar from './components/GlobalControlBar';
import MetricsStrip from './components/MetricsStrip';
import OrderPipelineVisualization from './components/OrderPipelineVisualization';
import AlertFeed from './components/AlertFeed';
import InventoryHeatmap from './components/InventoryHeatmap';
import { useDashboard } from '../../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay } from '../../components/LoadingStates';

const OperationsCommandCenter = () => {
  const WORPEN_API_URL = 'http://192.168.183.128:16326';

  const getOperationsDashboardFromWorpen = useCallback(async () => {
    const endpoint = '/admin/operations/dashboard';
    const response = await fetch(`${WORPEN_API_URL}${endpoint}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorMsg = `Worpen API Error: ${response.status} ${response.statusText}`;
      console.error('❌ API Response Error:', errorMsg);
      throw new Error(errorMsg);
    }

    const data = await response.json();
    
    if (!data.success) {
      const errorMsg = data.message || 'Worpen API call failed';
      console.error('❌ API Success Flag False:', errorMsg);
      throw new Error(errorMsg);
    }

    // Validate required data
    const requiredFields = {
      'kpis': Array.isArray(data.data?.kpis) && data.data.kpis.length >= 4,
      'pipelineData': Array.isArray(data.data?.pipelineData) && data.data.pipelineData.length > 0,
      'teamActivity': Array.isArray(data.data?.teamActivity) && data.data.teamActivity.length > 0,
      'inventoryAlerts': Array.isArray(data.data?.inventoryAlerts) && data.data.inventoryAlerts.length > 0
    };

    const missingFields = Object.entries(requiredFields)
      .filter(([_, isValid]) => !isValid)
      .map(([field]) => field);

    if (missingFields.length > 0) {
      console.error('❌ CRITICAL DATA VALIDATION ERROR - Missing or invalid fields:', missingFields);
      console.error('📋 Received data structure:', JSON.stringify(data.data, null, 2));
      throw new Error(`Required data missing or invalid: ${missingFields.join(', ')}`);
    }

    console.log('✅ All operations data validated successfully');
    return data.data;
  }, []);

  // 🔌 Connect to API
  const { data: dashboardData, loading, error, refetch } = useDashboard(getOperationsDashboardFromWorpen);
  
  const [refreshInterval, setRefreshInterval] = useState(30);
  const [alertFilter, setAlertFilter] = useState('all');
  const [currentShift, setCurrentShift] = useState('morning');
  const [connectionStatus, setConnectionStatus] = useState('connected');
  const [selectedMetric, setSelectedMetric] = useState(null);

  // 📊 Extract data from API
  const metrics = {
    orderProcessingRate: dashboardData?.kpis?.[0]?.value || 0,
    orderGrowth: dashboardData?.kpis?.[0]?.change || 0,
    peakOrderRate: dashboardData?.kpis?.[0]?.benchmark || 0,
    fulfillmentEfficiency: dashboardData?.kpis?.[1]?.value || 0,
    fulfillmentImprovement: dashboardData?.kpis?.[1]?.change || 0,
    inventoryAlerts: dashboardData?.kpis?.[2]?.value || 0,
    newAlerts: dashboardData?.kpis?.[2]?.additionalData?.new || 0,
    criticalAlerts: dashboardData?.kpis?.[2]?.additionalData?.critical || 0,
    lowStockAlerts: dashboardData?.kpis?.[2]?.additionalData?.lowStock || 0,
    averageResponseTime: dashboardData?.kpis?.[3]?.value || 0,
    responseImprovement: dashboardData?.kpis?.[3]?.change || 0,
    bestResponseTime: dashboardData?.kpis?.[3]?.additionalData?.best || 0
  };

  // Extract pipeline data from API
  const pipelineData = dashboardData?.pipelineData || [];

  // Extract alerts from API
  const alerts = dashboardData?.teamActivity || [];

  // Extract inventory data from API
  const inventoryData = dashboardData?.inventoryAlerts || [];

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
            <LoadingSpinner message="Loading Operations Center..." size="lg" />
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