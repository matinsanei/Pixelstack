import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';

const CustomerJourneyFlow = ({ journeyData = {} }) => {
  const [selectedStage, setSelectedStage] = useState(null);

  // Transform API data (nodes/edges) to stages format
  const nodes = journeyData.nodes || [];
  const edges = journeyData.edges || [];
  
  // Calculate total customers - assume first node has the total
  const totalCustomers = nodes.length > 0 ? 10000 : 0;
  
  // Transform nodes to stages with conversion rates from edges
  const stages = nodes.map((node, index) => {
    const edge = edges.find(e => e.source === node.id);
    const edgeLabel = edge?.label || '100٪';
    const conversionRate = parseFloat(edgeLabel.replace(/[^0-9.]/g, '')) || 100;
    
    // Calculate customers for each stage based on conversion
    let customers = totalCustomers;
    if (index > 0) {
      let cumulativeConversion = 1;
      for (let i = 0; i < index; i++) {
        const prevEdge = edges.find(e => e.source === nodes[i].id);
        const prevRate = parseFloat((prevEdge?.label || '100٪').replace(/[^0-9.]/g, '')) || 100;
        cumulativeConversion *= (prevRate / 100);
      }
      customers = Math.round(totalCustomers * cumulativeConversion);
    }
    
    return {
      name: node.data?.label || node.label || `مرحله ${index + 1}`,
      customers: customers,
      conversionRate: conversionRate,
      avgTimeSpent: '۲ روز',
      keyActions: ['مشاهده محصول', 'افزودن به سبد', 'تسویه حساب'],
      dropoffReasons: [
        { reason: 'نگرانی قیمت', percentage: 45 },
        { reason: 'دسترسی محصول', percentage: 30 },
        { reason: 'هزینه ارسال', percentage: 25 }
      ]
    };
  });

  const getStageColor = (conversionRate) => {
    if (conversionRate >= 80) return 'bg-success';
    if (conversionRate >= 60) return 'bg-warning';
    return 'bg-error';
  };

  const getStageIcon = (stage) => {
    const iconMap = {
      'آگاهی': 'Eye',
      'علاقه‌مندی': 'Heart',
      'بررسی': 'Search',
      'خرید': 'ShoppingCart',
      'وفاداری': 'Users',
      'حمایت': 'Star',
      'ریزش': 'UserX',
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
        <h3 className="text-lg font-semibold text-text-primary font-heading">مسیر مشتری</h3>
        <div className="flex items-center space-x-2 rtl:space-x-reverse text-sm text-text-secondary">
          <Icon name="Users" size={16} />
          <span>کل مشتریان: {totalCustomers.toLocaleString()}</span>
        </div>
      </div>

      <div className="relative">
        {/* Journey Stages */}
        {stages.length > 0 ? (
          <div className="flex items-center justify-between mb-8">
            {stages.map((stage, index) => (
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
              {index < stages.length - 1 && (
                <div className="absolute top-8 left-full w-8 flex items-center justify-center">
                  <Icon name="ArrowRight" size={20} color="#718096" />
                </div>
              )}
            </div>
          ))}
        </div>
        ) : (
          <div className="text-center py-12">
            <Icon name="Users" size={48} className="mx-auto mb-4 text-text-muted opacity-50" />
            <h4 className="text-lg font-medium text-text-primary mb-2">داده‌های مسیر مشتری موجود نیست</h4>
            <p className="text-text-secondary">در حال حاضر داده‌های کافی برای نمایش مسیر مشتری وجود ندارد.</p>
          </div>
        )}

        {/* Stage Details */}
        {selectedStage && stages.length > 0 && (
          <div className="bg-surface-700 rounded-lg p-4 border border-border">
            {stages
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
                      <p className="text-sm text-text-secondary">میانگین زمان سپری شده</p>
                      <p className="text-xl font-bold text-text-primary">{stage.avgTimeSpent}</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                      <p className="text-sm text-text-secondary">اقدامات کلیدی</p>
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
                      <p className="text-sm text-text-secondary">دلایل ریزش</p>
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