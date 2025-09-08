import React from 'react';
import Icon from '../../../components/AppIcon';

const OrderPipelineVisualization = ({ pipelineData, onStageClick }) => {
  const stages = [
    { id: 'placed', name: 'Placed', icon: 'ShoppingCart', color: 'bg-primary' },
    { id: 'confirmed', name: 'Confirmed', icon: 'CheckCircle', color: 'bg-accent' },
    { id: 'processing', name: 'Processing', icon: 'Package', color: 'bg-warning' },
    { id: 'shipped', name: 'Shipped', icon: 'Truck', color: 'bg-success' },
    { id: 'delivered', name: 'Delivered', icon: 'Home', color: 'bg-success-600' }
  ];

  const formatNumber = (num) => {
    return new Intl.NumberFormat('fa-IR').format(num);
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
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">Live Order Pipeline</h2>
          <p className="text-sm text-text-secondary">Real-time order flow visualization</p>
        </div>
        <div className="flex items-center space-x-4 rtl:space-x-reverse">
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <div className="w-2 h-2 bg-error rounded-full animate-pulse-subtle"></div>
            <span className="text-xs text-text-muted">Bottleneck</span>
          </div>
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <div className="w-2 h-2 bg-success rounded-full"></div>
            <span className="text-xs text-text-muted">Normal Flow</span>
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
                    relative w-16 h-16 ${stage.color} rounded-full flex items-center justify-center
                    transition-all duration-200 group-hover:scale-110
                    ${isBottleneck ? 'ring-4 ring-error ring-opacity-50 animate-pulse' : ''}
                  `}>
                    <Icon name={stage.icon} size={24} color="#FFFFFF" />
                    {isBottleneck && (
                      <div className="absolute -top-1 -right-1 w-4 h-4 bg-error rounded-full flex items-center justify-center">
                        <Icon name="AlertTriangle" size={12} color="#FFFFFF" />
                      </div>
                    )}
                  </div>

                  {/* Stage Name */}
                  <div className="mt-3 text-center">
                    <h3 className="text-sm font-medium text-text-primary">{stage.name}</h3>
                    <p className="text-xs text-text-muted mt-1">
                      {formatNumber(stageData.count)} orders
                    </p>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-2 w-20 h-2 bg-surface-700 rounded-full overflow-hidden">
                    <div 
                      className={`h-full ${stage.color} transition-all duration-500`}
                      style={{ width: `${Math.min(percentage, 100)}%` }}
                    ></div>
                  </div>

                  {/* Percentage */}
                  <div className="mt-1 text-xs font-data text-text-secondary">
                    {percentage.toFixed(1)}%
                  </div>
                </div>

                {/* Arrow Connector */}
                {index < stages.length - 1 && (
                  <div className="flex-1 flex items-center justify-center px-4">
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <div className="flex-1 h-0.5 bg-border"></div>
                      <Icon name="ChevronRight" size={16} color="#718096" />
                      <div className="flex-1 h-0.5 bg-border"></div>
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
                    ? 'bg-error bg-opacity-10 border-error border-opacity-30' :'bg-surface-700 border-border hover:border-primary-500'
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
      <div className="mt-6 pt-6 border-t border-border">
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