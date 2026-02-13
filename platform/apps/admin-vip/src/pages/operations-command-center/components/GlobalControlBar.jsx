import React from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const GlobalControlBar = ({
  onRefreshIntervalChange,
  onAlertFilterChange,
  onShiftChange,
  refreshInterval,
  alertFilter,
  currentShift
}) => {

  const refreshIntervals = [
    { value: 30, label: '30s' },
    { value: 60, label: '1m' },
    { value: 300, label: '5m' }
  ];

  const alertFilters = [
    { value: 'all', label: 'All Alerts' },
    { value: 'critical', label: 'Critical' },
    { value: 'warning', label: 'Warning' },
    { value: 'info', label: 'Info' }
  ];

  const shifts = [
    { value: 'morning', label: 'Morning (6-14)' },
    { value: 'afternoon', label: 'Afternoon (14-22)' },
    { value: 'night', label: 'Night (22-6)' }
  ];

  return (
    <div className="bg-gradient-to-r from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 border-b border-slate-200 dark:border-slate-700 shadow-lg">
      <div className="max-w-[1600px] mx-auto px-6 py-4">
        <div className="flex items-center justify-end">
          {/* Right Section - Controls */}
          <div className="flex items-center space-x-6 rtl:space-x-reverse">
            {/* Shift Selector */}
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <div className="w-8 h-8 bg-slate-200 dark:bg-slate-700 rounded-lg flex items-center justify-center">
                <Icon name="Clock" size={16} color="#6B7280" />
              </div>
              <div>
                <label className="text-xs text-text-secondary block">Current Shift</label>
                <select
                  value={currentShift}
                  onChange={(e) => onShiftChange(e.target.value)}
                  className="bg-white dark:bg-slate-800 text-text-primary text-sm border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 shadow-sm hover:shadow-md"
                >
                  {shifts.map(shift => (
                    <option key={shift.value} value={shift.value}>
                      {shift.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="h-8 w-px bg-gradient-to-b from-transparent via-slate-300 dark:via-slate-600 to-transparent"></div>

            {/* Auto-refresh Control */}
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <div className="w-8 h-8 bg-slate-200 dark:bg-slate-700 rounded-lg flex items-center justify-center">
                <Icon name="RefreshCw" size={16} color="#6B7280" />
              </div>
              <div>
                <label className="text-xs text-text-secondary block">Auto-refresh</label>
                <select
                  value={refreshInterval}
                  onChange={(e) => onRefreshIntervalChange(Number(e.target.value))}
                  className="bg-white dark:bg-slate-800 text-text-primary text-sm border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 shadow-sm hover:shadow-md"
                >
                  {refreshIntervals.map(interval => (
                    <option key={interval.value} value={interval.value}>
                      {interval.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="h-8 w-px bg-gradient-to-b from-transparent via-slate-300 dark:via-slate-600 to-transparent"></div>

            {/* Alert Filter */}
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <div className="w-8 h-8 bg-slate-200 dark:bg-slate-700 rounded-lg flex items-center justify-center">
                <Icon name="Filter" size={16} color="#6B7280" />
              </div>
              <div>
                <label className="text-xs text-text-secondary block">Alert Filter</label>
                <select
                  value={alertFilter}
                  onChange={(e) => onAlertFilterChange(e.target.value)}
                  className="bg-white dark:bg-slate-800 text-text-primary text-sm border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 shadow-sm hover:shadow-md"
                >
                  {alertFilters.map(filter => (
                    <option key={filter.value} value={filter.value}>
                      {filter.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Manual Refresh Button */}
            <Button
              variant="ghost"
              onClick={() => window.location.reload()}
              className="w-10 h-10 p-0 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 hover:shadow-md transition-all duration-200 rounded-lg"
              title="Manual Refresh"
            >
              <Icon name="RotateCcw" size={18} color="#6B7280" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GlobalControlBar;