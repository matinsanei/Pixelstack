import React, { useState, useRef, useEffect } from 'react';
import Header from '../../components/ui/Header';
import { LayoutDashboard, Database, HardDrive, Server, Users, RefreshCw, AlertTriangle, Shield, Link2, Activity, ChevronDown, Key } from 'lucide-react';

import OverviewTab from './tabs/OverviewTab';
import BackupsTab from './tabs/BackupsTab';
import DatabaseTab from './tabs/DatabaseTab';
import RedisTab from './tabs/RedisTab';
import WorkersTab from './tabs/WorkersTab';
import LogsTab from './tabs/LogsTab';
import FailoverTab from './tabs/FailoverTab';
import AuthTab from './tabs/AuthTab';
import IntegrationsTab from './tabs/IntegrationsTab';
import EnvironmentTab from './tabs/EnvironmentTab';
import SignInMethodsTab from './tabs/SignInMethodsTab';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'backups', label: 'Backups', icon: HardDrive },
  { id: 'database', label: 'Database', icon: Database },
  { id: 'redis', label: 'Redis', icon: Server },
  { id: 'workers', label: 'Workers', icon: Cpu },
  { id: 'logs', label: 'Logs', icon: Activity },
  { id: 'failover', label: 'Failover & Chaos', icon: AlertTriangle },
  { id: 'auth', label: 'Access & Audit', icon: Shield },
  { id: 'signin', label: 'Sign-in Methods', icon: Key },
  { id: 'integrations', label: 'Integrations', icon: Link2 },
  { id: 'environment', label: 'Environment', icon: Shield },
];

function Cpu(props) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect width="16" height="16" x="4" y="4" rx="2" /><rect width="6" height="6" x="9" y="9" rx="1" /><path d="M15 2v2" /><path d="M15 20v2" /><path d="M2 15h2" /><path d="M2 9h2" /><path d="M20 15h2" /><path d="M20 9h2" /><path d="M9 2v2" /><path d="M9 20v2" />
    </svg>
  );
}

const AdminSettings = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeTabData = TABS.find(t => t.id === activeTab);
  const ActiveIcon = activeTabData?.icon;

  const handleTabSelect = (tabId) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview': return <OverviewTab />;
      case 'backups': return <BackupsTab />;
      case 'database': return <DatabaseTab />;
      case 'redis': return <RedisTab />;
      case 'workers': return <WorkersTab />;
      case 'logs': return <LogsTab />;
      case 'failover': return <FailoverTab />;
      case 'auth': return <AuthTab />;
      case 'signin': return <SignInMethodsTab />;
      case 'integrations': return <IntegrationsTab />;
      case 'environment': return <EnvironmentTab />;
      default: return <OverviewTab />;
    }
  };

  return (
    <div className="min-h-screen bg-black flex flex-col">
      <Header />
      <main className="flex-1 pt-20 pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="mb-6 sm:mb-8">
            <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">System Settings</h1>
            <p className="text-neutral-500 text-sm mt-1">Platform operations, backups, database, and infrastructure control</p>
          </div>

          {/* Mobile: dropdown tab selector */}
          <div className="lg:hidden mb-6" ref={dropdownRef}>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-full flex items-center gap-3 px-4 py-3 bg-white/[0.05] border border-white/10 rounded-xl active:bg-white/[0.08] transition-colors"
            >
              <ActiveIcon className="w-5 h-5 text-indigo-400 flex-shrink-0" />
              <span className="text-white font-medium text-sm">{activeTabData?.label}</span>
              <ChevronDown className={`w-4 h-4 text-neutral-500 ml-auto transition-transform ${mobileMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {mobileMenuOpen && (
              <div className="mt-2 bg-[#111] border border-white/10 rounded-xl overflow-hidden shadow-2xl shadow-black/50 max-h-80 overflow-y-auto">
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => handleTabSelect(tab.id)}
                      className={`w-full flex items-center gap-3 px-4 py-3.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-indigo-500/20 text-indigo-300'
                          : 'text-neutral-400 active:bg-white/5'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
            {/* Desktop: sidebar navigation */}
            <div className="hidden lg:block lg:w-56 flex-shrink-0">
              <nav className="space-y-1 sticky top-28">
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                          : 'text-neutral-400 hover:text-white hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {tab.label}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Main content area */}
            <div className="flex-1 min-w-0">
              <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
                {renderTabContent()}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AdminSettings;
