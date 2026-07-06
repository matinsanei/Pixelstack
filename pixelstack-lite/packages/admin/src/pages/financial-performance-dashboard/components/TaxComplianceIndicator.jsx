import React from 'react';
import Icon from '../../../components/AppIcon';

const TaxComplianceIndicator = ({ complianceData, currency = 'IRR' }) => {
  const formatCurrency = (amount) => {
    if (currency === 'IRR') {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'IRR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      }).format(amount);
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2
    }).format(amount);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'compliant': return 'text-success';
      case 'warning': return 'text-warning';
      case 'non-compliant': return 'text-error';
      default: return 'text-text-secondary';
    }
  };

  const getStatusBg = (status) => {
    switch (status) {
      case 'compliant': return 'bg-success-100';
      case 'warning': return 'bg-warning-100';
      case 'non-compliant': return 'bg-error-100';
      default: return 'bg-surface-700';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'compliant': return 'CheckCircle';
      case 'warning': return 'AlertTriangle';
      case 'non-compliant': return 'XCircle';
      default: return 'Clock';
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'compliant': return 'منطبق';
      case 'warning': return 'نیاز به بررسی';
      case 'non-compliant': return 'عدم انطباق';
      default: return 'در انتظار';
    }
  };

  const overallCompliance = Math.round(
    (complianceData.filter(item => item.status === 'compliant').length / complianceData.length) * 100
  );

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <div className="w-10 h-10 bg-accent-100 rounded-lg flex items-center justify-center">
            <Icon name="FileText" size={20} color="var(--color-accent)" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-text-primary">Tax Compliance</h3>
            <p className="text-sm text-text-secondary">وضعیت قوانین ایران</p>
          </div>
        </div>
        <div className="text-right">
          <div className={`text-2xl font-bold font-data ${overallCompliance >= 90 ? 'text-success' : overallCompliance >= 70 ? 'text-warning' : 'text-error'}`}>
            {overallCompliance}%
          </div>
          <p className="text-xs text-text-muted">انطباق کلی</p>
        </div>
      </div>

      <div className="space-y-4">
        {complianceData.map((item, index) => (
          <div key={index} className="flex items-center justify-between p-4 bg-surface-700 rounded-lg">
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${getStatusBg(item.status)}`}>
                <Icon 
                  name={getStatusIcon(item.status)} 
                  size={16} 
                  color={`var(--color-${item.status === 'compliant' ? 'success' : item.status === 'warning' ? 'warning' : 'error'})`} 
                />
              </div>
              <div>
                <h4 className="text-sm font-medium text-text-primary">{item.requirement}</h4>
                <p className="text-xs text-text-secondary">{item.description}</p>
              </div>
            </div>
            <div className="text-right">
              <span className={`text-xs font-medium px-2 py-1 rounded-full ${getStatusBg(item.status)} ${getStatusColor(item.status)}`}>
                {getStatusLabel(item.status)}
              </span>
              {item.dueDate && (
                <p className="text-xs text-text-muted mt-1">سررسید: {item.dueDate}</p>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 pt-4 border-t border-border">
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-success-100 p-3 rounded-lg">
            <div className="flex items-center space-x-2 rtl:space-x-reverse mb-1">
              <Icon name="CheckCircle" size={16} color="var(--color-success)" />
              <span className="text-sm font-medium text-success">منطبق</span>
            </div>
            <p className="text-lg font-bold text-success font-data">
              {complianceData.filter(item => item.status === 'compliant').length}
            </p>
          </div>
          <div className="bg-error-100 p-3 rounded-lg">
            <div className="flex items-center space-x-2 rtl:space-x-reverse mb-1">
              <Icon name="AlertTriangle" size={16} color="var(--color-error)" />
              <span className="text-sm font-medium text-error">نیاز به اقدام</span>
            </div>
            <p className="text-lg font-bold text-error font-data">
              {complianceData.filter(item => item.status !== 'compliant').length}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TaxComplianceIndicator;