import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';

const PerformanceAlerts = ({ alerts = [] }) => {
  const [filterType, setFilterType] = useState('all');

  const getAlertIcon = (type) => {
    switch (type) {
      case 'critical': return 'AlertTriangle';
      case 'warning': return 'AlertCircle';
      case 'info': return 'Info';
      default: return 'Bell';
    }
  };

  const getAlertColor = (type) => {
    switch (type) {
      case 'critical': return 'text-red-700';
      case 'warning': return 'text-amber-700';
      case 'info': return 'text-blue-700';
      default: return 'text-slate-700';
    }
  };

  const getAlertBg = (type) => {
    switch (type) {
      case 'critical': return 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';
      case 'warning': return 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800';
      case 'info': return 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800';
      default: return 'bg-background border-border dark:border-slate-700';
    }
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Filter alerts based on selected type
  const filteredAlerts = filterType === 'all'
    ? alerts
    : alerts.filter(alert => alert.type === filterType);

  // Count alerts by type
  const alertCounts = {
    all: alerts.length,
    critical: alerts.filter(a => a.type === 'critical').length,
    warning: alerts.filter(a => a.type === 'warning').length,
    info: alerts.filter(a => a.type === 'info').length,
  };

  const filterOptions = [
    { key: 'all', label: 'همه', count: alertCounts.all, color: 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600' },
    { key: 'critical', label: 'بحرانی', count: alertCounts.critical, color: 'bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300 hover:bg-red-200 dark:hover:bg-red-800' },
    { key: 'warning', label: 'هشدار', count: alertCounts.warning, color: 'bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-800' },
    { key: 'info', label: 'اطلاعات', count: alertCounts.info, color: 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-800' },
  ];

  return (
    <div className="bg-surface rounded-lg border border-border dark:border-slate-700 p-6 transition-colors duration-300">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-text-primary mb-1">Performance Alerts</h3>
          <p className="text-text-secondary text-sm">Real-time business alerts and notifications</p>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
          <span className="text-xs text-text-muted">{filteredAlerts.length} Active</span>
        </div>
      </div>

      {/* Filter Buttons */}
      <div className="flex flex-wrap gap-2 mb-6">
        {filterOptions.map((option) => (
          <button
            key={option.key}
            onClick={() => setFilterType(option.key)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200 flex items-center gap-1.5 ${filterType === option.key
                ? `${option.color} ring-2 ring-offset-1 ring-slate-300 dark:ring-slate-600`
                : `${option.color.replace('hover:', '')} opacity-60 hover:opacity-100`
              }`}
          >
            <span>{option.label}</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${filterType === option.key ? 'bg-white bg-opacity-30' : 'bg-white bg-opacity-20'
              }`}>
              {option.count}
            </span>
          </button>
        ))}
      </div>

      <div className="space-y-4 max-h-96 overflow-y-auto">
        {filteredAlerts.length === 0 ? (
          <div className="text-center py-8">
            <Icon name="CheckCircle" size={48} color="#10b981" className="mx-auto mb-3" />
            <p className="text-text-secondary">
              {filterType === 'all' ? 'No active alerts' : `No ${filterType} alerts`}
            </p>
            <p className="text-text-muted text-sm">
              {filterType === 'all' ? 'All systems operating normally' : `No ${filterType} alerts at this time`}
            </p>
          </div>
        ) : (
          filteredAlerts.map((alert) => (
            <div
              key={alert.id}
              className={`p-4 rounded-lg border ${getAlertBg(alert.type)} transition-all duration-200 hover:shadow-md`}
            >
              <div className="flex items-start space-x-3">
                <div className={`mt-0.5 ${getAlertColor(alert.type)}`}>
                  <Icon name={getAlertIcon(alert.type)} size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-sm font-medium text-text-primary truncate">
                      {alert.title}
                    </h4>
                    <span className="text-xs text-text-muted ml-2">
                      {formatTime(alert.timestamp)}
                    </span>
                  </div>
                  <p className="text-sm text-text-secondary mb-2 line-clamp-2">
                    {alert.message}
                  </p>
                  {alert.metric && (
                    <div className="flex items-center space-x-4 text-xs font-data">
                      <span className="text-text-muted">Current:</span>
                      <span className={`font-medium ${getAlertColor(alert.type)}`}>
                        {alert.metric.current}
                      </span>
                      <span className="text-text-muted">Threshold:</span>
                      <span className="text-text-secondary">{alert.metric.threshold}</span>
                    </div>
                  )}
                </div>
                <button className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors">
                  <Icon name="X" size={14} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {filteredAlerts.length > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
          <button className="w-full text-sm text-blue-600 dark:text-blue-400 font-medium hover:text-blue-700 dark:hover:text-blue-300 transition-colors">
            View all {filterType === 'all' ? '' : filterType + ' '}alerts ({filteredAlerts.length})
          </button>
        </div>
      )}
    </div>
  );
};

export default PerformanceAlerts;