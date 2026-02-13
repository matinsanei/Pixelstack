import React, { useState } from 'react';
import { FunnelChart, Funnel, Cell, ResponsiveContainer, Tooltip, LabelList } from 'recharts';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const SalesFunnelChart = ({ data, onStageClick }) => {
  const [selectedStage, setSelectedStage] = useState(null);
  const [viewMode, setViewMode] = useState('funnel');

  const colors = [
    '#3b82f6', // blue
    '#8b5cf6', // purple
    '#10b981', // green
    '#f59e0b', // yellow
    '#ef4444'  // red
  ];

  const formatNumber = (value) => {
    return new Intl.NumberFormat('en-US').format(value);
  };

  const calculateConversionRate = (current, previous) => {
    if (!previous) return 100;
    return ((current / previous) * 100).toFixed(1);
  };

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload;
      const index = item.index || 0;
      const previousValue = index > 0 ? data[index - 1]?.value : null;
      const conversionRate = calculateConversionRate(item.value, previousValue);
      
      return (
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg p-4 shadow-lg">
          <h4 className="text-gray-900 dark:text-white font-medium mb-2">{item.name}</h4>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-600 dark:text-gray-300">Count:</span>
              <span className="text-gray-900 dark:text-white font-medium">{formatNumber(item.value)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600 dark:text-gray-300">Conversion Rate:</span>
              <span className="text-gray-900 dark:text-white font-medium">{conversionRate}%</span>
            </div>
            {index > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-300">ریزش:</span>
                <span className="text-red-600 dark:text-red-400 font-medium">{formatNumber(previousValue - item.value)}</span>
              </div>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  const handleStageClick = (data) => {
    setSelectedStage(data);
    if (onStageClick) {
      onStageClick(data);
    }
  };

  const renderFunnelView = () => (
    <ResponsiveContainer width="100%" height="100%">
      <FunnelChart className="text-text-primary dark:text-text-primary">
        <Tooltip content={<CustomTooltip />} />
        <Funnel
          dataKey="value"
          data={data.map((item, idx) => ({ ...item, index: idx }))}
          isAnimationActive={true}
          onClick={handleStageClick}
        >
          {data.map((entry, index) => (
            <Cell 
              key={`cell-${index}`} 
              fill={colors[index % colors.length]}
              stroke={selectedStage?.name === entry.name ? 'var(--color-accent)' : 'transparent'}
              strokeWidth={selectedStage?.name === entry.name ? 3 : 0}
            />
          ))}
          <LabelList 
            dataKey="name" 
            position="center" 
            fill="currentColor"
            fontSize={14}
            fontWeight="medium"
          />
        </Funnel>
      </FunnelChart>
    </ResponsiveContainer>
  );

  const renderTableView = () => (
    <div className="space-y-3">
      {data.map((stage, index) => {
        const previousValue = index > 0 ? data[index - 1].value : stage.value;
        const conversionRate = calculateConversionRate(stage.value, index > 0 ? previousValue : null);
        const dropOff = index > 0 ? previousValue - stage.value : 0;
        
        return (
          <div 
            key={stage.name}
            className={`p-4 rounded-lg border cursor-pointer transition-all duration-200 hover:shadow-md ${
              selectedStage?.name === stage.name 
                ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/20' :'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500 bg-white dark:bg-gray-800'
            }`}
            onClick={() => handleStageClick(stage)}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <div 
                  className="w-4 h-4 rounded-full"
                  style={{ backgroundColor: colors[index % colors.length] }}
                ></div>
                <div>
                  <h4 className="font-medium text-gray-900 dark:text-white">{stage.name}</h4>
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    {formatNumber(stage.value)} کاربر
                  </p>
                </div>
              </div>
              
              <div className="text-left rtl:text-right">
                <div className="text-lg font-bold text-gray-900 dark:text-white">
                  {conversionRate}%
                </div>
                {dropOff > 0 && (
                  <div className="text-sm text-red-600 dark:text-red-400">
                    -{formatNumber(dropOff)} ریزش
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">قیف فروش</h3>
          <p className="text-gray-600 dark:text-gray-300 text-sm mt-1">
            تحلیل مراحل سفر مشتری و نرخ تبدیل
          </p>
        </div>
        
        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <div className="flex items-center space-x-2 rtl:space-x-reverse bg-surface-50 dark:bg-surface-700 rounded-lg p-1">
            <Button
              variant={viewMode === 'funnel' ? 'primary' : 'ghost'}
              onClick={() => setViewMode('funnel')}
              className="px-3 py-1 text-xs"
            >
              <Icon name="Triangle" size={14} />
            </Button>
            <Button
              variant={viewMode === 'table' ? 'primary' : 'ghost'}
              onClick={() => setViewMode('table')}
              className="px-3 py-1 text-xs"
            >
              <Icon name="List" size={14} />
            </Button>
          </div>
          
          <Button variant="ghost" className="p-2">
            <Icon name="Download" size={16} />
          </Button>
        </div>
      </div>

      <div className="h-80">
        {viewMode === 'funnel' ? renderFunnelView() : renderTableView()}
      </div>

      {selectedStage && (
        <div className="mt-6 p-4 bg-surface-50 dark:bg-surface-700 rounded-lg">
          <h4 className="font-medium text-text-primary dark:text-text-primary mb-3">
            جزئیات مرحله: {selectedStage.name}
          </h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-text-primary">
                {formatNumber(selectedStage.value)}
              </div>
              <div className="text-sm text-text-secondary">کاربر</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-accent">
                {calculateConversionRate(selectedStage.value, selectedStage.previousValue || selectedStage.value)}%
              </div>
              <div className="text-sm text-text-secondary">نرخ تبدیل</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-error">
                {selectedStage.dropOff ? formatNumber(selectedStage.dropOff) : '0'}
              </div>
              <div className="text-sm text-text-secondary">ریزش</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-success">
                {selectedStage.avgTime || '2.5'} روز
              </div>
              <div className="text-sm text-text-secondary">متوسط زمان</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalesFunnelChart;