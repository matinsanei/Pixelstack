import React from 'react';
import Icon from '../../../components/AppIcon';

const KPICard = ({ title, value, change, changeType, icon, currency = '', suffix = '', trend = [] }) => {
  const formatValue = (val) => {
    if (currency === 'IRR') {
      return new Intl.NumberFormat('fa-IR', {
        style: 'currency',
        currency: 'IRR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      }).format(val);
    } else if (currency === 'USD') {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      }).format(val);
    } else if (typeof val === 'number') {
      return new Intl.NumberFormat('fa-IR').format(val);
    }
    return val;
  };

  const getChangeColor = () => {
    if (changeType === 'positive') return 'text-success';
    if (changeType === 'negative') return 'text-error';
    return 'text-text-secondary';
  };

  const getChangeIcon = () => {
    if (changeType === 'positive') return 'TrendingUp';
    if (changeType === 'negative') return 'TrendingDown';
    return 'Minus';
  };

  return (
    <div className="card p-6 hover:shadow-md transition-all duration-200">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
            <Icon name={icon} size={20} color="var(--color-primary)" />
          </div>
          <div>
            <h3 className="text-sm font-medium text-text-secondary">{title}</h3>
          </div>
        </div>
        <div className="flex items-center space-x-1 rtl:space-x-reverse">
          <div className="w-2 h-2 bg-success rounded-full animate-pulse-subtle"></div>
          <span className="text-xs text-text-muted">Live</span>
        </div>
      </div>

      <div className="mb-4">
        <div className="text-2xl font-bold text-text-primary mb-1">
          {formatValue(value)}{suffix}
        </div>
        <div className={`flex items-center space-x-2 rtl:space-x-reverse text-sm ${getChangeColor()}`}>
          <Icon name={getChangeIcon()} size={14} />
          <span>{Math.abs(change)}%</span>
          <span className="text-text-muted">vs last period</span>
        </div>
      </div>

      {trend.length > 0 && (
        <div className="h-12 flex items-end space-x-1 rtl:space-x-reverse">
          {trend.map((point, index) => (
            <div
              key={index}
              className="flex-1 bg-primary-200 rounded-sm opacity-60"
              style={{ height: `${(point / Math.max(...trend)) * 100}%` }}
            ></div>
          ))}
        </div>
      )}
    </div>
  );
};

export default KPICard;