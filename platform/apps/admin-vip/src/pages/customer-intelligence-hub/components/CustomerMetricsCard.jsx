import React from 'react';
import Icon from '../../../components/AppIcon';

const CustomerMetricsCard = ({ label, title, value, change, changeType, icon, color, subtitle }) => {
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
      <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-purple-500/10 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
      <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 hover:shadow-lg hover:scale-[1.02] transition-all duration-300">
        <div className="flex items-start justify-between mb-4">
          <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${color} shadow-lg`}>
            <Icon name={icon} size={28} color="#FFFFFF" />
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
          <h3 className="text-3xl font-bold text-gray-900 dark:text-white font-heading">{value}</h3>
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{displayTitle}</p>
          {subtitle && (
            <p className="text-xs text-gray-500 dark:text-gray-400">{subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomerMetricsCard;