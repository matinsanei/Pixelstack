import React from 'react';
import Icon from '../../../components/AppIcon';

const FinancialKPICard = ({ title, value, change, changeType, icon, currency = 'IRR', subtitle, className = '' }) => {
  const formatCurrency = (amount) => {
    if (currency === 'IRR') {
      // Format large numbers with K/M/B suffixes for IRR
      if (amount >= 1000000000) {
        return `${(amount / 1000000000).toFixed(1)}B تومان`;
      } else if (amount >= 1000000) {
        return `${(amount / 1000000).toFixed(1)}M تومان`;
      } else if (amount >= 1000) {
        return `${(amount / 1000).toFixed(1)}K تومان`;
      }
      return `${amount.toLocaleString()} تومان`;
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const getChangeColor = () => {
    if (changeType === 'positive') return 'text-green-600 dark:text-green-400';
    if (changeType === 'negative') return 'text-red-600 dark:text-red-400';
    return 'text-gray-500 dark:text-gray-400';
  };

  const getChangeIcon = () => {
    if (changeType === 'positive') return 'TrendingUp';
    if (changeType === 'negative') return 'TrendingDown';
    return 'Minus';
  };

  const getIconBgColor = () => {
    if (changeType === 'positive') return 'bg-green-50 dark:bg-green-900/20';
    if (changeType === 'negative') return 'bg-red-50 dark:bg-red-900/20';
    return 'bg-blue-50 dark:bg-blue-900/20';
  };

  const getIconColor = () => {
    if (changeType === 'positive') return 'text-green-600 dark:text-green-400';
    if (changeType === 'negative') return 'text-red-600 dark:text-red-400';
    return 'text-blue-600 dark:text-blue-400';
  };

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4 hover:shadow-md transition-all duration-200 hover:border-gray-300 dark:hover:border-gray-600 ${className}`}>
      {/* Header with icon and change */}
      <div className="flex items-center justify-between mb-3">
        <div className={`w-8 h-8 ${getIconBgColor()} rounded-md flex items-center justify-center`}>
          <Icon name={icon} size={16} className={getIconColor()} />
        </div>
        <div className={`flex items-center space-x-1 rtl:space-x-reverse text-xs ${getChangeColor()}`}>
          <Icon name={getChangeIcon()} size={12} />
          <span className="font-medium">{change}</span>
        </div>
      </div>

      {/* Value */}
      <div className="mb-2">
        <div className="text-lg font-bold text-gray-900 dark:text-white leading-tight">
          {typeof value === 'number' ? formatCurrency(value) : value}
        </div>
      </div>

      {/* Title and subtitle */}
      <div>
        <h3 className="text-xs font-medium text-gray-600 dark:text-gray-300 truncate">{title}</h3>
        {subtitle && (
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 truncate">{subtitle}</p>
        )}
      </div>
    </div>
  );
};

export default FinancialKPICard;