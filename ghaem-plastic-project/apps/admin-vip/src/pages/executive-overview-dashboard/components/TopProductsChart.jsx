import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const TopProductsChart = ({ data = [], currency = 'IRR' }) => {
  const formatCurrency = (value) => {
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
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-surface border border-border rounded-lg p-3 shadow-lg">
          <p className="text-text-primary font-medium mb-2">{label}</p>
          <div className="space-y-1">
            <div className="flex items-center justify-between space-x-4">
              <span className="text-text-secondary text-sm">Sales:</span>
              <span className="text-text-primary font-medium">
                {formatCurrency(payload[0]?.value || 0)}
              </span>
            </div>
            <div className="flex items-center justify-between space-x-4">
              <span className="text-text-secondary text-sm">Units:</span>
              <span className="text-text-primary font-medium">
                {new Intl.NumberFormat('fa-IR').format(payload[0]?.payload?.units || 0)}
              </span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-text-primary mb-1">Top Products</h3>
          <p className="text-text-secondary text-sm">Best performing products by revenue</p>
        </div>
        <button className="text-accent hover:text-accent-400 text-sm transition-colors">
          View All
        </button>
      </div>

      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
            layout="horizontal"
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis 
              type="number"
              stroke="var(--color-text-secondary)"
              fontSize={12}
              tickFormatter={formatCurrency}
            />
            <YAxis 
              type="category"
              dataKey="name"
              stroke="var(--color-text-secondary)"
              fontSize={12}
              width={80}
            />
            <Tooltip content={<CustomTooltip />} />
            <Bar 
              dataKey="sales" 
              fill="var(--color-primary)"
              radius={[0, 4, 4, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 space-y-3">
        {data.slice(0, 3).map((product, index) => (
          <div key={product.id} className="flex items-center justify-between p-3 bg-surface-700 rounded-lg">
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <div className="w-8 h-8 bg-primary-100 rounded-lg flex items-center justify-center">
                <span className="text-primary font-bold text-sm">{index + 1}</span>
              </div>
              <div>
                <h4 className="text-sm font-medium text-text-primary">{product.name}</h4>
                <p className="text-xs text-text-muted">{product.category}</p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-medium text-text-primary">
                {formatCurrency(product.sales)}
              </div>
              <div className="text-xs text-text-secondary">
                {new Intl.NumberFormat('fa-IR').format(product.units)} units
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TopProductsChart;