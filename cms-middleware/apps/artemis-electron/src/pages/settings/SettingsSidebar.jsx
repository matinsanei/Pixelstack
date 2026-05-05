import React from 'react';
import { SettingsIcon, Palette, Server, Plug, Code2, Zap, Bell, Shield } from 'lucide-react';

const TABS = [
  { id: 'general', label: 'General', icon: SettingsIcon },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'api', label: 'API & Backend', icon: Server },
  { id: 'plugins', label: 'Plugins', icon: Plug },
  { id: 'editor', label: 'Code Editor', icon: Code2 },
  { id: 'performance', label: 'Performance', icon: Zap },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: Shield },
];

export default function SettingsSidebar({ activeTab, onTabChange }) {
  return (
    <div className="w-64 border-r border-border bg-card/30 overflow-y-auto flex-shrink-0">
      <div className="p-4 space-y-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-all ${
                activeTab === tab.id
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="font-medium">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}