import React, { useState } from 'react';
import Header from '../../components/ui/Header';
import { User, Settings, Shield, Key, Bell, CreditCard } from 'lucide-react';

// Sub‑components – these will be refactored later to match the dark UI
import ProfileSettings from './components/ProfileSettings';
import AccountSettings from './components/AccountSettings';
import SecuritySettings from './components/SecuritySettings';
import TokenManagement from './components/TokenManagement';
import NotificationSettings from './components/NotificationSettings';
import BillingSettings from './components/BillingSettings';

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'account', label: 'Account', icon: Settings },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'tokens', label: 'Tokens', icon: Key },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'billing', label: 'Billing', icon: CreditCard },
];

const AdminSettings = () => {
  const [activeTab, setActiveTab] = useState('profile');

  const renderTabContent = () => {
    switch (activeTab) {
      case 'profile': return <ProfileSettings />;
      case 'account': return <AccountSettings />;
      case 'security': return <SecuritySettings />;
      case 'tokens': return <TokenManagement />;
      case 'notifications': return <NotificationSettings />;
      case 'billing': return <BillingSettings />;
      default: return <ProfileSettings />;
    }
  };

  return (
    <div className="min-h-screen bg-black flex flex-col">
      <Header />
      <main className="flex-1 pt-20 pb-8">
        <div className="max-w-7xl mx-auto px-6">
          {/* Page header */}
          <div className="mb-8">
            <h1 className="text-3xl font-semibold text-white tracking-tight">Settings</h1>
            <p className="text-neutral-500 text-sm mt-1">Manage your account and platform preferences</p>
          </div>

          <div className="flex flex-col lg:flex-row gap-8">
            {/* Sidebar navigation */}
            <div className="lg:w-56 flex-shrink-0">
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
              <div className="bg-white/[0.03] border border-white/10 rounded-xl p-6">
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