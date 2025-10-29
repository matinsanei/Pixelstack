import React from 'react';
import Icon from '../../../components/AppIcon';

const PerformanceAlerts = ({ alerts = [] }) => {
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
      case 'critical': return 'bg-red-50 border-red-400 border-2';
      case 'warning': return 'bg-amber-50 border-amber-400 border-2';
      case 'info': return 'bg-blue-50 border-blue-400 border-2';
      default: return 'bg-slate-100 border-slate-400 border-2';
    }
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString('fa-IR', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-text-primary mb-1">Performance Alerts</h3>
          <p className="text-text-secondary text-sm">Real-time business alerts and notifications</p>
        </div>
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <div className="w-2 h-2 bg-error rounded-full animate-pulse-subtle"></div>
          <span className="text-xs text-text-muted">{alerts.length} Active</span>
        </div>
      </div>

      <div className="space-y-4 max-h-96 overflow-y-auto scrollbar-hide">
        {alerts.length === 0 ? (
          <div className="text-center py-8">
            <Icon name="CheckCircle" size={48} color="var(--color-success)" className="mx-auto mb-3" />
            <p className="text-text-secondary">No active alerts</p>
            <p className="text-text-muted text-sm">All systems operating normally</p>
          </div>
        ) : (
          alerts.map((alert) => (
            <div
              key={alert.id}
              className={`p-4 rounded-lg ${getAlertBg(alert.type)} transition-all duration-200 hover:shadow-md`}
            >
              <div className="flex items-start space-x-3 rtl:space-x-reverse">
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
                    <div className="flex items-center space-x-4 rtl:space-x-reverse text-xs">
                      <span className="text-text-muted">Current:</span>
                      <span className={`font-medium ${getAlertColor(alert.type)}`}>
                        {alert.metric.current}
                      </span>
                      <span className="text-text-muted">Threshold:</span>
                      <span className="text-text-secondary">{alert.metric.threshold}</span>
                    </div>
                  )}
                </div>
                <button className="text-text-muted hover:text-text-primary transition-colors">
                  <Icon name="X" size={14} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {alerts.length > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-300">
          <button className="w-full text-sm text-blue-700 font-semibold hover:text-blue-800 transition-colors">
            مشاهده همه هشدارها ({alerts.length})
          </button>
        </div>
      )}
    </div>
  );
};

export default PerformanceAlerts;