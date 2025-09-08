import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';

const CustomerJourneyFlow = ({ journeyData }) => {
  const [selectedStage, setSelectedStage] = useState(null);

  const getStageColor = (conversionRate) => {
    if (conversionRate >= 80) return 'bg-success';
    if (conversionRate >= 60) return 'bg-warning';
    return 'bg-error';
  };

  const getStageIcon = (stage) => {
    const iconMap = {
      'Awareness': 'Eye',
      'Interest': 'Heart',
      'Consideration': 'Search',
      'Purchase': 'ShoppingCart',
      'Retention': 'Users',
      'Advocacy': 'Star'
    };
    return iconMap[stage] || 'Circle';
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-text-primary font-heading">Customer Journey Flow</h3>
        <div className="flex items-center space-x-2 rtl:space-x-reverse text-sm text-text-secondary">
          <Icon name="Users" size={16} />
          <span>Total Customers: {journeyData.totalCustomers.toLocaleString()}</span>
        </div>
      </div>

      <div className="relative">
        {/* Journey Stages */}
        <div className="flex items-center justify-between mb-8">
          {journeyData.stages.map((stage, index) => (
            <div key={stage.name} className="flex flex-col items-center relative">
              {/* Stage Circle */}
              <div
                className={`
                  w-16 h-16 rounded-full flex items-center justify-center cursor-pointer
                  transition-all duration-200 hover:scale-110
                  ${getStageColor(stage.conversionRate)}
                  ${selectedStage === stage.name ? 'ring-4 ring-primary ring-opacity-50' : ''}
                `}
                onClick={() => setSelectedStage(selectedStage === stage.name ? null : stage.name)}
              >
                <Icon name={getStageIcon(stage.name)} size={24} color="#FFFFFF" />
              </div>

              {/* Stage Label */}
              <div className="mt-3 text-center">
                <p className="text-sm font-medium text-text-primary">{stage.name}</p>
                <p className="text-xs text-text-secondary">{stage.customers.toLocaleString()}</p>
                <p className="text-xs text-accent font-bold">{stage.conversionRate}%</p>
              </div>

              {/* Connection Arrow */}
              {index < journeyData.stages.length - 1 && (
                <div className="absolute top-8 left-full w-8 flex items-center justify-center">
                  <Icon name="ArrowRight" size={20} color="#718096" />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Stage Details */}
        {selectedStage && (
          <div className="bg-surface-700 rounded-lg p-4 border border-border">
            {journeyData.stages
              .filter(stage => stage.name === selectedStage)
              .map(stage => (
                <div key={stage.name} className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-lg font-semibold text-text-primary">{stage.name} Stage</h4>
                    <button
                      onClick={() => setSelectedStage(null)}
                      className="text-text-secondary hover:text-text-primary"
                    >
                      <Icon name="X" size={20} />
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <p className="text-sm text-text-secondary">Total Customers</p>
                      <p className="text-xl font-bold text-text-primary">{stage.customers.toLocaleString()}</p>
                    </div>
                    <div className="space-y-2">
                      <p className="text-sm text-text-secondary">Conversion Rate</p>
                      <p className="text-xl font-bold text-accent">{stage.conversionRate}%</p>
                    </div>
                    <div className="space-y-2">
                      <p className="text-sm text-text-secondary">Avg. Time Spent</p>
                      <p className="text-xl font-bold text-text-primary">{stage.avgTimeSpent}</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm text-text-secondary">Key Actions</p>
                    <div className="flex flex-wrap gap-2">
                      {stage.keyActions.map((action, idx) => (
                        <span
                          key={idx}
                          className="px-3 py-1 bg-primary bg-opacity-20 text-primary text-xs rounded-full"
                        >
                          {action}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm text-text-secondary">Drop-off Reasons</p>
                    <div className="space-y-1">
                      {stage.dropoffReasons.map((reason, idx) => (
                        <div key={idx} className="flex items-center justify-between">
                          <span className="text-sm text-text-primary">{reason.reason}</span>
                          <span className="text-sm text-error font-medium">{reason.percentage}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CustomerJourneyFlow;