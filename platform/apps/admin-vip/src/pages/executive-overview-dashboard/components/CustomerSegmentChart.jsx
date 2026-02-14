import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const CustomerSegmentChart = ({ data = [] }) => {
  if (!data || data.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-6 shadow-sm">
        <div className="text-center text-slate-500 dark:text-slate-400 py-8">
          <p>No customer segment data available</p>
        </div>
      </div>
    );
  }

  const COLORS = [
    '#3b82f6', // blue-500
    '#8b5cf6', // violet-500
    '#f59e0b', // amber-500
    '#10b981', // emerald-500
    '#6b7280'  // gray-500
  ];

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      return (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3 shadow-lg">
          <p className="text-slate-900 dark:text-slate-100 font-medium mb-1">{data.name}</p>
          <div className="space-y-1">
            <div className="flex items-center justify-between space-x-4">
              <span className="text-slate-600 dark:text-slate-400 text-sm">Customers:</span>
              <span className="text-slate-900 dark:text-slate-100 font-medium">
                {new Intl.NumberFormat('en-US').format(data.value)}
              </span>
            </div>
            <div className="flex items-center justify-between space-x-4">
              <span className="text-slate-600 dark:text-slate-400 text-sm">Percentage:</span>
              <span className="text-slate-900 dark:text-slate-100 font-medium">
                {data.payload.percentage}%
              </span>
            </div>
            <div className="flex items-center justify-between space-x-4">
              <span className="text-slate-600 dark:text-slate-400 text-sm">Revenue:</span>
              <span className="text-slate-900 dark:text-slate-100 font-medium">
                {new Intl.NumberFormat('en-US', {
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
            <div className="flex items-center space-x-2">
              <div 
                className="w-3 h-3 rounded-full" 
                style={{ backgroundColor: entry.color }}
              ></div>
              <span className="text-sm text-slate-600 dark:text-slate-400">{entry.value}</span>
            </div>
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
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
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-6 shadow-sm">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1">Customer Segments</h3>
          <p className="text-slate-600 dark:text-slate-400 text-sm">Customer distribution by segment</p>
        </div>
        <button className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 text-sm transition-colors">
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

      <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-700">
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center">
            <div className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {new Intl.NumberFormat('en-US').format(
                data.reduce((sum, segment) => sum + segment.value, 0)
              )}
            </div>
            <div className="text-sm text-slate-600 dark:text-slate-400">Total Customers</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'IRR',
                notation: 'compact'
              }).format(
                data.reduce((sum, segment) => sum + segment.revenue, 0)
              )}
            </div>
            <div className="text-sm text-slate-600 dark:text-slate-400">Total Revenue</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerSegmentChart;