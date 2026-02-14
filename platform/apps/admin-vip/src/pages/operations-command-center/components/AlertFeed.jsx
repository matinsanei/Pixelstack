import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';

const AlertFeed = ({ alerts, filter, onAlertClick, onAlertDismiss }) => {
  const [expandedAlert, setExpandedAlert] = useState(null);

  const getSeverityIcon = (severity) => {
    const icons = {
      critical: 'AlertTriangle',
      warning: 'AlertCircle',
      info: 'Info',
      success: 'CheckCircle'
    };
    return icons[severity] || 'Bell';
  };

  const getSeverityColor = (severity) => {
    const colors = {
      critical: 'text-red-600 dark:text-red-400',
      warning: 'text-orange-600 dark:text-orange-400',
      info: 'text-blue-600 dark:text-blue-400',
      success: 'text-green-600 dark:text-green-400'
    };
    return colors[severity] || 'text-slate-600 dark:text-slate-400';
  };

  const getSeverityBg = (severity) => {
    const backgrounds = {
      critical: 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800',
      warning: 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800',
      info: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800',
      success: 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
    };
    return backgrounds[severity] || 'bg-slate-50 dark:bg-slate-700 border-slate-200 dark:border-slate-600';
  };

  const formatTimeAgo = (timestamp) => {
    const now = new Date();
    const diff = Math.floor((now - new Date(timestamp)) / 1000);
    
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  };

  const filteredAlerts = alerts.filter(alert => 
    filter === 'all' || alert.severity === filter
  );

  const sortedAlerts = filteredAlerts.sort((a, b) => {
    const severityOrder = { critical: 0, warning: 1, info: 2, success: 3 };
    if (severityOrder[a.severity] !== severityOrder[b.severity]) {
      return severityOrder[a.severity] - severityOrder[b.severity];
    }
    return new Date(b.timestamp) - new Date(a.timestamp);
  });

  const handleAlertClick = (alert) => {
    setExpandedAlert(expandedAlert === alert.id ? null : alert.id);
    onAlertClick(alert);
  };

  return (
    <div className="bg-gradient-to-br from-white to-slate-50 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-6 h-full flex flex-col shadow-xl pb-4">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-4 rtl:space-x-reverse">
          <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl flex items-center justify-center shadow-lg">
            <Icon name="Bell" size={24} color="#FFFFFF" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-text-primary bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent">
              Alert Feed
            </h2>
            <p className="text-sm text-text-secondary">
              {sortedAlerts.length} active alerts
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse shadow-lg ring-2 ring-white dark:ring-slate-800"></div>
          <span className="text-xs text-text-secondary font-medium">Live</span>
        </div>
      </div>

      {/* Alert Statistics */}
      <div className="grid grid-cols-4 gap-3 mb-6 p-4 bg-gradient-to-r from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-600 rounded-xl shadow-inner">
        {['critical', 'warning', 'info', 'success'].map(severity => {
          const count = alerts.filter(alert => alert.severity === severity).length;
          const severityColors = {
            critical: 'from-red-500 to-red-600',
            warning: 'from-orange-500 to-orange-600',
            info: 'from-blue-500 to-blue-600',
            success: 'from-green-500 to-green-600'
          };
          return (
            <div key={severity} className="text-center">
              <div className={`w-12 h-12 mx-auto mb-2 bg-gradient-to-br ${severityColors[severity]} rounded-xl flex items-center justify-center shadow-lg`}>
                <span className="text-white font-bold text-lg">{count}</span>
              </div>
              <div className="text-xs text-text-secondary font-medium capitalize">{severity}</div>
            </div>
          );
        })}
      </div>

      {/* Alerts List */}
      <div className="flex-1 overflow-y-auto space-y-3 scrollbar-hide">
        {sortedAlerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Icon name="CheckCircle" size={48} color="#48BB78" />
            <h3 className="mt-4 text-lg font-medium text-text-primary">All Clear!</h3>
            <p className="text-sm text-text-secondary mt-2">
              No {filter !== 'all' ? filter : ''} alerts at this time
            </p>
          </div>
        ) : (
          sortedAlerts.map(alert => (
            <div
              key={alert.id}
              className={`
                border rounded-xl p-5 cursor-pointer transition-all duration-300
                hover:shadow-xl hover:scale-102 backdrop-blur-sm ${getSeverityBg(alert.severity)}
                ${expandedAlert === alert.id ? 'ring-2 ring-primary-500 ring-opacity-50 shadow-2xl' : 'shadow-lg'}
              `}
              onClick={() => handleAlertClick(alert)}
            >
              <div className="flex items-start space-x-4 rtl:space-x-reverse">
                <div className={`mt-1 p-2 rounded-lg ${getSeverityBg(alert.severity)} shadow-md`}>
                  <Icon name={getSeverityIcon(alert.severity)} size={18} className={getSeverityColor(alert.severity)} />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between mb-3 gap-2 sm:gap-3">
                    <h4 className="text-base font-semibold text-text-primary flex-1 min-w-0">
                      {alert.title}
                    </h4>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse flex-shrink-0 self-start sm:self-auto">
                      <span className="text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded-full font-medium whitespace-nowrap">
                        {formatTimeAgo(alert.timestamp)}
                      </span>
                      {onAlertDismiss && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onAlertDismiss(alert.id);
                          }}
                          className="text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition-colors p-1 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg flex-shrink-0"
                        >
                          <Icon name="X" size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                  
                  <p className="text-sm text-text-secondary mb-3 leading-relaxed">
                    {alert.message}
                  </p>

                  {alert.category && (
                    <div className="flex items-center space-x-2 rtl:space-x-reverse mb-2">
                      <span className="px-2 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs rounded">
                        {alert.category}
                      </span>
                      {alert.source && (
                        <span className="text-xs text-text-muted">
                          • {alert.source}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Expanded Details */}
                  {expandedAlert === alert.id && alert.details && (
                    <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-600 border-opacity-50">
                      <div className="space-y-2">
                        {alert.details.affectedItems && (
                          <div>
                            <span className="text-xs font-medium text-text-secondary">Affected Items:</span>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{alert.details.affectedItems}</p>
                          </div>
                        )}
                        
                        {alert.details.recommendedAction && (
                          <div>
                            <span className="text-xs font-medium text-text-secondary">Recommended Action:</span>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{alert.details.recommendedAction}</p>
                          </div>
                        )}

                        {alert.details.impact && (
                          <div>
                            <span className="text-xs font-medium text-text-secondary">Impact:</span>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{alert.details.impact}</p>
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center space-x-2 rtl:space-x-reverse mt-3">
                        <button className="px-3 py-1 bg-primary text-primary-foreground rounded text-xs hover:bg-primary-600 transition-colors">
                          Take Action
                        </button>
                        <button className="px-3 py-1 bg-slate-600 dark:bg-slate-700 text-slate-100 dark:text-slate-300 rounded text-xs hover:bg-slate-700 dark:hover:bg-slate-600 transition-colors">
                          View Details
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-600">
          <div className="flex items-center justify-between">
            <button className="text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 transition-colors">
              Mark All as Read
            </button>
            <button className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors">
              View All Alerts
            </button>
          </div>
        </div>
    </div>
  );
};

export default AlertFeed;