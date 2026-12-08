import React from 'react';
import Icon from '../../../components/AppIcon';

const MetricsStrip = ({ metrics, onMetricClick }) => {
  if (!metrics) {
    return (
      <div className="p-6">
        <div className="text-center text-text-secondary py-8">
          <p>No metrics data available</p>
        </div>
      </div>
    );
  }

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
      orders: 'Zap',
      fulfillment: 'Package',
      inventory: 'AlertTriangle',
      response: 'Timer'
    };
    return icons[type] || 'BarChart3';
  };

  const getMetricGradient = (type) => {
    const gradients = {
      orders: 'from-blue-500 to-blue-600',
      fulfillment: 'from-green-500 to-green-600',
      inventory: 'from-orange-500 to-orange-600',
      response: 'from-purple-500 to-purple-600'
    };
    return gradients[type] || 'from-gray-500 to-gray-600';
  };

  const getMetricBg = (type) => {
    const backgrounds = {
      orders: 'bg-blue-50 dark:bg-blue-900/20',
      fulfillment: 'bg-green-50 dark:bg-green-900/20',
      inventory: 'bg-orange-50 dark:bg-orange-900/20',
      response: 'bg-purple-50 dark:bg-purple-900/20'
    };
    return backgrounds[type] || 'bg-gray-50 dark:bg-gray-900/20';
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
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-6">
      {/* Order Processing Rate */}
      <div 
        className={`${getMetricBg('orders')} border border-slate-200 dark:border-slate-700 rounded-xl p-6 cursor-pointer hover:shadow-xl hover:scale-105 transition-all duration-300 shadow-lg backdrop-blur-sm`}
        onClick={() => onMetricClick('orders')}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className={`w-12 h-12 bg-gradient-to-br ${getMetricGradient('orders')} rounded-xl flex items-center justify-center shadow-lg`}>
              <Icon name={getMetricIcon('orders')} size={24} color="#FFFFFF" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-text-primary">Order Processing</h3>
              <p className="text-xs text-text-secondary">Orders/Hour</p>
            </div>
          </div>
          <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse shadow-lg ring-2 ring-white dark:ring-slate-800"></div>
        </div>
        <div className="flex items-baseline space-x-2 rtl:space-x-reverse mb-3">
          <span className="text-3xl font-bold text-text-primary font-mono">
            {formatNumber(metrics.orderProcessingRate)}
          </span>
          <span className="text-sm text-green-600 dark:text-green-400 font-semibold bg-green-100 dark:bg-green-900/30 px-2 py-1 rounded-full">
            +{formatPercentage(metrics.orderGrowth)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-text-secondary">
            Peak: {formatNumber(metrics.peakOrderRate)}/hr
          </span>
          <div className="w-16 h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full" style={{width: '75%'}}></div>
          </div>
        </div>
      </div>

      {/* Fulfillment Efficiency */}
      <div 
        className={`${getMetricBg('fulfillment')} border border-slate-200 dark:border-slate-700 rounded-xl p-6 cursor-pointer hover:shadow-xl hover:scale-105 transition-all duration-300 shadow-lg backdrop-blur-sm`}
        onClick={() => onMetricClick('fulfillment')}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className={`w-12 h-12 bg-gradient-to-br ${getMetricGradient('fulfillment')} rounded-xl flex items-center justify-center shadow-lg`}>
              <Icon name={getMetricIcon('fulfillment')} size={24} color="#FFFFFF" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-text-primary">Fulfillment Rate</h3>
              <p className="text-xs text-text-secondary">Efficiency</p>
            </div>
          </div>
          <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse shadow-lg ring-2 ring-white dark:ring-slate-800"></div>
        </div>
        <div className="flex items-baseline space-x-2 rtl:space-x-reverse mb-3">
          <span className={`text-3xl font-bold font-mono ${getMetricColor('fulfillment', metrics.fulfillmentEfficiency)}`}>
            {formatPercentage(metrics.fulfillmentEfficiency)}
          </span>
          <span className="text-sm text-green-600 dark:text-green-400 font-semibold bg-green-100 dark:bg-green-900/30 px-2 py-1 rounded-full">
            +{formatPercentage(metrics.fulfillmentImprovement)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-text-secondary">
            Target: 95%
          </span>
          <div className="w-16 h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-green-500 to-green-600 rounded-full" style={{width: `${Math.min(metrics.fulfillmentEfficiency, 100)}%`}}></div>
          </div>
        </div>
      </div>

      {/* Inventory Alerts */}
      <div 
        className={`${getMetricBg('inventory')} border border-slate-200 dark:border-slate-700 rounded-xl p-6 cursor-pointer hover:shadow-xl hover:scale-105 transition-all duration-300 shadow-lg backdrop-blur-sm`}
        onClick={() => onMetricClick('inventory')}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className={`w-12 h-12 bg-gradient-to-br ${getMetricGradient('inventory')} rounded-xl flex items-center justify-center shadow-lg`}>
              <Icon name={getMetricIcon('inventory')} size={24} color="#FFFFFF" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-text-primary">Inventory Alerts</h3>
              <p className="text-xs text-text-secondary">Active Warnings</p>
            </div>
          </div>
          <div className="w-3 h-3 bg-orange-500 rounded-full animate-pulse shadow-lg ring-2 ring-white dark:ring-slate-800"></div>
        </div>
        <div className="flex items-baseline space-x-2 rtl:space-x-reverse mb-3">
          <span className={`text-3xl font-bold font-mono ${getMetricColor('inventory', metrics.inventoryAlerts)}`}>
            {formatNumber(metrics.inventoryAlerts)}
          </span>
          <span className="text-sm text-red-600 dark:text-red-400 font-semibold bg-red-100 dark:bg-red-900/30 px-2 py-1 rounded-full">
            +{formatNumber(metrics.newAlerts)} new
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-text-secondary">
            Critical: {formatNumber(metrics.criticalAlerts)}
          </span>
          <div className="w-16 h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-orange-500 to-orange-600 rounded-full" style={{width: `${Math.min((metrics.inventoryAlerts / 10) * 100, 100)}%`}}></div>
          </div>
        </div>
      </div>

      {/* Average Response Time */}
      <div 
        className={`${getMetricBg('response')} border border-slate-200 dark:border-slate-700 rounded-xl p-6 cursor-pointer hover:shadow-xl hover:scale-105 transition-all duration-300 shadow-lg backdrop-blur-sm`}
        onClick={() => onMetricClick('response')}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className={`w-12 h-12 bg-gradient-to-br ${getMetricGradient('response')} rounded-xl flex items-center justify-center shadow-lg`}>
              <Icon name={getMetricIcon('response')} size={24} color="#FFFFFF" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-text-primary">Response Time</h3>
              <p className="text-xs text-text-secondary">Average (seconds)</p>
            </div>
          </div>
          <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse shadow-lg ring-2 ring-white dark:ring-slate-800"></div>
        </div>
        <div className="flex items-baseline space-x-2 rtl:space-x-reverse mb-3">
          <span className={`text-3xl font-bold font-mono ${getMetricColor('response', metrics.averageResponseTime)}`}>
            {formatTime(metrics.averageResponseTime)}
          </span>
          <span className="text-sm text-green-600 dark:text-green-400 font-semibold bg-green-100 dark:bg-green-900/30 px-2 py-1 rounded-full">
            -{formatPercentage(metrics.responseImprovement)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-text-secondary">
            SLA: 2:00
          </span>
          <div className="w-16 h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-purple-500 to-purple-600 rounded-full" style={{width: `${Math.max(0, 100 - (metrics.averageResponseTime / 120) * 100)}%`}}></div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MetricsStrip;