import React, { useState } from 'react';
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Brush } from 'recharts';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const RevenueChart = ({ data, onDrillDown, selectedSegment }) => {
  const [brushRange, setBrushRange] = useState(null);
  const [chartType, setChartType] = useState('combined');

  // Ensure data is valid and has required fields
  const processedData = React.useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) {
      return [];
    }
    
    return data.map(item => ({
      ...item,
      revenue: Number(item.revenue) || 0,
      conversionRate: Number(item.conversionRate) || 0,
      period: item.period || item.date || item.month || 'Unknown'
    }));
  }, [data]);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'IRR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
      notation: 'compact'
    }).format(value);
  };

  const formatPercentage = (value) => {
    return `${value}%`;
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-surface border border-border rounded-lg p-4 shadow-lg">
          <p className="text-text-primary font-medium mb-2">{label}</p>
          {payload.map((entry, index) => (
            <div key={index} className="flex items-center justify-between space-x-4 rtl:space-x-reverse">
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: entry.color }}
                ></div>
                <span className="text-text-secondary text-sm">{entry.name}</span>
              </div>
              <span className="text-text-primary font-medium">
                {entry.dataKey === 'conversionRate' ? formatPercentage(entry.value) : formatCurrency(entry.value)}
              </span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  const handleBarClick = (data) => {
    if (onDrillDown) {
      onDrillDown(data);
    }
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-text-primary">Revenue and Conversion Analysis</h3>
          <p className="text-text-secondary text-sm mt-1">
            {selectedSegment ? `Selected segment: ${selectedSegment}` : 'Sales Overview'}
          </p>
        </div>
        
        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <div className="flex items-center space-x-2 rtl:space-x-reverse bg-surface-50 dark:bg-surface-700 rounded-lg p-1">
            <Button
              variant={chartType === 'combined' ? 'primary' : 'ghost'}
              onClick={() => setChartType('combined')}
              className="px-3 py-1 text-xs"
            >
              ترکیبی
            </Button>
            <Button
              variant={chartType === 'revenue' ? 'primary' : 'ghost'}
              onClick={() => setChartType('revenue')}
              className="px-3 py-1 text-xs"
            >
              درآمد
            </Button>
            <Button
              variant={chartType === 'conversion' ? 'primary' : 'ghost'}
              onClick={() => setChartType('conversion')}
              className="px-3 py-1 text-xs"
            >
              تبدیل
            </Button>
          </div>
          
          <Button variant="ghost" className="p-2">
            <Icon name="Download" size={16} />
          </Button>
          <Button variant="ghost" className="p-2">
            <Icon name="Maximize2" size={16} />
          </Button>
        </div>
      </div>

      <div className="h-96">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={processedData}
            margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
            onClick={handleBarClick}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis 
              dataKey="period" 
              stroke="var(--color-text-secondary)"
              fontSize={12}
            />
            <YAxis 
              yAxisId="revenue"
              orientation="right"
              stroke="var(--color-text-secondary)"
              fontSize={12}
              tickFormatter={formatCurrency}
            />
            {(chartType === 'combined' || chartType === 'conversion') && (
              <YAxis 
                yAxisId="conversion"
                orientation="left"
                stroke="var(--color-text-secondary)"
                fontSize={12}
                tickFormatter={formatPercentage}
              />
            )}
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            
            {(chartType === 'combined' || chartType === 'revenue') && (
              <Bar 
                yAxisId="revenue"
                dataKey="revenue" 
                name="درآمد"
                fill="var(--color-primary)"
                radius={[4, 4, 0, 0]}
                cursor="pointer"
              />
            )}
            
            {(chartType === 'combined' || chartType === 'conversion') && (
              <Line 
                yAxisId="conversion"
                type="monotone" 
                dataKey="conversionRate" 
                name="نرخ تبدیل"
                stroke="var(--color-success)"
                strokeWidth={3}
                dot={false}
                activeDot={{ r: 5, fill: 'var(--color-success)', stroke: 'var(--color-surface)', strokeWidth: 2 }}
                connectNulls={true}
                isAnimationActive={true}
              />
            )}
            
            <Brush 
              dataKey="period" 
              height={30} 
              stroke="var(--color-primary)"
              fill="var(--color-surface-50)"
              onChange={setBrushRange}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {brushRange && (
        <div className="mt-4 p-3 bg-surface-50 dark:bg-surface-700 rounded-lg">
          <div className="flex items-center justify-between text-sm">
            <span className="text-text-secondary">بازه انتخاب شده:</span>
            <span className="text-text-primary">
              {processedData[brushRange.startIndex]?.period} - {processedData[brushRange.endIndex]?.period}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default RevenueChart;