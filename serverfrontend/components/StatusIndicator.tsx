
import React from 'react';

interface StatusIndicatorProps {
  status: 'running' | 'stopped' | 'restarting' | 'online' | 'offline' | 'connecting';
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ status }) => {
  const statusConfig = {
    running: { color: 'bg-green-500', animate: true, text: 'Running' },
    online: { color: 'bg-green-500', animate: true, text: 'Online' },
    stopped: { color: 'bg-red-500', animate: false, text: 'Stopped' },
    offline: { color: 'bg-red-500', animate: false, text: 'Offline' },
    restarting: { color: 'bg-yellow-500', animate: true, text: 'Restarting' },
    connecting: { color: 'bg-yellow-500', animate: true, text: 'Connecting' },
  };

  const config = statusConfig[status];

  return (
    <div className="flex items-center gap-2">
      <div className={`relative w-3 h-3 rounded-full ${config.color}`}>
        {config.animate && (
          <div className={`absolute top-0 left-0 w-3 h-3 rounded-full ${config.color} animate-pulse-fast`}></div>
        )}
      </div>
      <span className="capitalize">{config.text}</span>
    </div>
  );
};
