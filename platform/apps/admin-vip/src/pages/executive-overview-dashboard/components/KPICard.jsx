import React from 'react';
import { TrendingUp, TrendingDown, Minus, DollarSign, Users, Package, TrendingUp as ChartIcon, Star, ShoppingCart, Target } from 'lucide-react';

const KPICard = ({ title, value, change, changeType, icon, currency = '', suffix = '', trend = [] }) => {
  const formatValue = (val) => {
    if (currency === 'IRR') {
      if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}B`;
      if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
      return val.toLocaleString('en-US');
    } else if (currency === 'USD') {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      }).format(val);
    } else if (typeof val === 'number') {
      return val.toLocaleString('en-US');
    }
    return val;
  };

  const getChangeColor = () => {
    if (changeType === 'positive') return 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30';
    if (changeType === 'negative') return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30';
    return 'text-text-secondary bg-background';
  };

  const getChangeIcon = () => {
    if (changeType === 'positive') return TrendingUp;
    if (changeType === 'negative') return TrendingDown;
    return Minus;
  };

  const getTrendGradient = () => {
    if (changeType === 'positive') return 'from-emerald-400 to-emerald-500';
    if (changeType === 'negative') return 'from-rose-400 to-rose-500';
    return 'from-blue-400 to-blue-500';
  };

  const getIconComponent = () => {
    const iconMap = {
      'DollarSign': DollarSign,
      'Users': Users,
      'Package': Package,
      'ShoppingCart': ShoppingCart,
      'Star': Star,
      'TrendingUp': ChartIcon,
      'Target': Target
    };
    return iconMap[icon] || DollarSign;
  };

  const getIconColor = () => {
    if (changeType === 'positive') return 'text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/50';
    if (changeType === 'negative') return 'text-rose-600 dark:text-rose-400 bg-rose-100 dark:bg-rose-900/50';
    return 'text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/50';
  };

  const ChangeIcon = getChangeIcon();
  const IconComponent = getIconComponent();

  return (
    <div className="group bg-surface rounded-xl border border-slate-200 dark:border-slate-700 p-5 hover:shadow-lg hover:border-slate-300 dark:hover:border-slate-600 transition-all duration-300 h-full flex flex-col">
      {/* Header with icon */}
      <div className="flex items-center gap-3 mb-4">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${getIconColor()} transition-colors duration-300`}>
          <IconComponent size={20} strokeWidth={2.5} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-text-secondary leading-tight">{title}</h3>
        </div>
      </div>

      {/* Value */}
      <div className="mb-3">
        <div className="text-2xl font-bold text-text-primary tracking-tight leading-none mb-3">
          {formatValue(value)}{suffix}
        </div>

        {/* Change indicator - compact single line */}
        <div className="flex items-center gap-2">
          <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold ${getChangeColor()}`}>
            <ChangeIcon size={11} strokeWidth={3} />
            <span>{Math.abs(change)}%</span>
          </div>
          <span className="text-[11px] text-text-muted font-medium whitespace-nowrap">vs last period</span>
        </div>
      </div>

      {/* Trend chart */}
      {Array.isArray(trend) && trend.length > 0 && (
        <div className="h-12 flex items-end gap-1 mt-auto">
          {trend.slice(-15).map((point, index) => {
            const maxValue = Math.max(...trend);
            const minValue = Math.min(...trend);
            const range = maxValue - minValue;
            const height = range > 0 ? Math.max(((point - minValue) / range) * 100, 10) : 10;
            return (
              <div
                key={index}
                className={`flex-1 bg-gradient-to-t ${getTrendGradient()} rounded-t-sm hover:opacity-80 transition-all duration-200 shadow-sm`}
                style={{
                  height: `${height}%`,
                  minHeight: '6px'
                }}
              ></div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default KPICard;