import React from 'react';
import Icon from '../../../components/AppIcon';

const MetricsStrip = ({ metrics, onMetricClick }) => {
  const formatNumber = (num) => {
    return new Intl.NumberFormat('en-US').format(num || 0);
  };

  const formatPercentage = (num) => {
    const value = typeof num === 'number' ? num : parseFloat(num) || 0;
    return `${value.toFixed(1)}%`;
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const getMetricIcon = (type) => {
    const icons = {
      orders: 'ShoppingCart',
      fulfillment: 'Package',
      inventory: 'AlertTriangle',
      response: 'Clock'
    };
    return icons[type] || 'BarChart3';
  };

  const getMetricColor = (type, value, threshold) => {
    if (type === 'inventory') {
      return value > 50 ? 'text-error' : value > 20 ? 'text-warning' : 'text-success';
    }
    if (type === 'fulfillment') {
      return value >= 95 ? 'text-success' : value >= 85 ? 'text-warning' : 'text-error';
    }
    if (type === 'response') {
      return value <= 120 ? 'text-success' : value <= 300 ? 'text-warning' : 'text-error';
    }
    return 'text-text-primary';
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-4">
      {/* Order Processing Rate */}
      <div 
        className="card p-6 cursor-pointer hover:bg-surface-700 transition-colors duration-200"
        onClick={() => onMetricClick('orders')}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className="w-10 h-10 bg-primary-500 bg-opacity-20 rounded-lg flex items-center justify-center">
              <Icon name={getMetricIcon('orders')} size={20} color="var(--color-primary)" />
            </div>
            <div>
              <h3 className="text-sm font-medium text-text-secondary">Order Processing</h3>
              <p className="text-xs text-text-muted">Orders/Hour</p>
            </div>
          </div>
          <div className="w-2 h-2 bg-success rounded-full animate-pulse-subtle"></div>
        </div>
        <div className="flex items-baseline space-x-2 rtl:space-x-reverse">
          <span className="text-2xl font-bold text-text-primary font-data">
            {formatNumber(metrics.orderProcessingRate)}
          </span>
          <span className="text-sm text-success">
            +{formatPercentage(metrics.orderGrowth)}
          </span>
        </div>
        <div className="mt-2 text-xs text-text-muted">
          Peak: {formatNumber(metrics.peakOrderRate)} orders/hour
        </div>
      </div>

      {/* Fulfillment Efficiency */}
      <div 
        className="card p-6 cursor-pointer hover:bg-surface-700 transition-colors duration-200"
        onClick={() => onMetricClick('fulfillment')}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className="w-10 h-10 bg-accent-500 bg-opacity-20 rounded-lg flex items-center justify-center">
              <Icon name={getMetricIcon('fulfillment')} size={20} color="var(--color-accent)" />
            </div>
            <div>
              <h3 className="text-sm font-medium text-text-secondary">Fulfillment</h3>
              <p className="text-xs text-text-muted">Efficiency Rate</p>
            </div>
          </div>
          <div className="w-2 h-2 bg-success rounded-full animate-pulse-subtle"></div>
        </div>
        <div className="flex items-baseline space-x-2 rtl:space-x-reverse">
          <span className={`text-2xl font-bold font-data ${getMetricColor('fulfillment', metrics.fulfillmentEfficiency)}`}>
            {formatPercentage(metrics.fulfillmentEfficiency)}
          </span>
          <span className="text-sm text-success">
            +{formatPercentage(metrics.fulfillmentImprovement)}
          </span>
        </div>
        <div className="mt-2 text-xs text-text-muted">
          Target: 95% • Current: {formatPercentage(metrics.fulfillmentEfficiency)}
        </div>
      </div>

      {/* Inventory Alerts */}
      <div 
        className="card p-6 cursor-pointer hover:bg-surface-700 transition-colors duration-200"
        onClick={() => onMetricClick('inventory')}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className="w-10 h-10 bg-warning-500 bg-opacity-20 rounded-lg flex items-center justify-center">
              <Icon name={getMetricIcon('inventory')} size={20} color="var(--color-warning)" />
            </div>
            <div>
              <h3 className="text-sm font-medium text-text-secondary">Inventory Alerts</h3>
              <p className="text-xs text-text-muted">Active Warnings</p>
            </div>
          </div>
          <div className="w-2 h-2 bg-warning rounded-full animate-pulse-subtle"></div>
        </div>
        <div className="flex items-baseline space-x-2 rtl:space-x-reverse">
          <span className={`text-2xl font-bold font-data ${getMetricColor('inventory', metrics.inventoryAlerts)}`}>
            {formatNumber(metrics.inventoryAlerts)}
          </span>
          <span className="text-sm text-error">
            +{formatNumber(metrics.newAlerts)} new
          </span>
        </div>
        <div className="mt-2 text-xs text-text-muted">
          Critical: {formatNumber(metrics.criticalAlerts)} • Low Stock: {formatNumber(metrics.lowStockAlerts)}
        </div>
      </div>

      {/* Average Response Time */}
      <div 
        className="card p-6 cursor-pointer hover:bg-surface-700 transition-colors duration-200"
        onClick={() => onMetricClick('response')}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className="w-10 h-10 bg-success-500 bg-opacity-20 rounded-lg flex items-center justify-center">
              <Icon name={getMetricIcon('response')} size={20} color="var(--color-success)" />
            </div>
            <div>
              <h3 className="text-sm font-medium text-text-secondary">Response Time</h3>
              <p className="text-xs text-text-muted">Average (seconds)</p>
            </div>
          </div>
          <div className="w-2 h-2 bg-success rounded-full animate-pulse-subtle"></div>
        </div>
        <div className="flex items-baseline space-x-2 rtl:space-x-reverse">
          <span className={`text-2xl font-bold font-data ${getMetricColor('response', metrics.averageResponseTime)}`}>
            {formatTime(metrics.averageResponseTime)}
          </span>
          <span className="text-sm text-success">
            -{formatPercentage(metrics.responseImprovement)}
          </span>
        </div>
        <div className="mt-2 text-xs text-text-muted">
          SLA: 2:00 • Best: {formatTime(metrics.bestResponseTime)}
        </div>
      </div>
    </div>
  );
};

export default MetricsStrip;