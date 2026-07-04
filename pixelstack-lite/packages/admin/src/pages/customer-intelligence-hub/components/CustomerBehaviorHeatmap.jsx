import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';

const CustomerBehaviorHeatmap = ({ heatmapData = {} }) => {
  const [selectedMetric, setSelectedMetric] = useState('purchases');
  const [selectedTimeframe, setSelectedTimeframe] = useState('week');

  const metrics = [
    { key: 'purchases', label: 'Purchases', icon: 'ShoppingCart' },
    { key: 'visits', label: 'Website Visits', icon: 'Eye' },
    { key: 'engagement', label: 'Engagement', icon: 'Activity' },
    { key: 'support', label: 'Support Tickets', icon: 'MessageCircle' }
  ];

  const timeframes = [
    { key: 'week', label: 'This Week' },
    { key: 'month', label: 'This Month' },
    { key: 'quarter', label: 'This Quarter' }
  ];

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hours = Array.from({ length: 24 }, (_, i) => i);

  const getIntensityColor = (value, max) => {
    const intensity = value / max;
    if (intensity >= 0.8) return 'bg-success';
    if (intensity >= 0.6) return 'bg-accent';
    if (intensity >= 0.4) return 'bg-warning';
    if (intensity >= 0.2) return 'bg-primary';
    return 'bg-surface-700';
  };

  // Transform heatmap data from API format [day, hour, value] to 2D grid
  const transformHeatmapData = (rawData) => {
    if (!Array.isArray(rawData) || rawData.length === 0) {
      return Array(7).fill().map(() => Array(24).fill(0));
    }

    // If data is already in 2D format, return as is
    if (Array.isArray(rawData[0]) && rawData[0].length === 24) {
      return rawData;
    }

    // Create empty 7x24 grid
    const grid = Array(7).fill().map(() => Array(24).fill(0));

    // Fill grid with data
    rawData.forEach(([day, hour, value]) => {
      if (day >= 0 && day < 7 && hour >= 0 && hour < 24) {
        grid[day][hour] = value || 0;
      }
    });

    return grid;
  };

  // Get and transform data based on selected timeframe and metric
  const timeframeData = heatmapData[selectedTimeframe] || {};
  const metricData = timeframeData[selectedMetric] || [];
  const currentData = transformHeatmapData(metricData);
  const flatData = currentData.flat();
  const maxValue = flatData.length > 0 ? Math.max(...flatData) : 1;

  return (
    <div className="card p-8 h-full flex flex-col">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6 space-y-4 lg:space-y-0">
        <h3 className="text-lg font-semibold text-text-primary font-heading">Customer Behavior Heatmap</h3>
        
        <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-4 rtl:space-x-reverse">
          {/* Metric Selector */}
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="BarChart3" size={16} color="#A0AEC0" />
            <select
              value={selectedMetric}
              onChange={(e) => setSelectedMetric(e.target.value)}
              className="bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {metrics.map(metric => (
                <option key={metric.key} value={metric.key}>{metric.label}</option>
              ))}
            </select>
          </div>

          {/* Timeframe Selector */}
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="Calendar" size={16} color="#A0AEC0" />
            <select
              value={selectedTimeframe}
              onChange={(e) => setSelectedTimeframe(e.target.value)}
              className="bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {timeframes.map(timeframe => (
                <option key={timeframe.key} value={timeframe.key}>{timeframe.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto">
        <div className="min-w-full">
          {/* Hour Labels */}
          <div className="flex mb-2">
            <div className="w-12"></div>
            {hours.map(hour => (
              <div key={hour} className="w-8 text-xs text-text-muted text-center">
                {hour.toString().padStart(2, '0')}
              </div>
            ))}
          </div>

          {/* Heatmap Rows */}
          {days.map((day, dayIndex) => (
            <div key={day} className="flex items-center mb-1">
              <div className="w-12 text-sm text-text-secondary font-medium">
                {day}
              </div>
              {hours.map(hour => {
                const value = currentData[dayIndex][hour];
                return (
                  <div
                    key={`${day}-${hour}`}
                    className={`
                      w-8 h-6 mx-px rounded-sm cursor-pointer transition-all duration-200
                      hover:scale-110 hover:z-10 relative group
                      ${getIntensityColor(value, maxValue)}
                    `}
                    title={`${day} ${hour}:00 - ${value} ${selectedMetric}`}
                  >
                    {/* Tooltip */}
                    <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-background border border-border rounded text-xs text-text-primary opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-20 whitespace-nowrap">
                      {day} {hour}:00<br />
                      {value} {selectedMetric}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
        <div className="flex items-center space-x-4 rtl:space-x-reverse">
          <span className="text-sm text-text-secondary">Less</span>
          <div className="flex items-center space-x-1 rtl:space-x-reverse">
            <div className="w-3 h-3 bg-surface-700 rounded-sm"></div>
            <div className="w-3 h-3 bg-primary rounded-sm"></div>
            <div className="w-3 h-3 bg-warning rounded-sm"></div>
            <div className="w-3 h-3 bg-accent rounded-sm"></div>
            <div className="w-3 h-3 bg-success rounded-sm"></div>
          </div>
          <span className="text-sm text-text-secondary">More</span>
        </div>

        <div className="text-sm text-text-secondary">
          Peak: <span className="text-text-primary font-medium">{maxValue} {selectedMetric}</span>
        </div>
      </div>

      {/* Insights */}
      <div className="mt-4 p-4 bg-surface-700 rounded-lg">
        <h4 className="text-sm font-semibold text-text-primary mb-2">Key Insights</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="TrendingUp" size={16} color="#48BB78" />
            <span className="text-text-secondary">Peak activity: Thursday 14:00-16:00</span>
          </div>
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="TrendingDown" size={16} color="#F56565" />
            <span className="text-text-secondary">Lowest activity: Sunday 02:00-06:00</span>
          </div>
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="Clock" size={16} color="#ED8936" />
            <span className="text-text-secondary">Business hours: 80% of total activity</span>
          </div>
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="Calendar" size={16} color="#0066CC" />
            <span className="text-text-secondary">Weekend activity: 15% lower than weekdays</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerBehaviorHeatmap;