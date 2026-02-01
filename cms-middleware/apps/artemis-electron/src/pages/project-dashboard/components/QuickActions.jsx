import React from 'react';
import { Plus, FolderPlus, Upload, Download, Settings, FileCode2 } from 'lucide-react';

const QuickActions = ({ onCreate }) => {
  const actions = [
    { 
      id: 'new', 
      icon: Plus, 
      label: 'New Project', 
      color: 'from-blue-500 to-blue-600',
      onClick: onCreate
    },
    { 
      id: 'import', 
      icon: Upload, 
      label: 'Import Project', 
      color: 'from-green-500 to-green-600',
      onClick: () => console.log('Import project')
    },
    { 
      id: 'template', 
      icon: FileCode2, 
      label: 'Browse Templates', 
      color: 'from-purple-500 to-purple-600',
      onClick: () => console.log('Browse templates')
    },
    { 
      id: 'settings', 
      icon: Settings, 
      label: 'Settings', 
      color: 'from-slate-500 to-slate-600',
      onClick: () => console.log('Open settings')
    }
  ];

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3">
      <h3 className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
        Quick Actions
      </h3>
      <div className="space-y-1.5">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.id}
              onClick={action.onClick}
              className="group w-full flex items-center gap-2 p-2 bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-900 rounded transition-all"
            >
              <div className={`w-6 h-6 bg-gradient-to-br ${action.color} rounded flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform`}>
                <Icon className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {action.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default QuickActions;
