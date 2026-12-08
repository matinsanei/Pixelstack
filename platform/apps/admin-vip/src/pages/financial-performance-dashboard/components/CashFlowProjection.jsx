import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import Icon from '../../../components/AppIcon';

const CashFlowProjection = ({ data = [], currency = 'IRR' }) => {
  const formatCurrency = (value) => {
    if (currency === 'IRR') {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'IRR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
        notation: 'compact'
      }).format(value);
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      notation: 'compact'
    }).format(value);
  };

  // Ensure that data is an array
  const safeData = Array.isArray(data) ? data : [];

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-surface border border-border rounded-lg p-4 shadow-lg">
          <p className="text-text-primary font-medium mb-2">{label}</p>
          {payload.map((entry, index) => (
            <div key={index} className="flex items-center space-x-2 rtl:space-x-reverse mb-1">
              <div 
                className="w-3 h-3 rounded-full" 
                style={{ backgroundColor: entry.color }}
              ></div>
              <span className="text-text-secondary text-sm">{entry.dataKey === 'inflow' ? 'Inflow' : 'Outflow'}:</span>
              <span className="text-text-primary font-medium font-data">
                {formatCurrency(entry.value)}
              </span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  const currentBalance = safeData[safeData.length - 1]?.balance || 0;
  const projectedChange = safeData[safeData.length - 1]?.balance - safeData[0]?.balance || 0;
  const changePercentage = safeData[0]?.balance ? ((projectedChange / safeData[0]?.balance) * 100).toFixed(1) : 0;

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
            <Icon name="TrendingUp" size={20} color="var(--color-primary)" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-text-primary">Cash Flow Projection</h3>
            <p className="text-sm text-text-secondary">Next 3 months</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-surface-700 p-4 rounded-lg">
          <div className="flex items-center space-x-2 rtl:space-x-reverse mb-2">
            <Icon name="ArrowUp" size={16} color="var(--color-success)" />
            <span className="text-sm text-text-secondary">Projected inflow</span>
          </div>
          <p className="text-lg font-bold text-success font-data">
            {formatCurrency(safeData.reduce((sum, item) => sum + item.inflow, 0))}
          </p>
        </div>
        <div className="bg-surface-700 p-4 rounded-lg">
          <div className="flex items-center space-x-2 rtl:space-x-reverse mb-2">
            <Icon name="ArrowDown" size={16} color="var(--color-error)" />
            <span className="text-sm text-text-secondary">Projected outflow</span>
          </div>
          <p className="text-lg font-bold text-error font-data">
            {formatCurrency(safeData.reduce((sum, item) => sum + item.outflow, 0))}
          </p>
        </div>
      </div>

      <div className="h-64 mb-6">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={safeData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="inflowGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-success)" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="var(--color-success)" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="outflowGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-error)" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="var(--color-error)" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis 
              dataKey="month" 
              stroke="var(--color-text-secondary)"
              fontSize={12}
            />
            <YAxis 
              stroke="var(--color-text-secondary)"
              fontSize={12}
              tickFormatter={formatCurrency}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="inflow"
              stackId="1"
              stroke="var(--color-success)"
              fill="url(#inflowGradient)"
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="outflow"
              stackId="2"
              stroke="var(--color-error)"
              fill="url(#outflowGradient)"
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-surface-700 p-4 rounded-lg">
        <div className="flex items-center justify-between">
          <span className="text-sm text-text-secondary">موجودی پیش‌بینی شده</span>
          <div className="text-right">
            <p className="text-lg font-bold text-text-primary font-data">
              {formatCurrency(currentBalance)}
            </p>
            <p className={`text-sm font-medium ${projectedChange >= 0 ? 'text-success' : 'text-error'}`}>
              {projectedChange >= 0 ? '+' : ''}{changePercentage}%
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CashFlowProjection;