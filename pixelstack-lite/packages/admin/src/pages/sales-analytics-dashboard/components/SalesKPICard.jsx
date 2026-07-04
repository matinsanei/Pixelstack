import React from 'react';
import Icon from '../../../components/AppIcon';

const SalesKPICard = ({ title, value, change, changeType, icon, sparklineData, benchmark, unit = "" }) => {
  const formatValue = (val) => {
    if (unit === 'currency') {
      // Handle large IRR amounts with abbreviations
      if (val >= 1_000_000_000_000) { // Trillion
        return `${(val / 1_000_000_000_000).toFixed(1)}T تومان`;
      } else if (val >= 1_000_000_000) { // Billion
        return `${(val / 1_000_000_000).toFixed(1)}B تومان`;
      } else if (val >= 1_000_000) { // Million
        return `${(val / 1_000_000).toFixed(1)}M تومان`;
      } else if (val >= 1_000) { // Thousand
        return `${(val / 1_000).toFixed(1)}K تومان`;
      }
      return `${val.toLocaleString('fa-IR')} تومان`;
    }
    if (unit === 'percentage') {
      return `${val}%`;
    }
    // Handle large numbers for other units
    if (typeof val === 'number') {
      if (val >= 1_000_000_000) {
        return `${(val / 1_000_000_000).toFixed(1)}B`;
      } else if (val >= 1_000_000) {
        return `${(val / 1_000_000).toFixed(1)}M`;
      } else if (val >= 1_000) {
        return `${(val / 1_000).toFixed(1)}K`;
      }
      return val.toLocaleString('fa-IR');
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
    <div className="bg-surface rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow duration-200 border border-slate-200 dark:border-slate-700 h-full flex flex-col">
      {/* Header with icon and title */}
      <div className="flex items-center space-x-3 rtl:space-x-reverse mb-3">
        <div className="w-10 h-10 bg-primary-50 dark:bg-primary-900/20 rounded-lg flex items-center justify-center flex-shrink-0">
          <Icon name={icon} size={20} className="text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-medium text-text-secondary leading-tight">{title}</h3>
        </div>
      </div>

      {/* Value section - separate line */}
      <div className="mb-3">
        <div className="text-2xl font-bold text-text-primary leading-tight mb-2">
          {formatValue(value)}
        </div>

        {/* Change indicator */}
        {change !== undefined && (
          <div className={`inline-flex items-center space-x-1 rtl:space-x-reverse px-2 py-1 rounded-md text-xs font-medium ${
            changeType === 'positive'
              ? 'bg-success-50 dark:bg-success-900/20 text-success'
              : changeType === 'negative'
                ? 'bg-error-50 dark:bg-error-900/20 text-error'
                : 'bg-surface-50 dark:bg-surface-700 text-text-secondary'
          }`}>
            <Icon
              name={changeType === 'positive' ? 'TrendingUp' : changeType === 'negative' ? 'TrendingDown' : 'Minus'}
              size={12}
            />
            <span>{Math.abs(change)}%</span>
          </div>
        )}
      </div>

      {/* Sparkline and benchmark section */}
      <div className="mt-auto pt-2 border-t border-slate-200 dark:border-slate-700">
        <div className="flex items-end justify-between">
          {/* Sparkline */}
          <div className="w-16 h-8">
            {sparklineData && sparklineData.length > 0 ? (
              <svg width="64" height="32" className="w-full h-full">
                <defs>
                  <linearGradient id={`gradient-${title}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.6"/>
                    <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.1"/>
                  </linearGradient>
                  <filter id={`shadow-${title}`}>
                    <feDropShadow dx="0" dy="1" stdDeviation="1" floodColor="var(--color-primary)" floodOpacity="0.4"/>
                  </filter>
                </defs>
                <path
                  d={`M 0 ${32 - sparklineData[0] * 20} ${sparklineData.map((v, i) => `L ${(i / (sparklineData.length - 1)) * 64} ${32 - v * 20}`).join(' ')} L 64 32 L 0 32 Z`}
                  fill={`url(#gradient-${title})`}
                />
                <polyline
                  points={sparklineData.map((v, i) => `${(i / (sparklineData.length - 1)) * 64},${32 - v * 20}`).join(' ')}
                  fill="none"
                  stroke="var(--color-primary)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter={`url(#shadow-${title})`}
                />
              </svg>
            ) : (
              <div className="w-full h-full bg-surface-100 dark:bg-surface-700 rounded flex items-center justify-center">
                <Icon name="BarChart3" size={12} className="text-text-secondary" />
              </div>
            )}
          </div>

          {/* Benchmark */}
          {benchmark && (
            <div className="text-right rtl:text-left">
              <div className="text-xs text-text-secondary mb-0.5">Target</div>
              <div className="text-sm font-medium text-text-primary">
                {formatValue(benchmark)}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SalesKPICard;