import React from 'react';
import Icon from '../../../components/AppIcon';

const OrderPipelineVisualization = ({ pipelineData, onStageClick }) => {
  if (!pipelineData || pipelineData.length === 0) {
    return (
      <div className="bg-gradient-to-br from-white to-slate-50 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-8 shadow-xl">
        <div className="text-center text-text-secondary py-8">
          <p>No pipeline data available</p>
        </div>
      </div>
    );
  }

  const stages = [
    { id: 'placed', name: 'Placed', icon: 'ShoppingCart', color: 'bg-primary' },
    { id: 'confirmed', name: 'Confirmed', icon: 'CheckCircle', color: 'bg-accent' },
    { id: 'processing', name: 'Processing', icon: 'Package', color: 'bg-warning' },
    { id: 'shipped', name: 'Shipped', icon: 'Truck', color: 'bg-success' },
    { id: 'delivered', name: 'Delivered', icon: 'Home', color: 'bg-success-600' }
  ];

  const formatNumber = (num) => {
    return new Intl.NumberFormat('en-US').format(num);
  };

  const getStagePercentage = (stageId) => {
    const stage = pipelineData.find(s => s.id === stageId);
    return stage ? ((stage.count / pipelineData.reduce((sum, s) => sum + s.count, 0)) * 100) : 0;
  };

  const getBottleneckIndicator = (stageId) => {
    const stage = pipelineData.find(s => s.id === stageId);
    return stage && stage.isBottleneck;
  };

  const getStageData = (stageId) => {
    return pipelineData.find(s => s.id === stageId) || { count: 0, avgTime: 0, issues: 0 };
  };

  return (
    <div className="bg-gradient-to-br from-white to-slate-50 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-8 shadow-xl">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center space-x-4 rtl:space-x-reverse">
          <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
            <Icon name="Workflow" size={28} color="#FFFFFF" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-text-primary bg-gradient-to-r from-blue-600 to-blue-700 bg-clip-text text-transparent">
              Live Order Pipeline
            </h2>
            <p className="text-sm text-text-secondary">Real-time order flow visualization</p>
          </div>
        </div>
        <div className="flex items-center space-x-6 rtl:space-x-reverse">
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse shadow-lg ring-2 ring-white dark:ring-slate-800"></div>
            <span className="text-sm text-text-secondary font-medium">Bottleneck</span>
          </div>
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <div className="w-3 h-3 bg-green-500 rounded-full shadow-lg ring-2 ring-white dark:ring-slate-800"></div>
            <span className="text-sm text-text-secondary font-medium">Normal Flow</span>
          </div>
        </div>
      </div>

      {/* Pipeline Flow */}
      <div className="relative">
        <div className="flex items-center justify-between mb-8">
          {stages.map((stage, index) => {
            const stageData = getStageData(stage.id);
            const isBottleneck = getBottleneckIndicator(stage.id);
            const percentage = getStagePercentage(stage.id);

            return (
              <React.Fragment key={stage.id}>
                <div 
                  className="flex flex-col items-center cursor-pointer group"
                  onClick={() => onStageClick(stage.id)}
                >
                  {/* Stage Icon */}
                  <div className={`
                    relative w-20 h-20 ${stage.color} rounded-2xl flex items-center justify-center
                    transition-all duration-300 group-hover:scale-110 group-hover:shadow-2xl
                    ${isBottleneck ? 'ring-4 ring-red-400 ring-opacity-50 animate-pulse shadow-red-500/25' : 'shadow-lg'}
                  `}>
                    <Icon name={stage.icon} size={28} color="#FFFFFF" />
                    {isBottleneck && (
                      <div className="absolute -top-2 -right-2 w-6 h-6 bg-gradient-to-br from-red-500 to-red-600 rounded-full flex items-center justify-center shadow-lg animate-bounce">
                        <Icon name="AlertTriangle" size={14} color="#FFFFFF" />
                      </div>
                    )}
                  </div>

                  {/* Stage Name */}
                  <div className="mt-4 text-center">
                    <h3 className="text-sm font-semibold text-text-primary group-hover:text-primary-600 transition-colors">
                      {stage.name}
                    </h3>
                    <p className="text-sm text-text-secondary font-medium mt-1">
                      {formatNumber(stageData.count)} orders
                    </p>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3 w-24 h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden shadow-inner">
                    <div 
                      className={`h-full ${stage.color} transition-all duration-700 ease-out shadow-sm`}
                      style={{ width: `${Math.min(percentage, 100)}%` }}
                    ></div>
                  </div>

                  {/* Percentage */}
                  <div className="mt-2 text-sm font-bold font-mono text-text-primary">
                    {percentage.toFixed(1)}%
                  </div>
                </div>

                {/* Arrow Connector */}
                {index < stages.length - 1 && (
                  <div className="flex-1 flex items-center justify-center px-4">
                    <div className="flex items-center space-x-3 rtl:space-x-reverse">
                      <div className="flex-1 h-1 bg-gradient-to-r from-slate-300 to-slate-400 dark:from-slate-600 dark:to-slate-500 rounded-full"></div>
                      <div className="w-8 h-8 bg-gradient-to-br from-slate-400 to-slate-500 dark:from-slate-600 dark:to-slate-700 rounded-full flex items-center justify-center shadow-md">
                        <Icon name="ArrowRight" size={16} color="#FFFFFF" />
                      </div>
                      <div className="flex-1 h-1 bg-gradient-to-r from-slate-400 to-slate-300 dark:from-slate-500 dark:to-slate-600 rounded-full"></div>
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Stage Details */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mt-8">
          {stages.map(stage => {
            const stageData = getStageData(stage.id);
            const isBottleneck = getBottleneckIndicator(stage.id);

            return (
              <div 
                key={stage.id}
                className={`
                  p-4 rounded-lg border transition-all duration-200 cursor-pointer
                  ${isBottleneck 
                    ? 'bg-error bg-opacity-10 border-error border-opacity-30' :'bg-surface-700 border-slate-200 dark:border-slate-700 hover:border-primary-500'
                  }
                `}
                onClick={() => onStageClick(stage.id)}
              >
                <div className="flex items-center space-x-2 rtl:space-x-reverse mb-3">
                  <div className={`w-6 h-6 ${stage.color} rounded flex items-center justify-center`}>
                    <Icon name={stage.icon} size={14} color="#FFFFFF" />
                  </div>
                  <span className="text-sm font-medium text-text-primary">{stage.name}</span>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-text-muted">Count:</span>
                    <span className="text-sm font-data text-text-primary">
                      {formatNumber(stageData.count)}
                    </span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-text-muted">Avg Time:</span>
                    <span className="text-sm font-data text-text-primary">
                      {Math.floor(stageData.avgTime / 60)}h {stageData.avgTime % 60}m
                    </span>
                  </div>

                  {stageData.issues > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-text-muted">Issues:</span>
                      <span className="text-sm font-data text-error">
                        {formatNumber(stageData.issues)}
                      </span>
                    </div>
                  )}

                  {isBottleneck && (
                    <div className="mt-2 px-2 py-1 bg-error bg-opacity-20 rounded text-xs text-error text-center">
                      Bottleneck Detected
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-text-primary">Quick Actions</h3>
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <button className="px-3 py-1 bg-primary text-primary-foreground rounded text-xs hover:bg-primary-600 transition-colors">
              Process Batch
            </button>
            <button className="px-3 py-1 bg-warning text-warning-foreground rounded text-xs hover:bg-warning-600 transition-colors">
              Resolve Issues
            </button>
            <button className="px-3 py-1 bg-accent text-accent-foreground rounded text-xs hover:bg-accent-600 transition-colors">
              Export Report
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderPipelineVisualization;