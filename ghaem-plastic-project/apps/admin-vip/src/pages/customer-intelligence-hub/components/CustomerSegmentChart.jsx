import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

const CustomerSegmentChart = ({ data = [] }) => {
  // Use fill colors from API data or fallback to default colors
  const COLORS = ['#0066CC', '#00D4AA', '#ED8936', '#F56565', '#48BB78', '#9F7AEA'];
  
  // Ensure data has the correct structure
  const chartData = data.map((item, index) => ({
    name: item.name,
    value: item.value,
    fill: item.fill || COLORS[index % COLORS.length]
  }));

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-surface border border-border rounded-lg p-3 shadow-lg">
          <p className="text-text-primary font-medium">{payload[0].name}</p>
          <p className="text-text-secondary">
            <span className="text-accent font-bold">{payload[0].value.toLocaleString()}</span> customers
          </p>
          <p className="text-text-muted text-sm">
            {((payload[0].value / chartData.reduce((sum, item) => sum + item.value, 0)) * 100).toFixed(1)}% of total
          </p>
        </div>
      );
    }
    return null;
  };

  const CustomLegend = ({ payload }) => {
    return (
      <div className="flex flex-wrap justify-center gap-4 mt-4">
        {payload.map((entry, index) => (
          <div key={index} className="flex items-center space-x-2 rtl:space-x-reverse">
            <div 
              className="w-3 h-3 rounded-full" 
              style={{ backgroundColor: entry.color }}
            ></div>
            <span className="text-sm text-text-secondary">{entry.value}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="card p-6">
      <h3 className="text-lg font-semibold text-text-primary mb-6 font-heading">Customer Segments</h3>
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={120}
              paddingAngle={2}
              dataKey="value"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <Legend content={<CustomLegend />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default CustomerSegmentChart;