import React from 'react';
import { TrendingUp, TrendingDown, Minus, Download, CheckCircle, AlertTriangle, AlertCircle } from 'lucide-react';

const ComparativeMetricsTable = ({ data = [], currency = 'IRR' }) => {
  const formatValue = (value, type) => {
    if (type === 'currency') {
      if (currency === 'IRR') {
        return new Intl.NumberFormat('en-US', {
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
      return new Intl.NumberFormat('en-US').format(value);
    }
    return value;
  };

  const getChangeIcon = (change) => {
    if (change > 0) return TrendingUp;
    if (change < 0) return TrendingDown;
    return Minus;
  };

  const getChangeColor = (change) => {
    if (change > 0) return 'text-green-600 dark:text-green-400';
    if (change < 0) return 'text-red-600 dark:text-red-400';
    return 'text-text-secondary';
  };

  return (
    <div className="bg-surface border border-border rounded-lg p-6 shadow-sm transition-colors duration-300">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-text-primary mb-1">Comparative Metrics</h3>
          <p className="text-text-secondary text-sm">Current vs previous period performance</p>
        </div>
        <div className="flex items-center space-x-2">
          <button className="text-blue-600 hover:text-blue-700 text-sm transition-colors">
            Export PDF
          </button>
          <Download size={16} className="text-blue-600" />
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
            {data.map((row, index) => {
              const ChangeIcon = getChangeIcon(row.change);
              // Ensure we have a unique key, fallback to index if id is missing
              const rowKey = row.id || row.metric || index;

              return (
                <tr
                  key={rowKey}
                  className={`border-b border-border hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors ${index % 2 === 0 ? 'bg-slate-50/50 dark:bg-slate-800/30' : 'bg-surface'
                    }`}
                >
                  <td className="py-4 px-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                        <ChangeIcon size={16} className="text-blue-600" />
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
                    <div className={`flex items-center justify-end space-x-1 ${getChangeColor(row.change)}`}>
                      <ChangeIcon size={14} />
                      <span className="text-sm font-medium">
                        {Math.abs(row.change)}%
                      </span>
                    </div>
                  </td>
                  <td className="py-4 px-4 text-center">
                    <div className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold ${row.status === 'excellent' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border border-green-300 dark:border-green-800' :
                        row.status === 'good' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border border-blue-300 dark:border-blue-800' :
                          row.status === 'warning' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800' : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border border-red-300 dark:border-red-800'
                      }`}>
                      {row.status === 'excellent' && <CheckCircle size={12} className="mr-1" />}
                      {row.status === 'good' && <TrendingUp size={12} className="mr-1" />}
                      {row.status === 'warning' && <AlertTriangle size={12} className="mr-1" />}
                      {row.status === 'critical' && <AlertCircle size={12} className="mr-1" />}
                      {row.status === 'excellent' ? 'Excellent' :
                        row.status === 'good' ? 'Good' :
                          row.status === 'warning' ? 'Warning' : 'Critical'}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-6 pt-4 border-t border-border">
        <div className="flex items-center justify-between text-sm">
          <div className="text-text-secondary">
            Showing {data.length} business areas
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <span className="text-text-muted">Excellent</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
              <span className="text-text-muted">Good</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-amber-500 rounded-full"></div>
              <span className="text-text-muted">Warning</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-red-500 rounded-full"></div>
              <span className="text-text-muted">Critical</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ComparativeMetricsTable;