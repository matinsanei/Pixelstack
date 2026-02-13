import React from 'react';
import Icon from '../../../components/AppIcon';

const CustomerMetricsCard = ({ label, title, value, change, changeType, icon, subtitle }) => {
  // Use label if title is not provided (for API compatibility)
  const displayTitle = title || label;
  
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
    <div className="relative group">
      <div className="relative bg-surface dark:bg-surface-800 rounded-xl shadow-sm border border-border dark:border-border-medium p-8 hover:shadow-lg hover:scale-[1.02] transition-all duration-300">
        <div className="flex items-start justify-between mb-4">
          <div className="w-14 h-14 bg-primary rounded-xl flex items-center justify-center shadow-lg">
            <Icon name={icon} size={28} color="var(--color-primary-foreground)" />
          </div>
          <div className={`flex items-center space-x-1 rtl:space-x-reverse px-3 py-1 rounded-full ${
            changeType === 'positive' ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400' :
            changeType === 'negative' ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400' :
            'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
          }`}>
            <Icon name={getChangeIcon()} size={14} />
            <span className="text-sm font-semibold">{change}</span>
          </div>
        </div>
        
        <div className="space-y-2">
          <h3 className="text-3xl font-bold text-text-primary font-heading">{value}</h3>
          <p className="text-sm font-medium text-text-secondary">{displayTitle}</p>
          {subtitle && (
            <p className="text-xs text-text-muted">{subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomerMetricsCard;