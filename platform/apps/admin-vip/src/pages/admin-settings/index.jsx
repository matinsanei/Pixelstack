import React, { useState } from 'react';
import Header from '../../components/ui/Header';
import Footer from '../../components/ui/Footer';
import Button from '../../components/ui/Button';
import Icon from '../../components/AppIcon';
import ProfileSettings from './components/ProfileSettings';
import AccountSettings from './components/AccountSettings';
import SecuritySettings from './components/SecuritySettings';
import NotificationSettings from './components/NotificationSettings';
import BillingSettings from './components/BillingSettings';
import TokenManagement from './components/TokenManagement';

const AdminSettings = () => {
  const [activeTab, setActiveTab] = useState('profile');

  const tabs = [
    { id: 'profile', label: 'Profile', icon: 'User' },
    { id: 'account', label: 'Account', icon: 'Settings' },
    { id: 'security', label: 'Security', icon: 'Shield' },
    { id: 'tokens', label: 'Tokens', icon: 'Key' },
    { id: 'notifications', label: 'Notifications', icon: 'Bell' },
    { id: 'billing', label: 'Billing', icon: 'CreditCard' },
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'profile':
        return <ProfileSettings />;
      case 'account':
        return <AccountSettings />;
      case 'security':
        return <SecuritySettings />;
      case 'tokens':
        return <TokenManagement />;
      case 'notifications':
        return <NotificationSettings />;
      case 'billing':
        return <BillingSettings />;
      default:
        return <ProfileSettings />;
    }
  };

  return (
    <div className="min-h-screen bg-background text-text-primary flex flex-col">
      <Header />
      <main className="pt-16 flex-1 pb-8">
        <div className="max-w-7xl mx-auto px-3 py-8">
          {/* Page Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-text-primary mb-2">Settings</h1>
            <p className="text-text-secondary">Manage your account settings and preferences</p>
          </div>

          <div className="flex flex-col lg:flex-row gap-8">
            {/* Mini Navigation Panel */}
            <div className="lg:w-64 flex-shrink-0">
              <div className="sticky top-24 bg-surface rounded-xl border border-border overflow-hidden shadow-lg">
                <div className="p-4 border-b border-border">
                  <h2 className="text-lg font-semibold text-text-primary">Settings</h2>
                  <p className="text-sm text-text-secondary">Quick navigation</p>
                </div>
                <nav className="p-2">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full px-3 py-3 text-left flex items-center space-x-3 rounded-lg transition-all duration-200 ${
                        activeTab === tab.id
                          ? 'bg-primary/10 border border-primary/20 text-primary shadow-sm'
                          : 'text-text-primary hover:bg-surface-hover hover:text-primary'
                      }`}
                    >
                      <div className={`p-2 rounded-lg ${
                        activeTab === tab.id
                          ? 'bg-primary/20'
                          : 'bg-surface-hover'
                      }`}>
                        <Icon name={tab.icon} size={16} />
                      </div>
                      <div className="flex-1">
                        <span className="font-medium text-sm">{tab.label}</span>
                        {activeTab === tab.id && (
                          <div className="w-full h-0.5 bg-primary rounded-full mt-1"></div>
                        )}
                      </div>
                    </button>
                  ))}
                </nav>
                <div className="p-4 border-t border-border">
                  <div className="flex items-center space-x-2 text-xs text-text-muted">
                    <Icon name="Info" size={12} />
                    <span>Navigate between sections</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 min-w-0">
              <div className="bg-surface rounded-lg border border-border">
                {renderTabContent()}
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default AdminSettings;