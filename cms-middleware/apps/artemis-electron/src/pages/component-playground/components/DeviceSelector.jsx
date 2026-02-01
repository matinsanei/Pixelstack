import React from 'react';
import { Monitor, Tablet, Smartphone } from 'lucide-react';

/**
 * DeviceSelector - Switch between device modes
 */
export default function DeviceSelector({ deviceMode, onChange }) {
  const devices = [
    { id: 'desktop', label: 'Desktop', icon: Monitor, width: '100%' },
    { id: 'tablet', label: 'Tablet', icon: Tablet, width: '768px' },
    { id: 'mobile', label: 'Mobile', icon: Smartphone, width: '375px' },
  ];

  return (
    <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
      {devices.map((device) => {
        const Icon = device.icon;
        const isActive = deviceMode === device.id;
        
        return (
          <button
            key={device.id}
            onClick={() => onChange(device.id)}
            className={`px-3 py-1.5 rounded flex items-center gap-2 transition-colors text-sm font-medium ${
              isActive
                ? 'bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
            title={`${device.label} (${device.width})`}
          >
            <Icon className="w-4 h-4" />
            <span className="hidden sm:inline">{device.label}</span>
          </button>
        );
      })}
    </div>
  );
}
