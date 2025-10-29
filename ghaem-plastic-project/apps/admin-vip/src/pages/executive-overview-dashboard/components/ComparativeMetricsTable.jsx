import React from 'react';
import Icon from '../../../components/AppIcon';

const ComparativeMetricsTable = ({ data = [], currency = 'IRR' }) => {
  const formatValue = (value, type) => {
    if (type === 'currency') {
      if (currency === 'IRR') {
        return new Intl.NumberFormat('fa-IR', {
          style: 'currency',
          currency: 'IRR',
          minimumFractionDigits: 0,
          maximumFractionDigits: 0,
          notation: 'compact'
        }).format(value);
      } else {
        return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: 0,
          maximumFractionDigits: 0,
          notation: 'compact'
        }).format(value);
      }
    } else if (type === 'percentage') {
      return `${value}%`;
    } else if (type === 'number') {
      return new Intl.NumberFormat('fa-IR').format(value);
    }
    return value;
  };

  const getChangeIcon = (change) => {
    if (change > 0) return 'TrendingUp';
    if (change < 0) return 'TrendingDown';
    return 'Minus';
  };

  const getChangeColor = (change) => {
    if (change > 0) return 'text-success';
    if (change < 0) return 'text-error';
    return 'text-text-secondary';
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-text-primary mb-1">Comparative Metrics</h3>
          <p className="text-text-secondary text-sm">Current vs previous period performance</p>
        </div>
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <button className="text-accent hover:text-accent-400 text-sm transition-colors">
            Export PDF
          </button>
          <Icon name="Download" size={16} color="var(--color-accent)" />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left py-3 px-4 text-sm font-medium text-text-secondary">
                Business Area
              </th>
              <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">
                Current Period
              </th>
              <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">
                Previous Period
              </th>
              <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">
                Change
              </th>
              <th className="text-center py-3 px-4 text-sm font-medium text-text-secondary">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((row, index) => (
              <tr 
                key={row.id} 
                className={`border-b border-border hover:bg-slate-50 transition-colors ${
                  index % 2 === 0 ? 'bg-slate-900/5' : 'bg-white'
                }`}
              >
                <td className="py-4 px-4">
                  <div className="flex items-center space-x-3 rtl:space-x-reverse">
                    <div className="w-8 h-8 bg-primary-100 rounded-lg flex items-center justify-center">
                      <Icon name={row.icon} size={16} color="var(--color-primary)" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-text-primary">{row.area}</div>
                      <div className="text-xs text-text-muted">{row.description}</div>
                    </div>
                  </div>
                </td>
                <td className="py-4 px-4 text-right">
                  <div className="text-sm font-medium text-text-primary">
                    {formatValue(row.current, row.type)}
                  </div>
                </td>
                <td className="py-4 px-4 text-right">
                  <div className="text-sm text-text-secondary">
                    {formatValue(row.previous, row.type)}
                  </div>
                </td>
                <td className="py-4 px-4 text-right">
                  <div className={`flex items-center justify-end space-x-1 rtl:space-x-reverse ${getChangeColor(row.change)}`}>
                    <Icon name={getChangeIcon(row.change)} size={14} />
                    <span className="text-sm font-medium">
                      {Math.abs(row.change)}%
                    </span>
                  </div>
                </td>
                <td className="py-4 px-4 text-center">
                  <div className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold ${
                    row.status === 'excellent' ? 'bg-green-100 text-green-700 border border-green-300' :
                    row.status === 'good' ? 'bg-blue-100 text-blue-700 border border-blue-300' :
                    row.status === 'warning'? 'bg-amber-100 text-amber-700 border border-amber-300' : 'bg-red-100 text-red-700 border border-red-300'
                  }`}>
                    {row.status === 'excellent' && <Icon name="CheckCircle" size={12} className="mr-1" />}
                    {row.status === 'good' && <Icon name="TrendingUp" size={12} className="mr-1" />}
                    {row.status === 'warning' && <Icon name="AlertTriangle" size={12} className="mr-1" />}
                    {row.status === 'critical' && <Icon name="AlertCircle" size={12} className="mr-1" />}
                    {row.status === 'excellent' ? 'عالی' :
                     row.status === 'good' ? 'خوب' :
                     row.status === 'warning' ? 'هشدار' : 'بحرانی'}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 pt-4 border-t border-border">
        <div className="flex items-center justify-between text-sm">
          <div className="text-text-secondary">
            Showing {data.length} business areas
          </div>
          <div className="flex items-center space-x-4 rtl:space-x-reverse">
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <div className="w-3 h-3 bg-success rounded-full"></div>
              <span className="text-text-muted">Excellent</span>
            </div>
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <div className="w-3 h-3 bg-accent rounded-full"></div>
              <span className="text-text-muted">Good</span>
            </div>
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <div className="w-3 h-3 bg-warning rounded-full"></div>
              <span className="text-text-muted">Warning</span>
            </div>
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <div className="w-3 h-3 bg-error rounded-full"></div>
              <span className="text-text-muted">Critical</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ComparativeMetricsTable;