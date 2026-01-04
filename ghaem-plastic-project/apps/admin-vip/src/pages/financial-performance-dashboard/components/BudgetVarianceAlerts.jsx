import React from 'react';
import Icon from '../../../components/AppIcon';

const BudgetVarianceAlerts = ({ alerts, currency = 'IRR' }) => {
  const formatCurrency = (amount) => {
    if (currency === 'IRR') {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'IRR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      }).format(amount);
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2
    }).format(amount);
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'high': return 'text-error';
      case 'medium': return 'text-warning';
      case 'low': return 'text-accent';
      default: return 'text-text-secondary';
    }
  };

  const getSeverityBg = (severity) => {
    switch (severity) {
      case 'high': return 'bg-error-100';
      case 'medium': return 'bg-warning-100';
      case 'low': return 'bg-accent-100';
      default: return 'bg-surface-700';
    }
  };

  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'high': return 'AlertTriangle';
      case 'medium': return 'AlertCircle';
      case 'low': return 'Info';
      default: return 'Bell';
    }
  };

  const getSeverityLabel = (severity) => {
    switch (severity) {
      case 'high': return 'بحرانی';
      case 'medium': return 'متوسط';
      case 'low': return 'کم';
      default: return 'عادی';
    }
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <div className="w-10 h-10 bg-warning-100 rounded-lg flex items-center justify-center">
            <Icon name="AlertTriangle" size={20} color="var(--color-warning)" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-text-primary">هشدارهای بودجه</h3>
            <p className="text-sm text-text-secondary">انحرافات قابل توجه</p>
          </div>
        </div>
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <div className="w-6 h-6 bg-error rounded-full flex items-center justify-center">
            <span className="text-xs font-bold text-error-foreground">
              {alerts.filter(alert => alert.severity === 'high').length}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-4 max-h-96 overflow-y-auto scrollbar-hide">
        {alerts.map((alert, index) => (
          <div key={index} className={`p-4 rounded-lg border-l-4 ${getSeverityBg(alert.severity)} border-l-${alert.severity === 'high' ? 'error' : alert.severity === 'medium' ? 'warning' : 'accent'}`}>
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Icon 
                  name={getSeverityIcon(alert.severity)} 
                  size={16} 
                  color={`var(--color-${alert.severity === 'high' ? 'error' : alert.severity === 'medium' ? 'warning' : 'accent'})`} 
                />
                <span className={`text-xs font-medium px-2 py-1 rounded-full ${getSeverityBg(alert.severity)} ${getSeverityColor(alert.severity)}`}>
                  {getSeverityLabel(alert.severity)}
                </span>
              </div>
              <span className="text-xs text-text-muted">{alert.date}</span>
            </div>
            
            <h4 className="text-sm font-semibold text-text-primary mb-1">{alert.category}</h4>
            <p className="text-sm text-text-secondary mb-3">{alert.description}</p>
            
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-text-muted">بودجه:</span>
                <p className="font-bold text-text-primary font-data">{formatCurrency(alert.budget)}</p>
              </div>
              <div>
                <span className="text-text-muted">واقعی:</span>
                <p className={`font-bold font-data ${alert.variance > 0 ? 'text-error' : 'text-success'}`}>
                  {formatCurrency(alert.actual)}
                </p>
              </div>
            </div>
            
            <div className="mt-3 pt-3 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted">انحراف:</span>
                <div className="flex items-center space-x-2 rtl:space-x-reverse">
                  <span className={`text-sm font-bold font-data ${alert.variance > 0 ? 'text-error' : 'text-success'}`}>
                    {alert.variance > 0 ? '+' : ''}{alert.variancePercent}%
                  </span>
                  <span className={`text-xs font-medium ${alert.variance > 0 ? 'text-error' : 'text-success'}`}>
                    {formatCurrency(Math.abs(alert.variance))}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {alerts.length === 0 && (
        <div className="text-center py-8">
          <Icon name="CheckCircle" size={48} color="var(--color-success)" className="mx-auto mb-4" />
          <p className="text-text-secondary">هیچ هشدار بودجه‌ای وجود ندارد</p>
          <p className="text-sm text-text-muted mt-1">همه بخش‌ها در محدوده بودجه هستند</p>
        </div>
      )}
    </div>
  );
};

export default BudgetVarianceAlerts;