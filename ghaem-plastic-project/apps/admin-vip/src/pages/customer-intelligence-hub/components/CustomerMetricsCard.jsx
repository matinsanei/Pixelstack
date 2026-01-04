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
    <div className="card p-6 hover:shadow-md transition-shadow duration-200">
      <div className="flex items-start justify-between mb-4">
        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${color}`}>
          <Icon name={icon} size={24} color="#FFFFFF" />
        </div>
        <div className={`flex items-center space-x-1 rtl:space-x-reverse ${getChangeColor()}`}>
          <Icon name={getChangeIcon()} size={16} />
          <span className="text-sm font-medium">{change}</span>
        </div>
      </div>
      
      <div className="space-y-2">
        <h3 className="text-2xl font-bold text-text-primary font-heading">{value}</h3>
        <p className="text-sm text-text-secondary">{displayTitle}</p>
        {subtitle && (
          <p className="text-xs text-text-muted">{subtitle}</p>
        )}
      </div>
    </div>
  );
};

export default CustomerMetricsCard;