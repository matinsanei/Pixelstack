import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, FolderPlus, Upload, Download, Settings, FileCode2 } from 'lucide-react';

const QuickActions = ({ onCreate }) => {
  const navigate = useNavigate();
  
  const actions = [
    { 
      id: 'new', 
      icon: Plus, 
      label: 'New Project', 
      color: 'bg-blue-500',
      onClick: onCreate
    },
    { 
      id: 'import', 
      icon: Upload, 
      label: 'Import Project', 
      color: 'bg-green-500',
      onClick: () => console.log('Import project')
    },
    { 
      id: 'template', 
      icon: FileCode2, 
      label: 'Browse Templates', 
      color: 'bg-amber-500',
      onClick: () => navigate('/template-gallery')
    },
    { 
      id: 'settings', 
      icon: Settings, 
      label: 'Settings', 
      color: 'bg-cyan-500',
      onClick: () => navigate('/settings')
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
              <div className={`w-6 h-6 ${action.color} rounded flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform`}>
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
