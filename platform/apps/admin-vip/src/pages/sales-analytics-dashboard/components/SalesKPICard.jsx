import React from 'react';
import Icon from '../../../components/AppIcon';

const SalesKPICard = ({ title, value, change, changeType, icon, sparklineData, benchmark, unit = "" }) => {
  const formatValue = (val) => {
    if (unit === 'currency') {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'IRR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      }).format(val);
    }
    if (unit === 'percentage') {
      return `${val}%`;
    }
    return new Intl.NumberFormat('en-US').format(val);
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
    <div className="bg-white rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow duration-200 border border-slate-200">
      <div className="flex items-start justify-between mb-6">
        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center">
            <Icon name={icon} size={22} color="#1e40af" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-600 mb-1">{title}</h3>
            <div className="text-2xl font-bold text-slate-900">
              {formatValue(value)}
            </div>
          </div>
        </div>
        
        {/* Sparkline */}
        <div className="w-20 h-10">
          {sparklineData && sparklineData.length > 0 ? (
            <svg width="80" height="40" className="ml-auto">
              <defs>
                <linearGradient id={`gradient-${title}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.6"/>
                  <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.1"/>
                </linearGradient>
                <filter id={`shadow-${title}`}>
                  <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#1e40af" floodOpacity="0.6"/>
                </filter>
              </defs>
              <path
                d={`M 0 ${40 - sparklineData[0] * 30} ${sparklineData.map((v, i) => `L ${(i / (sparklineData.length - 1)) * 80} ${40 - v * 30}`).join(' ')} L 80 40 L 0 40 Z`}
                fill={`url(#gradient-${title})`}
              />
              <polyline
                points={sparklineData.map((v, i) => `${(i / (sparklineData.length - 1)) * 80},${40 - v * 30}`).join(' ')}
                fill="none"
                stroke="#1e40af"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter={`url(#shadow-${title})`}
              />
            </svg>
          ) : (
            <div className="w-20 h-10 bg-slate-100 rounded flex items-center justify-center">
              <Icon name="BarChart3" size={16} color="#94a3b8" />
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-slate-100">
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <Icon 
            name={getChangeIcon()} 
            size={16} 
            color={changeType === 'positive' ? '#22c55e' : changeType === 'negative' ? '#ef4444' : '#64748b'} 
          />
          <span className={`text-sm font-semibold ${getChangeColor()}`}>
            {Math.abs(change)}%
          </span>
          <span className="text-xs text-slate-500">از ماه قبل</span>
        </div>
        
        {benchmark && (
          <div className="text-xs text-slate-500 font-medium">
            هدف: {formatValue(benchmark)}
          </div>
        )}
      </div>
    </div>
  );
};

export default SalesKPICard;