import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';

const FinancialTable = ({ data, currency = 'IRR' }) => {
  const [sortField, setSortField] = useState('category');
  const [sortDirection, setSortDirection] = useState('asc');
  const [expandedRows, setExpandedRows] = useState(new Set());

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

  const formatPercentage = (value) => {
    return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
  };

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const toggleRowExpansion = (index) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedRows(newExpanded);
  };

  const sortedData = [...data].sort((a, b) => {
    let aValue = a[sortField];
    let bValue = b[sortField];
    
    if (typeof aValue === 'string') {
      aValue = aValue.toLowerCase();
      bValue = bValue.toLowerCase();
    }
    
    if (sortDirection === 'asc') {
      return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
    } else {
      return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
    }
  });

  const getSortIcon = (field) => {
    if (sortField !== field) return 'ArrowUpDown';
    return sortDirection === 'asc' ? 'ArrowUp' : 'ArrowDown';
  };

  const getChangeColor = (value) => {
    if (value > 0) return 'text-success';
    if (value < 0) return 'text-error';
    return 'text-text-secondary';
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
            <Icon name="Table" size={20} color="var(--color-primary)" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-text-primary">Financial Performance Table</h3>
            <p className="text-sm text-text-secondary">Detailed profit تحلیل تفصیلی سود و زیان loss analysis</p>
          </div>
        </div>
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <Icon name="Download" size={16} color="var(--color-text-secondary)" />
          <span className="text-sm text-text-secondary">خروجی Excel</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              <th className="text-right py-3 px-4">
                <button
                  onClick={() => handleSort('category')}
                  className="flex items-center space-x-2 rtl:space-x-reverse text-sm font-medium text-text-secondary hover:text-text-primary"
                >
                  <span>دسته‌بندی</span>
                  <Icon name={getSortIcon('category')} size={14} />
                </button>
              </th>
              <th className="text-right py-3 px-4">
                <button
                  onClick={() => handleSort('currentPeriod')}
                  className="flex items-center space-x-2 rtl:space-x-reverse text-sm font-medium text-text-secondary hover:text-text-primary"
                >
                  <span>دوره جاری</span>
                  <Icon name={getSortIcon('currentPeriod')} size={14} />
                </button>
              </th>
              <th className="text-right py-3 px-4">
                <button
                  onClick={() => handleSort('previousPeriod')}
                  className="flex items-center space-x-2 rtl:space-x-reverse text-sm font-medium text-text-secondary hover:text-text-primary"
                >
                  <span>دوره قبل</span>
                  <Icon name={getSortIcon('previousPeriod')} size={14} />
                </button>
              </th>
              <th className="text-right py-3 px-4">
                <button
                  onClick={() => handleSort('change')}
                  className="flex items-center space-x-2 rtl:space-x-reverse text-sm font-medium text-text-secondary hover:text-text-primary"
                >
                  <span>تغییر</span>
                  <Icon name={getSortIcon('change')} size={14} />
                </button>
              </th>
              <th className="text-right py-3 px-4">
                <button
                  onClick={() => handleSort('budget')}
                  className="flex items-center space-x-2 rtl:space-x-reverse text-sm font-medium text-text-secondary hover:text-text-primary"
                >
                  <span>Budget</span>
                  <Icon name={getSortIcon('budget')} size={14} />
                </button>
              </th>
              <th className="text-center py-3 px-4">
                <span className="text-sm font-medium text-text-secondary">عملیات</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedData.map((row, index) => (
              <React.Fragment key={index}>
                <tr className="border-b border-border hover:bg-surface-700 transition-colors">
                  <td className="py-4 px-4">
                    <div className="flex items-center space-x-3 rtl:space-x-reverse">
                      <div className={`w-3 h-3 rounded-full ${row.type === 'revenue' ? 'bg-success' : row.type === 'expense' ? 'bg-error' : 'bg-primary'}`}></div>
                      <span className="text-sm font-medium text-text-primary">{row.category}</span>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <span className="text-sm font-bold text-text-primary font-data">
                      {formatCurrency(row.currentPeriod)}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <span className="text-sm text-text-secondary font-data">
                      {formatCurrency(row.previousPeriod)}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <Icon 
                        name={row.change >= 0 ? 'TrendingUp' : 'TrendingDown'} 
                        size={14} 
                        color={row.change >= 0 ? 'var(--color-success)' : 'var(--color-error)'} 
                      />
                      <span className={`text-sm font-medium ${getChangeColor(row.change)}`}>
                        {formatPercentage(row.change)}
                      </span>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <span className="text-sm text-text-secondary font-data">
                        {formatCurrency(row.budget)}
                      </span>
                      <div className={`w-2 h-2 rounded-full ${Math.abs(row.currentPeriod - row.budget) / row.budget <= 0.1 ? 'bg-success' : 'bg-warning'}`}></div>
                    </div>
                  </td>
                  <td className="py-4 px-4 text-center">
                    <button
                      onClick={() => toggleRowExpansion(index)}
                      className="p-1 hover:bg-surface rounded transition-colors"
                    >
                      <Icon 
                        name={expandedRows.has(index) ? 'ChevronUp' : 'ChevronDown'} 
                        size={16} 
                        color="var(--color-text-secondary)" 
                      />
                    </button>
                  </td>
                </tr>
                {expandedRows.has(index) && row.subcategories && (
                  <tr>
                    <td colSpan="6" className="py-2 px-4 bg-surface-700">
                      <div className="space-y-2">
                        {row.subcategories.map((sub, subIndex) => (
                          <div key={subIndex} className="flex items-center justify-between py-2 px-4 bg-surface rounded">
                            <span className="text-sm text-text-secondary">{sub.name}</span>
                            <div className="flex items-center space-x-4 rtl:space-x-reverse">
                              <span className="text-sm font-data text-text-primary">
                                {formatCurrency(sub.amount)}
                              </span>
                              <span className={`text-xs ${getChangeColor(sub.change)}`}>
                                {formatPercentage(sub.change)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 pt-4 border-t border-border">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-success-100 p-4 rounded-lg">
            <div className="flex items-center space-x-2 rtl:space-x-reverse mb-2">
              <Icon name="TrendingUp" size={16} color="var(--color-success)" />
              <span className="text-sm font-medium text-success">Total Revenue</span>
            </div>
            <p className="text-lg font-bold text-success font-data">
              {formatCurrency(sortedData.filter(row => row.type === 'revenue').reduce((sum, row) => sum + row.currentPeriod, 0))}
            </p>
          </div>
          <div className="bg-error-100 p-4 rounded-lg">
            <div className="flex items-center space-x-2 rtl:space-x-reverse mb-2">
              <Icon name="TrendingDown" size={16} color="var(--color-error)" />
              <span className="text-sm font-medium text-error">Total Expenses</span>
            </div>
            <p className="text-lg font-bold text-error font-data">
              {formatCurrency(sortedData.filter(row => row.type === 'expense').reduce((sum, row) => sum + row.currentPeriod, 0))}
            </p>
          </div>
          <div className="bg-primary-100 p-4 rounded-lg">
            <div className="flex items-center space-x-2 rtl:space-x-reverse mb-2">
              <Icon name="DollarSign" size={16} color="var(--color-primary)" />
              <span className="text-sm font-medium text-primary">Net Profit</span>
            </div>
            <p className="text-lg font-bold text-primary font-data">
              {formatCurrency(
                sortedData.filter(row => row.type === 'revenue').reduce((sum, row) => sum + row.currentPeriod, 0) -
                sortedData.filter(row => row.type === 'expense').reduce((sum, row) => sum + row.currentPeriod, 0)
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FinancialTable;