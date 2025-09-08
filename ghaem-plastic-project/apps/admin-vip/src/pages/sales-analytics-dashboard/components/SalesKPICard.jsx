import React from 'react';
import Icon from '../../../components/AppIcon';

const SalesKPICard = ({ title, value, change, changeType, icon, sparklineData, benchmark, unit = "" }) => {
  const formatValue = (val) => {
    if (unit === 'currency') {
      return new Intl.NumberFormat('fa-IR', {
        style: 'currency',
        currency: 'IRR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      }).format(val);
    }
    if (unit === 'percentage') {
      return `${val}%`;
    }
    return new Intl.NumberFormat('fa-IR').format(val);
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
    <div className="card p-6 hover:shadow-md transition-shadow duration-200">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
            <Icon name={icon} size={20} color="var(--color-primary)" />
          </div>
          <div>
            <h3 className="text-sm font-medium text-text-secondary">{title}</h3>
            <div className="text-2xl font-bold text-text-primary mt-1">
              {formatValue(value)}
            </div>
          </div>
        </div>
        
        {/* Sparkline */}
        <div className="w-16 h-8">
          <svg width="100%" height="100%" viewBox="0 0 64 32" className="overflow-visible">
            <polyline
              points={sparklineData?.map((point, index) => 
                `${(index / (sparklineData.length - 1)) * 64},${32 - (point / Math.max(...sparklineData)) * 32}`
              ).join(' ')}
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="2"
              className="opacity-80"
            />
          </svg>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <Icon 
            name={getChangeIcon()} 
            size={16} 
            color={changeType === 'positive' ? 'var(--color-success)' : changeType === 'negative' ? 'var(--color-error)' : 'var(--color-text-secondary)'} 
          />
          <span className={`text-sm font-medium ${getChangeColor()}`}>
            {Math.abs(change)}% از ماه قبل
          </span>
        </div>
        
        {benchmark && (
          <div className="text-xs text-text-muted">
            هدف: {formatValue(benchmark)}
          </div>
        )}
      </div>
    </div>
  );
};

export default SalesKPICard;