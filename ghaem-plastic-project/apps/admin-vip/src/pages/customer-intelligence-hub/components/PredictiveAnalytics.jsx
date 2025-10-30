import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';

const PredictiveAnalytics = ({ predictiveData }) => {
  const [selectedModel, setSelectedModel] = useState('churn');

  const models = [
    { key: 'churn', label: 'Churn Prediction', icon: 'UserX' },
    { key: 'ltv', label: 'Lifetime Value', icon: 'DollarSign' },
    { key: 'purchase', label: 'Next Purchase', icon: 'ShoppingCart' },
    { key: 'segment', label: 'Segment Migration', icon: 'Users' }
  ];

  const getRiskColor = (risk) => {
    if (risk === 'high') return 'text-error';
    if (risk === 'medium') return 'text-warning';
    return 'text-success';
  };

  const getRiskBg = (risk) => {
    if (risk === 'high') return 'bg-error bg-opacity-20';
    if (risk === 'medium') return 'bg-warning bg-opacity-20';
    return 'bg-success bg-opacity-20';
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-surface border border-border rounded-lg p-3 shadow-lg">
          <p className="text-text-primary font-medium">{label}</p>
          {payload.map((entry, index) => (
            <p key={index} className="text-text-secondary">
              <span style={{ color: entry.color }}>{entry.name}:</span>
              <span className="ml-2 font-bold">{entry.value}</span>
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  const currentData = predictiveData[selectedModel];

  return (
    <div className="card p-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6 space-y-4 lg:space-y-0">
        <h3 className="text-lg font-semibold text-text-primary font-heading">Predictive Analytics</h3>
        
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <Icon name="Brain" size={16} color="#A0AEC0" />
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            {models.map(model => (
              <option key={model.key} value={model.key}>{model.label}</option>
            ))}
          </select>
        </div>
      </div>

      {selectedModel === 'churn' && (
        <div className="space-y-6">
          {/* Churn Risk Overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {currentData.riskLevels.map((level) => (
              <div key={level.risk} className={`p-4 rounded-lg ${getRiskBg(level.risk)}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-sm font-medium ${getRiskColor(level.risk)}`}>
                    {level.risk.toUpperCase()} RISK
                  </span>
                  <Icon name="AlertTriangle" size={16} color={getRiskColor(level.risk).replace('text-', '')} />
                </div>
                <div className="text-2xl font-bold text-text-primary">{level.count}</div>
                <div className="text-sm text-text-secondary">customers</div>
              </div>
            ))}
          </div>

          {/* High Risk Customers */}
          <div>
            <h4 className="text-md font-semibold text-text-primary mb-4">High Risk Customers</h4>
            <div className="space-y-3 max-h-64 overflow-y-auto scrollbar-hide">
              {currentData.highRiskCustomers.map((customer, idx) => {
                const colors = ['#F56565', '#ED8936', '#ECC94B', '#48BB78', '#4299E1', '#9F7AEA'];
                const bgColors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-green-500', 'bg-blue-500', 'bg-purple-500'];
                const initial = (customer?.name || '?').charAt(0).toUpperCase();
                const colorIdx = idx % colors.length;
                
                return (
                  <div key={customer.id} className="flex items-center justify-between p-3 bg-surface-700 rounded-lg">
                    <div className="flex items-center space-x-3 rtl:space-x-reverse">
                      <div className={`w-10 h-10 ${bgColors[colorIdx]} bg-opacity-80 rounded-full flex items-center justify-center`}>
                        <span className="text-white font-semibold text-sm">{initial}</span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-text-primary">{customer.name}</p>
                        <p className="text-xs text-text-secondary">Last purchase: {customer.lastPurchase}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-error">{customer.churnProbability}%</div>
                      <div className="text-xs text-text-muted">churn risk</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Churn Trend */}
          <div>
            <h4 className="text-md font-semibold text-text-primary mb-4">Churn Trend Forecast</h4>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={currentData.trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2D3748" />
                  <XAxis dataKey="month" stroke="#A0AEC0" fontSize={12} />
                  <YAxis stroke="#A0AEC0" fontSize={12} />
                  <Tooltip content={<CustomTooltip />} />
                  <Line 
                    type="monotone" 
                    dataKey="predicted" 
                    stroke="#F56565" 
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    name="Predicted Churn"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="actual" 
                    stroke="#0066CC" 
                    strokeWidth={2}
                    name="Actual Churn"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {selectedModel === 'ltv' && (
        <div className="space-y-6">
          {/* LTV Distribution */}
          <div>
            <h4 className="text-md font-semibold text-text-primary mb-4">Customer Lifetime Value Distribution</h4>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={currentData.distribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2D3748" />
                  <XAxis dataKey="range" stroke="#A0AEC0" fontSize={12} />
                  <YAxis stroke="#A0AEC0" fontSize={12} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="customers" fill="#0066CC" name="Customers" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Top Value Customers */}
          <div>
            <h4 className="text-md font-semibold text-text-primary mb-4">Highest Predicted LTV</h4>
            <div className="space-y-3">
              {currentData.topCustomers.map((customer, index) => {
                const colors = ['#F56565', '#ED8936', '#ECC94B', '#48BB78', '#4299E1', '#9F7AEA'];
                const bgColors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-green-500', 'bg-blue-500', 'bg-purple-500'];
                const initial = (customer?.name || '?').charAt(0).toUpperCase();
                const colorIdx = index % colors.length;
                
                return (
                  <div key={customer.id} className="flex items-center justify-between p-3 bg-surface-700 rounded-lg">
                    <div className="flex items-center space-x-3 rtl:space-x-reverse">
                      <div className="relative">
                        <div className={`w-8 h-8 ${bgColors[colorIdx]} bg-opacity-80 rounded-full flex items-center justify-center`}>
                          <span className="text-white font-semibold text-xs">{initial}</span>
                        </div>
                        <div className="absolute -top-1 -right-1 w-5 h-5 bg-success rounded-full flex items-center justify-center border-2 border-surface-800">
                          <span className="text-xs font-bold text-white">#{index + 1}</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-text-primary">{customer.name}</p>
                        <p className="text-xs text-text-secondary">Current value: {customer.currentValue}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-success">{customer.predictedLTV}</div>
                      <div className="text-xs text-text-muted">predicted LTV</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {selectedModel === 'purchase' && (
        <div className="space-y-6">
          {/* Purchase Probability */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-md font-semibold text-text-primary mb-4">Next Purchase Probability</h4>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={currentData.probabilityData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#2D3748" />
                    <XAxis dataKey="timeframe" stroke="#A0AEC0" fontSize={12} />
                    <YAxis stroke="#A0AEC0" fontSize={12} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="probability" fill="#00D4AA" name="Purchase Probability %" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div>
              <h4 className="text-md font-semibold text-text-primary mb-4">Likely to Purchase Soon</h4>
              <div className="space-y-3 max-h-64 overflow-y-auto scrollbar-hide">
                {currentData.likelyBuyers.map((customer, idx) => {
                  const colors = ['#F56565', '#ED8936', '#ECC94B', '#48BB78', '#4299E1', '#9F7AEA'];
                  const bgColors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-green-500', 'bg-blue-500', 'bg-purple-500'];
                  const initial = (customer?.name || '?').charAt(0).toUpperCase();
                  const colorIdx = idx % colors.length;
                  
                  return (
                    <div key={customer.id} className="flex items-center justify-between p-3 bg-surface-700 rounded-lg">
                      <div className="flex items-center space-x-3 rtl:space-x-reverse">
                        <div className="relative">
                          <div className={`w-10 h-10 ${bgColors[colorIdx]} bg-opacity-80 rounded-full flex items-center justify-center`}>
                            <span className="text-white font-semibold text-sm">{initial}</span>
                          </div>
                          <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-accent rounded-full flex items-center justify-center border-2 border-surface-800">
                            <Icon name="ShoppingCart" size={10} color="#FFFFFF" />
                          </div>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-text-primary">{customer.name}</p>
                          <p className="text-xs text-text-secondary">Last purchase: {customer.lastPurchase}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold text-accent">{customer.probability}%</div>
                        <div className="text-xs text-text-muted">in {customer.timeframe}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedModel === 'segment' && (
        <div className="space-y-6">
          {/* Segment Migration Forecast */}
          <div>
            <h4 className="text-md font-semibold text-text-primary mb-4">Segment Migration Forecast</h4>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={currentData.migrationData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2D3748" />
                  <XAxis dataKey="month" stroke="#A0AEC0" fontSize={12} />
                  <YAxis stroke="#A0AEC0" fontSize={12} />
                  <Tooltip content={<CustomTooltip />} />
                  <Line type="monotone" dataKey="premium" stroke="#48BB78" strokeWidth={2} name="Premium" />
                  <Line type="monotone" dataKey="standard" stroke="#0066CC" strokeWidth={2} name="Standard" />
                  <Line type="monotone" dataKey="basic" stroke="#ED8936" strokeWidth={2} name="Basic" />
                  <Line type="monotone" dataKey="atrisk" stroke="#F56565" strokeWidth={2} name="At Risk" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Migration Opportunities */}
          <div>
            <h4 className="text-md font-semibold text-text-primary mb-4">Upgrade Opportunities</h4>
            <div className="space-y-3">
              {currentData.upgradeOpportunities.map((customer, idx) => {
                const colors = ['#F56565', '#ED8936', '#ECC94B', '#48BB78', '#4299E1', '#9F7AEA'];
                const bgColors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-green-500', 'bg-blue-500', 'bg-purple-500'];
                const initial = (customer?.name || '?').charAt(0).toUpperCase();
                const colorIdx = idx % colors.length;
                
                return (
                  <div key={customer.id} className="flex items-center justify-between p-3 bg-surface-700 rounded-lg">
                    <div className="flex items-center space-x-3 rtl:space-x-reverse">
                      <div className="relative">
                        <div className={`w-10 h-10 ${bgColors[colorIdx]} bg-opacity-80 rounded-full flex items-center justify-center`}>
                          <span className="text-white font-semibold text-sm">{initial}</span>
                        </div>
                        <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-primary rounded-full flex items-center justify-center border-2 border-surface-800">
                          <Icon name="ArrowUp" size={10} color="#FFFFFF" />
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-text-primary">{customer.name}</p>
                        <p className="text-xs text-text-secondary">
                          {customer.currentSegment} → {customer.targetSegment}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-primary">{customer.probability}%</div>
                      <div className="text-xs text-text-muted">upgrade chance</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Model Accuracy */}
      <div className="mt-6 pt-4 border-t border-border">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="Target" size={16} color="#00D4AA" />
            <span className="text-text-secondary">
              Model Accuracy: <span className="text-accent font-bold">{currentData.accuracy}%</span>
            </span>
          </div>
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="RefreshCw" size={16} color="#A0AEC0" />
            <span className="text-text-muted">Last updated: {currentData.lastUpdated}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PredictiveAnalytics;