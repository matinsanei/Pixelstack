import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';

const CohortAnalysis = ({ cohortData = [] }) => {
  const [selectedMetric, setSelectedMetric] = useState('retention');
  const [selectedPeriod, setSelectedPeriod] = useState('monthly');

  const metrics = [
    { key: 'retention', label: 'نرخ حفظ مشتری', icon: 'Users', suffix: '%' },
    { key: 'revenue', label: 'درآمد هر گروه', icon: 'DollarSign', suffix: ' تومان' },
    { key: 'orders', label: 'سفارش هر مشتری', icon: 'ShoppingCart', suffix: '' }
  ];

  const periods = [
    { key: 'monthly', label: 'Monthly' },
    { key: 'weekly', label: 'هفتگی' }
  ];

  const getIntensityColor = (value, max, min) => {
    const normalized = (value - min) / (max - min);
    if (normalized >= 0.8) return 'bg-success text-white';
    if (normalized >= 0.6) return 'bg-accent text-white';
    if (normalized >= 0.4) return 'bg-warning text-black';
    if (normalized >= 0.2) return 'bg-primary text-white';
    return 'bg-surface-700 text-text-secondary';
  };

  // Transform API data to component format
  const transformCohortData = (data) => {
    if (!Array.isArray(data) || data.length === 0) {
      return {
        cohorts: [],
        periods: [],
        data: [[]]
      };
    }

    const cohorts = data.map((item, index) => ({
      name: item.month,
      size: item.newCustomers || 0
    }));
    const periods = ['ماه ۱', 'ماه ۲', 'ماه ۳', 'ماه ۴', 'ماه ۵', 'ماه ۶'];

    // For retention, use the retention rates
    const retentionData = data.map(item => [
      item.month1Retention || 0,
      item.month2Retention || 0,
      item.month3Retention || 0,
      item.month4Retention || 0,
      item.month5Retention || 0,
      item.month6Retention || 0
    ]);

    return {
      cohorts,
      periods,
      data: retentionData
    };
  };

  const currentData = transformCohortData(cohortData);
  const allValues = currentData.data.flat().filter(val => val !== null && val !== undefined && val > 0);
  const maxValue = allValues.length > 0 ? Math.max(...allValues) : 100;
  const minValue = allValues.length > 0 ? Math.min(...allValues) : 0;

  const formatValue = (value) => {
    if (value === null || value === 0) return '-';
    return `${value.toFixed(1)}${metrics.find(m => m.key === selectedMetric)?.suffix || ''}`;
  };

  return (
    <div className="card p-8">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6 space-y-4 lg:space-y-0">
        <h3 className="text-lg font-semibold text-text-primary font-heading">Cohort Analysis</h3>
        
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

          {/* Period Selector */}
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="Calendar" size={16} color="#A0AEC0" />
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {periods.map(period => (
                <option key={period.key} value={period.key}>{period.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Cohort Table */}
      <div className="overflow-x-auto">
        <div className="min-w-full">
          {/* Header */}
          <div className="flex mb-2">
            <div className="w-32 text-sm font-medium text-text-secondary">Cohort</div>
            <div className="w-20 text-sm font-medium text-text-secondary text-center">Size</div>
            {currentData.periods.map((period, index) => (
              <div key={period} className="w-16 text-xs text-text-muted text-center">
                {period}
              </div>
            ))}
          </div>

          {/* Cohort Rows */}
          {currentData.cohorts.map((cohort, cohortIndex) => (
            <div key={cohort.name} className="flex items-center mb-1">
              <div className="w-32 text-sm text-text-primary font-medium">
                {cohort.name}
              </div>
              <div className="w-20 text-sm text-text-secondary text-center">
                {cohort.size.toLocaleString()}
              </div>
              {currentData.data[cohortIndex].map((value, periodIndex) => (
                <div
                  key={`${cohort.name}-${periodIndex}`}
                  className={`
                    w-16 h-8 mx-px rounded-sm flex items-center justify-center text-xs font-medium
                    cursor-pointer transition-all duration-200 hover:scale-110 relative group
                    ${getIntensityColor(value, maxValue, minValue)}
                  `}
                  title={`${cohort.name} - ${currentData.periods[periodIndex]}: ${formatValue(value)}`}
                >
                  {value !== null && value > 0 && (
                    <span className="truncate px-1">
                      {selectedMetric === 'retention' ? `${value.toFixed(1)}%` : 
                       selectedMetric === 'revenue' ? `${(value / 1000).toFixed(0)}K` : 
                       value.toFixed(1)}
                    </span>
                  )}
                  
                  {/* Tooltip */}
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-background border border-border rounded text-xs text-text-primary opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-20 whitespace-nowrap">
                    {cohort.name}<br />
                    {currentData.periods[periodIndex]}: {formatValue(value)}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Legend and Stats */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mt-6 pt-4 border-t border-border space-y-4 lg:space-y-0">
        <div className="flex items-center space-x-4 rtl:space-x-reverse">
          <span className="text-sm text-text-secondary">Low</span>
          <div className="flex items-center space-x-1 rtl:space-x-reverse">
            <div className="w-3 h-3 bg-surface-700 rounded-sm"></div>
            <div className="w-3 h-3 bg-primary rounded-sm"></div>
            <div className="w-3 h-3 bg-warning rounded-sm"></div>
            <div className="w-3 h-3 bg-accent rounded-sm"></div>
            <div className="w-3 h-3 bg-success rounded-sm"></div>
          </div>
          <span className="text-sm text-text-secondary">High</span>
        </div>

        <div className="flex items-center space-x-6 rtl:space-x-reverse text-sm">
          <div className="text-text-secondary">
            Avg: <span className="text-text-primary font-medium">
              {formatValue(Math.round(allValues.reduce((a, b) => a + b, 0) / allValues.length))}
            </span>
          </div>
          <div className="text-text-secondary">
            Best: <span className="text-success font-medium">{formatValue(maxValue)}</span>
          </div>
        </div>
      </div>

      {/* Insights */}
      <div className="mt-4 p-4 bg-surface-700 rounded-lg">
        <h4 className="text-sm font-semibold text-text-primary mb-3">Cohort Insights</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="space-y-2">
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <Icon name="TrendingUp" size={16} color="#48BB78" />
              <span className="text-text-secondary">
                Best performing cohort: <span className="text-success font-medium">March 2024</span>
              </span>
            </div>
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <Icon name="Users" size={16} color="#0066CC" />
              <span className="text-text-secondary">
                Largest cohort: <span className="text-primary font-medium">January 2024 (2,450 customers)</span>
              </span>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <Icon name="Clock" size={16} color="#ED8936" />
              <span className="text-text-secondary">
                Avg. retention at 6 months: <span className="text-warning font-medium">42%</span>
              </span>
            </div>
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <Icon name="Target" size={16} color="#00D4AA" />
              <span className="text-text-secondary">
                12-month retention goal: <span className="text-accent font-medium">25%</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CohortAnalysis;