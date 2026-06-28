import React, { useState, useRef, useEffect } from 'react';
import { SettingsIcon, Palette, Server, Plug, Code2, Zap, Bell, Shield, ChevronDown } from 'lucide-react';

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
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef(null);

  const activeTabData = TABS.find(t => t.id === activeTab);
  const ActiveIcon = activeTabData?.icon;

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (tabId) => {
    onTabChange(tabId);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden md:block w-64 border-r border-purple-500/10 bg-white/[0.02] overflow-y-auto flex-shrink-0">
        <div className="p-4 space-y-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-sm font-medium ${
                  activeTab === tab.id
                    ? 'bg-purple-500/20 text-white border border-purple-500/30'
                    : 'text-white/50 hover:text-white/80 hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile dropdown */}
      <div className="md:hidden px-4 pt-4 pb-2" ref={dropdownRef}>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="w-full flex items-center gap-3 px-4 py-3 bg-white/[0.05] border border-purple-500/20 rounded-xl text-white transition-colors"
        >
          <ActiveIcon className="w-5 h-5 text-purple-400 flex-shrink-0" />
          <span className="font-medium text-sm">{activeTabData?.label}</span>
          <ChevronDown className={`w-4 h-4 text-white/50 ml-auto transition-transform ${mobileOpen ? 'rotate-180' : ''}`} />
        </button>

        {mobileOpen && (
          <div className="mt-2 bg-[#0a0a0f] border border-purple-500/20 rounded-xl overflow-hidden shadow-2xl shadow-black/50">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleSelect(tab.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3.5 text-sm font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'bg-purple-500/20 text-white'
                      : 'text-white/50 active:bg-white/5'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
