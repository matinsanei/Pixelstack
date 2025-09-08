import React, { useState, useEffect } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const GlobalControlBar = ({ 
  onRefreshIntervalChange, 
  onAlertFilterChange, 
  onShiftChange,
  refreshInterval,
  alertFilter,
  currentShift,
  connectionStatus 
}) => {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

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

  const formatTime = (date) => {
    return date.toLocaleTimeString('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  return (
    <div className="bg-surface border-b border-border p-4">
      <div className="flex items-center justify-between">
        {/* Left Section - Status & Time */}
        <div className="flex items-center space-x-6 rtl:space-x-reverse">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className={`w-3 h-3 rounded-full ${connectionStatus === 'connected' ? 'bg-success animate-pulse-subtle' : 'bg-error'}`}></div>
            <div className="text-sm">
              <span className="text-text-primary font-medium">
                {connectionStatus === 'connected' ? 'Live' : 'Disconnected'}
              </span>
              <span className="text-text-secondary mx-2">•</span>
              <span className="text-text-secondary font-data">
                {formatTime(currentTime)}
              </span>
            </div>
          </div>

          <div className="h-6 w-px bg-border"></div>

          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="Clock" size={16} color="#A0AEC0" />
            <span className="text-sm text-text-secondary">Shift:</span>
            <select
              value={currentShift}
              onChange={(e) => onShiftChange(e.target.value)}
              className="bg-surface-700 text-text-primary text-sm border border-border rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {shifts.map(shift => (
                <option key={shift.value} value={shift.value}>
                  {shift.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Right Section - Controls */}
        <div className="flex items-center space-x-4 rtl:space-x-reverse">
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="RefreshCw" size={16} color="#A0AEC0" />
            <span className="text-sm text-text-secondary">Auto-refresh:</span>
            <select
              value={refreshInterval}
              onChange={(e) => onRefreshIntervalChange(Number(e.target.value))}
              className="bg-surface-700 text-text-primary text-sm border border-border rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {refreshIntervals.map(interval => (
                <option key={interval.value} value={interval.value}>
                  {interval.label}
                </option>
              ))}
            </select>
          </div>

          <div className="h-6 w-px bg-border"></div>

          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="Filter" size={16} color="#A0AEC0" />
            <span className="text-sm text-text-secondary">Alerts:</span>
            <select
              value={alertFilter}
              onChange={(e) => onAlertFilterChange(e.target.value)}
              className="bg-surface-700 text-text-primary text-sm border border-border rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {alertFilters.map(filter => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="ghost"
            onClick={() => window.location.reload()}
            className="p-2"
            title="Manual Refresh"
          >
            <Icon name="RotateCcw" size={16} color="#A0AEC0" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default GlobalControlBar;