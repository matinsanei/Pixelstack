import React from 'react';
import { TrendingUp } from 'lucide-react';

const TopProductsChart = ({ data = [] }) => {
  const formatCurrency = (value) => {
    if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
    return value.toLocaleString('en-US');
  };

  if (!data || data.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
        <div className="text-center text-slate-500 dark:text-slate-400 py-8">
          <p>No product data available</p>
        </div>
      </div>
    );
  }

  const maxSales = Math.max(...data.map(p => p.sales || 0));

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1">Top Products</h3>
          <p className="text-slate-600 dark:text-slate-400 text-sm">Best performing products by revenue</p>
        </div>
        <button className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 text-sm font-semibold transition-colors px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg">
          View All
        </button>
      </div>

      {/* Custom Bar Chart */}
      <div className="space-y-4 mb-6">
        {data.slice(0, 5).map((product, index) => {
          const percentage = maxSales > 0 ? (product.sales / maxSales) * 100 : 0;
          const colors = [
            'bg-gradient-to-r from-blue-500 to-blue-600',
            'bg-gradient-to-r from-violet-500 to-violet-600',
            'bg-gradient-to-r from-emerald-500 to-emerald-600',
            'bg-gradient-to-r from-amber-500 to-amber-600',
            'bg-gradient-to-r from-rose-500 to-rose-600'
          ];
          
          return (
            <div key={product.id || index} className="group">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{product.name}</span>
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{formatCurrency(product.sales)}</span>
              </div>
              <div className="relative h-8 bg-slate-100 dark:bg-slate-700 rounded-lg overflow-hidden">
                <div
                  className={`absolute inset-y-0 left-0 ${colors[index % colors.length]} rounded-lg transition-all duration-500 ease-out group-hover:opacity-90 shadow-sm`}
                  style={{ width: `${Math.max(percentage, 5)}%` }}
                >
                  <div className="flex items-center justify-end h-full pr-3">
                    {percentage > 20 && (
                      <span className="text-white text-xs font-semibold">{percentage.toFixed(0)}%</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Top 3 List */}
      <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
        <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">Top Performers</h4>
        <div className="space-y-3">
          {data.slice(0, 3).map((product, index) => {
            const badges = [
              'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700',
              'bg-violet-100 dark:bg-violet-900 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-700',
              'bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-700'
            ];
            
            return (
              <div key={product.id || index} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors">
                <div className="flex items-center space-x-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center border ${badges[index]}`}>
                    <span className="font-bold text-sm">{index + 1}</span>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{product.name}</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{product.category}</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {formatCurrency(product.sales)}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <TrendingUp size={10} className="text-emerald-600 dark:text-emerald-400" />
                    {new Intl.NumberFormat('en-US').format(product.units)} units
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default TopProductsChart;