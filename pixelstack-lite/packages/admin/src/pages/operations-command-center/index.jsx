import React, { useState, useEffect, useCallback } from 'react';
import Header from '../../components/ui/Header';
import Footer from '../../components/ui/Footer';
import MetricsStrip from './components/MetricsStrip';
import OrderPipelineVisualization from './components/OrderPipelineVisualization';
import AlertFeed from './components/AlertFeed';
import InventoryHeatmap from './components/InventoryHeatmap';
import { operationsApi } from '../../services/adminApi';
import { useDashboard } from '../../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay } from '../../components/LoadingStates';

const OperationsCommandCenter = () => {
  // 🔌 Connect to API
  const { data: dashboardData, loading, error, refetch } = useDashboard(operationsApi.getDashboard);

  const [selectedMetric, setSelectedMetric] = useState(null);

  // 📊 Extract data from API without fallbacks
  const metrics = dashboardData?.kpis ? {
    orderProcessingRate: dashboardData.kpis[0]?.value,
    orderGrowth: dashboardData.kpis[0]?.change,
    peakOrderRate: dashboardData.kpis[0]?.benchmark,
    fulfillmentEfficiency: dashboardData.kpis[1]?.value,
    fulfillmentImprovement: dashboardData.kpis[1]?.change,
    inventoryAlerts: dashboardData.kpis[2]?.value,
    newAlerts: dashboardData.kpis[2]?.additionalData?.new,
    criticalAlerts: dashboardData.kpis[2]?.additionalData?.critical,
    lowStockAlerts: dashboardData.kpis[2]?.additionalData?.lowStock,
    averageResponseTime: dashboardData.kpis[3]?.value,
    responseImprovement: dashboardData.kpis[3]?.change,
    bestResponseTime: dashboardData.kpis[3]?.additionalData?.best
  } : null;

  // Extract pipeline data from API
  const pipelineData = dashboardData?.pipelineData || [];

  // Extract alerts from API
  const alerts = dashboardData?.teamActivity || [];

  // Extract inventory data from API
  const inventoryData = dashboardData?.inventoryAlerts || [];

  // Debug logging
  useEffect(() => {
    if (dashboardData) {
      console.log('Operations dashboard data received:', dashboardData);
      console.log('Operations KPIs:', dashboardData?.kpis);
      console.log('Operations pipeline data:', dashboardData?.pipelineData);
      console.log('Operations team activity:', dashboardData?.teamActivity);
      console.log('Operations inventory alerts:', dashboardData?.inventoryAlerts);
    }
  }, [dashboardData]);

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
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="pt-16 flex-1 pb-8">
        {/* Primary Metrics Strip */}
        {metrics && (
          <MetricsStrip
            metrics={metrics}
            onMetricClick={handleMetricClick}
          />
        )}

        {/* Main Dashboard Grid */}
        <div className="max-w-[1600px] mx-auto grid grid-cols-1 xl:grid-cols-4 gap-8 px-6">
          {/* Main Dashboard Area (12 cols equivalent) */}
          <div className="xl:col-span-3 space-y-8">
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
                filter="all"
                onAlertClick={handleAlertClick}
                onAlertDismiss={handleAlertDismiss}
              />
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default OperationsCommandCenter;