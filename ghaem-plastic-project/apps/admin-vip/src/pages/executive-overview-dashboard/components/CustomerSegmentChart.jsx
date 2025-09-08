import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const CustomerSegmentChart = ({ data = [] }) => {
  const COLORS = [
    'var(--color-primary)',
    'var(--color-accent)',
    'var(--color-warning)',
    'var(--color-success)',
    'var(--color-secondary)'
  ];

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      return (
        <div className="bg-surface border border-border rounded-lg p-3 shadow-lg">
          <p className="text-text-primary font-medium mb-1">{data.name}</p>
          <div className="space-y-1">
            <div className="flex items-center justify-between space-x-4">
              <span className="text-text-secondary text-sm">Customers:</span>
              <span className="text-text-primary font-medium">
                {new Intl.NumberFormat('fa-IR').format(data.value)}
              </span>
            </div>
            <div className="flex items-center justify-between space-x-4">
              <span className="text-text-secondary text-sm">Percentage:</span>
              <span className="text-text-primary font-medium">
                {data.payload.percentage}%
              </span>
            </div>
            <div className="flex items-center justify-between space-x-4">
              <span className="text-text-secondary text-sm">Revenue:</span>
              <span className="text-text-primary font-medium">
                {new Intl.NumberFormat('fa-IR', {
                  style: 'currency',
                  currency: 'IRR',
                  notation: 'compact'
                }).format(data.payload.revenue)}
              </span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  const CustomLegend = ({ payload }) => {
    return (
      <div className="flex flex-col space-y-2 mt-4">
        {payload.map((entry, index) => (
          <div key={index} className="flex items-center justify-between">
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <div 
                className="w-3 h-3 rounded-full" 
                style={{ backgroundColor: entry.color }}
              ></div>
              <span className="text-sm text-text-secondary">{entry.value}</span>
            </div>
            <span className="text-sm font-medium text-text-primary">
              {entry.payload.percentage}%
            </span>
          </div>
        ))}
      </div>
    );
  };

  const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
    if (percent < 0.05) return null; // Don't show labels for segments less than 5%
    
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
      <text 
        x={x} 
        y={y} 
        fill="white" 
        textAnchor={x > cx ? 'start' : 'end'} 
        dominantBaseline="central"
        fontSize={12}
        fontWeight="bold"
      >
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-text-primary mb-1">Customer Segments</h3>
          <p className="text-text-secondary text-sm">Customer distribution by segment</p>
        </div>
        <button className="text-accent hover:text-accent-400 text-sm transition-colors">
          Analyze
        </button>
      </div>

      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={renderCustomizedLabel}
              outerRadius={80}
              fill="#8884d8"
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <CustomLegend payload={data.map((item, index) => ({
        value: item.name,
        color: COLORS[index % COLORS.length],
        payload: item
      }))} />

      <div className="mt-6 pt-4 border-t border-border">
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center">
            <div className="text-lg font-bold text-text-primary">
              {new Intl.NumberFormat('fa-IR').format(
                data.reduce((sum, segment) => sum + segment.value, 0)
              )}
            </div>
            <div className="text-sm text-text-secondary">Total Customers</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-bold text-text-primary">
              {new Intl.NumberFormat('fa-IR', {
                style: 'currency',
                currency: 'IRR',
                notation: 'compact'
              }).format(
                data.reduce((sum, segment) => sum + segment.revenue, 0)
              )}
            </div>
            <div className="text-sm text-text-secondary">Total Revenue</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerSegmentChart;