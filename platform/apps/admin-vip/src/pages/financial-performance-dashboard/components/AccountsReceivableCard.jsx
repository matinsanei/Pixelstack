import React from 'react';
import Icon from '../../../components/AppIcon';

const AccountsReceivableCard = ({ data, currency = 'IRR' }) => {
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

  const getAgingColor = (days) => {
    if (days <= 30) return 'text-success';
    if (days <= 60) return 'text-warning';
    return 'text-error';
  };

  const getAgingBgColor = (days) => {
    if (days <= 30) return 'bg-success-100';
    if (days <= 60) return 'bg-warning-100';
    return 'bg-error-100';
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <div className="w-10 h-10 bg-accent-100 rounded-lg flex items-center justify-center">
            <Icon name="Receipt" size={20} color="var(--color-accent)" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-text-primary">Accounts Receivable</h3>
            <p className="text-sm text-text-secondary">Aging analysis of receivables</p>
          </div>
        </div>
        <Icon name="ChevronRight" size={20} color="var(--color-text-secondary)" />
      </div>

      <div className="space-y-4">
        {data.map((item, index) => (
          <div key={index} className="flex items-center justify-between p-4 bg-surface-700 rounded-lg">
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <div className={`w-3 h-3 rounded-full ${getAgingBgColor(item.days)}`}>
                <div className={`w-full h-full rounded-full ${getAgingColor(item.days).replace('text-', 'bg-')}`}></div>
              </div>
              <div>
                <p className="text-sm font-medium text-text-primary">{item.period}</p>
                <p className="text-xs text-text-secondary">{item.count} invoice</p>
              </div>
            </div>
            <div className="text-right">
              <p className={`text-sm font-bold font-data ${getAgingColor(item.days)}`}>
                {formatCurrency(item.amount)}
              </p>
              <p className="text-xs text-text-muted">
                {((item.amount / data.reduce((sum, d) => sum + d.amount, 0)) * 100).toFixed(1)}%
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-text-secondary">Total receivables</span>
          <span className="text-lg font-bold text-text-primary font-data">
            {formatCurrency(data.reduce((sum, item) => sum + item.amount, 0))}
          </span>
        </div>
      </div>
    </div>
  );
};

export default AccountsReceivableCard;