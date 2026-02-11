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
      critical: 'text-error',
      warning: 'text-warning',
      info: 'text-primary',
      success: 'text-success'
    };
    return colors[severity] || 'text-text-secondary';
  };

  const getSeverityBg = (severity) => {
    const backgrounds = {
      critical: 'bg-error bg-opacity-10 border-error border-opacity-30',
      warning: 'bg-warning bg-opacity-10 border-warning border-opacity-30',
      info: 'bg-primary bg-opacity-10 border-primary border-opacity-30',
      success: 'bg-success bg-opacity-10 border-success border-opacity-30'
    };
    return backgrounds[severity] || 'bg-surface-700 border-border';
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
    <div className="card p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">Alert Feed</h2>
          <p className="text-sm text-text-secondary">
            {sortedAlerts.length} active alerts
          </p>
        </div>
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <div className="w-2 h-2 bg-success rounded-full animate-pulse-subtle"></div>
          <span className="text-xs text-text-muted">Live</span>
        </div>
      </div>

      {/* Alert Statistics */}
      <div className="grid grid-cols-4 gap-2 mb-4 p-3 bg-surface-700 rounded-lg">
        {['critical', 'warning', 'info', 'success'].map(severity => {
          const count = alerts.filter(alert => alert.severity === severity).length;
          return (
            <div key={severity} className="text-center">
              <div className={`text-lg font-bold font-data ${getSeverityColor(severity)}`}>
                {count}
              </div>
              <div className="text-xs text-text-muted capitalize">{severity}</div>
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
                border rounded-lg p-4 cursor-pointer transition-all duration-200
                hover:shadow-md ${getSeverityBg(alert.severity)}
                ${expandedAlert === alert.id ? 'ring-2 ring-primary ring-opacity-50' : ''}
              `}
              onClick={() => handleAlertClick(alert)}
            >
              <div className="flex items-start space-x-3 rtl:space-x-reverse">
                <div className={`mt-0.5 ${getSeverityColor(alert.severity)}`}>
                  <Icon name={getSeverityIcon(alert.severity)} size={16} />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-medium text-text-primary truncate">
                      {alert.title}
                    </h4>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse ml-2">
                      <span className="text-xs text-text-muted">
                        {formatTimeAgo(alert.timestamp)}
                      </span>
                      {onAlertDismiss && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onAlertDismiss(alert.id);
                          }}
                          className="text-text-muted hover:text-text-primary transition-colors"
                        >
                          <Icon name="X" size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  
                  <p className="text-sm text-text-secondary mb-2">
                    {alert.message}
                  </p>

                  {alert.category && (
                    <div className="flex items-center space-x-2 rtl:space-x-reverse mb-2">
                      <span className="px-2 py-1 bg-surface-800 text-xs text-text-muted rounded">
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
                    <div className="mt-3 pt-3 border-t border-border border-opacity-50">
                      <div className="space-y-2">
                        {alert.details.affectedItems && (
                          <div>
                            <span className="text-xs font-medium text-text-secondary">Affected Items:</span>
                            <p className="text-xs text-text-muted mt-1">{alert.details.affectedItems}</p>
                          </div>
                        )}
                        
                        {alert.details.recommendedAction && (
                          <div>
                            <span className="text-xs font-medium text-text-secondary">Recommended Action:</span>
                            <p className="text-xs text-text-muted mt-1">{alert.details.recommendedAction}</p>
                          </div>
                        )}

                        {alert.details.impact && (
                          <div>
                            <span className="text-xs font-medium text-text-secondary">Impact:</span>
                            <p className="text-xs text-text-muted mt-1">{alert.details.impact}</p>
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center space-x-2 rtl:space-x-reverse mt-3">
                        <button className="px-3 py-1 bg-primary text-primary-foreground rounded text-xs hover:bg-primary-600 transition-colors">
                          Take Action
                        </button>
                        <button className="px-3 py-1 bg-surface-800 text-text-secondary rounded text-xs hover:bg-surface-600 transition-colors">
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

      {/* Footer Actions */}
      {sortedAlerts.length > 0 && (
        <div className="mt-4 pt-4 border-t border-border">
          <div className="flex items-center justify-between">
            <button className="text-sm text-text-secondary hover:text-text-primary transition-colors">
              Mark All as Read
            </button>
            <button className="text-sm text-primary hover:text-primary-400 transition-colors">
              View All Alerts
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AlertFeed;