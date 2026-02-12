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
    if (changeType === 'positive') return 'text-emerald-600 bg-emerald-50';
    if (changeType === 'negative') return 'text-red-600 bg-red-50';
    return 'text-slate-600 bg-slate-50';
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
    if (changeType === 'positive') return 'text-emerald-600 bg-emerald-100';
    if (changeType === 'negative') return 'text-rose-600 bg-rose-100';
    return 'text-blue-600 bg-blue-100';
  };

  const ChangeIcon = getChangeIcon();
  const IconComponent = getIconComponent();

  return (
    <div className="group bg-white rounded-xl border border-slate-200 p-5 hover:shadow-lg hover:border-slate-300 transition-all duration-300 h-full flex flex-col">
      {/* Header with icon */}
      <div className="flex items-center gap-3 mb-4">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${getIconColor()} transition-colors duration-300`}>
          <IconComponent size={20} strokeWidth={2.5} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-slate-700 leading-tight">{title}</h3>
        </div>
      </div>

      {/* Value */}
      <div className="mb-3">
        <div className="text-2xl font-bold text-slate-900 tracking-tight leading-none mb-3">
          {formatValue(value)}{suffix}
        </div>
        
        {/* Change indicator - compact single line */}
        <div className="flex items-center gap-2">
          <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold ${getChangeColor()}`}>
            <ChangeIcon size={11} strokeWidth={3} />
            <span>{Math.abs(change)}%</span>
          </div>
          <span className="text-[11px] text-slate-400 font-medium whitespace-nowrap">vs last period</span>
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