import React, { useState, useRef, useEffect } from 'react';
import { Settings, Server, Plug, Code2, ChevronDown } from 'lucide-react';

const TABS = [
  { id: 'general', label: 'General', icon: Settings },
  { id: 'api', label: 'API & Backend', icon: Server },
  { id: 'plugins', label: 'Plugins', icon: Plug },
  { id: 'editor', label: 'Code Editor', icon: Code2 },
];

export default function SettingsSidebar({ activeTab, onTabChange }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef(null);

  const activeTabData = TABS.find(t => t.id === activeTab) || TABS[0];
  const ActiveIcon = activeTabData?.icon || Settings;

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
    <div>
      {/* Desktop sidebar */}
      <div className="hidden md:block w-56 border-r border-white/10 bg-white/[0.02] overflow-y-auto flex-shrink-0">
        <div className="p-3 space-y-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-md transition-all text-sm font-medium ${
                  activeTab === tab.id
                    ? 'bg-white/[0.06] text-white border border-white/[0.1]'
                    : 'text-white/40 hover:text-white/70 hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4" />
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
          className="w-full flex items-center gap-3 px-4 py-3 bg-white/5 border border-white/10 rounded-md text-white transition-colors"
        >
          <ActiveIcon className="w-5 h-5 text-white/50 flex-shrink-0" />
          <span className="font-medium text-sm">{activeTabData?.label}</span>
          <ChevronDown className={`w-4 h-4 text-neutral-500 ml-auto transition-transform ${mobileOpen ? 'rotate-180' : ''}`} />
        </button>

        {mobileOpen && (
          <div className="mt-2 bg-[#111] border border-white/10 rounded-md overflow-hidden shadow-2xl shadow-black/50">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleSelect(tab.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3.5 text-sm font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'bg-white/[0.06] text-white'
                      : 'text-white/40 active:bg-white/[0.04]'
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
    </div>
  );
}
