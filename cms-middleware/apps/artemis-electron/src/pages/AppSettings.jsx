import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Settings, Save, RotateCcw, User, Palette, Database, 
  Bell, Shield, Search, Globe, Moon, Sun, Monitor, 
  Download, Upload, Check, AlertCircle, X, ChevronRight,
  HardDrive, Cloud, Key, Lock, Mail, BellRing, BellOff,
  Eye, EyeOff, Zap, Cpu, Server
} from 'lucide-react';

const AppSettings = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('general');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [toast, setToast] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  // Settings state
  const [settings, setSettings] = useState({
    // General
    projectName: 'Artemis',
    environment: 'production',
    autoSave: true,
    language: 'en',
    
    // Appearance
    theme: 'dark',
    fontSize: 'medium',
    compactMode: false,
    animations: true,
    
    // Account
    fullName: 'John Doe',
    email: 'john.doe@pixelstack.io',
    avatar: null,
    
    // Database
    databaseType: 'postgresql',
    connectionString: 'postgresql://localhost:5432/artemis',
    backupEnabled: true,
    backupFrequency: 'daily',
    
    // Notifications
    emailNotifications: true,
    desktopNotifications: true,
    notificationSound: true,
    dailyDigest: false,
    
    // Security
    twoFactorAuth: false,
    sessionTimeout: 60,
    ipWhitelisting: false,
    auditLogging: true,
  });

  // Original settings for change detection
  const [originalSettings, setOriginalSettings] = useState({ ...settings });

  // Tabs configuration
  const tabs = [
    { id: 'general', label: 'General', icon: Settings, description: 'Basic configuration' },
    { id: 'appearance', label: 'Appearance', icon: Palette, description: 'Theme & display' },
    { id: 'account', label: 'Account', icon: User, description: 'Profile & preferences' },
    { id: 'database', label: 'Database', icon: Database, description: 'Data storage' },
    { id: 'notifications', label: 'Notifications', icon: Bell, description: 'Alerts & updates' },
    { id: 'security', label: 'Security', icon: Shield, description: 'Protection & privacy' },
  ];

  // Show toast notification
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Check for unsaved changes
  useEffect(() => {
    const hasUnsavedChanges = JSON.stringify(settings) !== JSON.stringify(originalSettings);
    setHasChanges(hasUnsavedChanges);
    
    // Browser refresh warning
    const handleBeforeUnload = (e) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [settings, originalSettings]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setShowSearch(true);
      }
      if (e.key === 'Escape') {
        setShowSearch(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [settings, originalSettings]);

  // Filter settings based on search
  const getSearchResults = useCallback(() => {
    if (!searchQuery) return [];
    const query = searchQuery.toLowerCase();
    const results = [];
    
    Object.entries(settings).forEach(([key, value]) => {
      if (key.toLowerCase().includes(query) || String(value).toLowerCase().includes(query)) {
        results.push({ key, value, category: 'general' });
      }
    });
    return results;
  }, [searchQuery, settings]);

  const handleSave = () => {
    setOriginalSettings({ ...settings });
    setHasChanges(false);
    showToast('Settings saved successfully!', 'success');
    
    // Apply theme changes
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else if (settings.theme === 'light') {
      document.documentElement.classList.remove('dark');
    }
  };

  const handleReset = () => {
    if (window.confirm('Are you sure you want to reset all settings to default?')) {
      const defaultSettings = {
        projectName: 'Artemis',
        environment: 'production',
        autoSave: true,
        language: 'en',
        theme: 'dark',
        fontSize: 'medium',
        compactMode: false,
        animations: true,
        fullName: 'John Doe',
        email: 'john.doe@pixelstack.io',
        avatar: null,
        databaseType: 'postgresql',
        connectionString: 'postgresql://localhost:5432/artemis',
        backupEnabled: true,
        backupFrequency: 'daily',
        emailNotifications: true,
        desktopNotifications: true,
        notificationSound: true,
        dailyDigest: false,
        twoFactorAuth: false,
        sessionTimeout: 60,
        ipWhitelisting: false,
        auditLogging: true,
      };
      setSettings(defaultSettings);
      setOriginalSettings(defaultSettings);
      showToast('Settings reset to default', 'info');
    }
  };

  const handleExport = () => {
    const dataStr = JSON.stringify(settings, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = `artemis-settings-${new Date().toISOString()}.json`;
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    showToast('Settings exported successfully', 'success');
  };

  const handleImport = (event) => {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const imported = JSON.parse(e.target.result);
          setSettings({ ...settings, ...imported });
          setOriginalSettings({ ...settings, ...imported });
          showToast('Settings imported successfully', 'success');
        } catch (error) {
          showToast('Invalid settings file', 'error');
        }
      };
      reader.readAsText(file);
    }
  };

  // Render input field based on type
  const renderSettingField = (label, key, type = 'text', options = null) => {
    const value = settings[key];
    const update = (val) => setSettings({ ...settings, [key]: val });
    
    switch (type) {
      case 'toggle':
        return (
          <div className="flex items-center justify-between p-4 rounded-lg bg-gray-50 dark:bg-gray-900/50 hover:bg-gray-100 dark:hover:bg-gray-800/50 transition-all">
            <div>
              <div className="font-medium text-gray-900 dark:text-white">{label}</div>
              <div className="text-sm text-gray-500 dark:text-gray-400">{options?.description}</div>
            </div>
            <button
              onClick={() => update(!value)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                value ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  value ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        );
      
case 'select':
  const opts = Array.isArray(options) ? options : options?.options;
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{label}</label>
      <select
        value={value}
        onChange={(e) => update(e.target.value)}
        className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        {opts?.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  );

      
      default:
        return (
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{label}</label>
            <input
              type={type}
              value={value}
              onChange={(e) => update(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder={options?.placeholder}
            />
          </div>
        );
    }
  };

  const searchResults = getSearchResults();

  return (
    <div className="h-full flex flex-col bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 px-6 py-4 sticky top-0 z-10">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Configure your Artemis workspace preferences
            </p>
          </div>
          
          <div className="flex gap-3">
            <button
              onClick={() => setShowSearch(true)}
              className="hidden md:flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              <Search size={16} />
              <span className="text-sm">Search settings...</span>
              <kbd className="ml-2 px-2 py-0.5 text-xs bg-gray-100 dark:bg-gray-700 rounded">⌘K</kbd>
            </button>
            
            <button
              onClick={handleExport}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              title="Export settings"
            >
              <Download size={16} />
            </button>
            
            <label className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer">
              <Upload size={16} />
              <input type="file" accept=".json" onChange={handleImport} className="hidden" />
            </label>
            
            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              disabled={!hasChanges}
            >
              <RotateCcw size={16} />
              Reset
            </button>
            
            <button
              onClick={handleSave}
              className={`flex items-center gap-2 px-6 py-2 rounded-lg bg-blue-600 text-white transition-all ${
                hasChanges ? 'hover:bg-blue-700 shadow-lg' : 'opacity-50 cursor-not-allowed'
              }`}
              disabled={!hasChanges}
            >
              <Save size={16} />
              Save Changes {hasChanges && '(⌘S)'}
            </button>
          </div>
        </div>
        
        {/* Unsaved changes indicator */}
        {hasChanges && (
          <div className="mt-3 flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400">
            <AlertCircle size={14} />
            <span>You have unsaved changes</span>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <div className="w-64 border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 flex-shrink-0 overflow-y-auto">
          <nav className="p-4 space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all group ${
                    isActive
                      ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 shadow-sm'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  <Icon size={20} className={isActive ? 'text-blue-600 dark:text-blue-400' : ''} />
                  <div className="flex-1 text-left">
                    <div className={`font-medium text-sm ${isActive ? 'text-blue-700 dark:text-blue-400' : ''}`}>
                      {tab.label}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-500">{tab.description}</div>
                  </div>
                  <ChevronRight size={16} className={`opacity-0 group-hover:opacity-100 transition-opacity ${isActive ? 'opacity-100' : ''}`} />
                </button>
              );
            })}
          </nav>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-auto">
          <div className="max-w-4xl mx-auto p-6 space-y-8">
            {/* General Settings */}
            {activeTab === 'general' && (
              <div className="space-y-6">
                <div className="flex items-center gap-3 pb-4 border-b border-gray-200 dark:border-gray-700">
                  <Settings className="text-blue-600 dark:text-blue-400" size={24} />
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white">General Settings</h2>
                </div>
                <div className="space-y-4">
                  {renderSettingField('Project Name', 'projectName', 'text', { placeholder: 'My Project' })}
                  {renderSettingField('Environment', 'environment', 'select', {
                    options: [
                      { value: 'development', label: 'Development' },
                      { value: 'staging', label: 'Staging' },
                      { value: 'production', label: 'Production' },
                    ]
                  })}
                  {renderSettingField('Auto Save', 'autoSave', 'toggle', { description: 'Automatically save changes' })}
                  {renderSettingField('Language', 'language', 'select', {
                    options: [
                      { value: 'en', label: 'English' },
                      { value: 'fa', label: 'فارسی' },
                      { value: 'es', label: 'Español' },
                    ]
                  })}
                </div>
              </div>
            )}

            {/* Appearance Settings */}
            {activeTab === 'appearance' && (
              <div className="space-y-6">
                <div className="flex items-center gap-3 pb-4 border-b border-gray-200 dark:border-gray-700">
                  <Palette className="text-purple-600 dark:text-purple-400" size={24} />
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Appearance</h2>
                </div>
                <div className="space-y-4">
                  {renderSettingField('Theme', 'theme', 'select', {
                    options: [
                      { value: 'light', label: 'Light', icon: Sun },
                      { value: 'dark', label: 'Dark', icon: Moon },
                      { value: 'auto', label: 'Auto', icon: Monitor },
                    ]
                  })}
                  {renderSettingField('Font Size', 'fontSize', 'select', {
                    options: [
                      { value: 'small', label: 'Small' },
                      { value: 'medium', label: 'Medium' },
                      { value: 'large', label: 'Large' },
                    ]
                  })}
                  {renderSettingField('Compact Mode', 'compactMode', 'toggle', { description: 'Reduce spacing for more content' })}
                  {renderSettingField('Animations', 'animations', 'toggle', { description: 'Enable UI animations' })}
                </div>
              </div>
            )}

            {/* Other tabs placeholder */}
            {['account', 'database', 'notifications', 'security'].includes(activeTab) && (
              <div className="text-center py-20">
                <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gray-100 dark:bg-gray-800 mb-4">
                  {activeTab === 'database' && <Database size={32} className="text-gray-600 dark:text-gray-400" />}
                  {activeTab === 'security' && <Shield size={32} className="text-gray-600 dark:text-gray-400" />}
                  {activeTab === 'account' && <User size={32} className="text-gray-600 dark:text-gray-400" />}
                  {activeTab === 'notifications' && <Bell size={32} className="text-gray-600 dark:text-gray-400" />}
                </div>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                  {tabs.find(t => t.id === activeTab)?.label} Settings
                </h3>
                <p className="text-gray-500 dark:text-gray-400">
                  Advanced settings for this section are coming soon
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Search Modal */}
      {showSearch && (
        <div className="fixed inset-0 bg-black/50 flex items-start justify-center z-50 pt-20" onClick={() => setShowSearch(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-2xl w-full mx-4 overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <Search size={20} className="text-gray-400" />
                <input
                  autoFocus
                  type="text"
                  placeholder="Search settings..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="flex-1 bg-transparent outline-none text-gray-900 dark:text-white"
                />
                <kbd className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-700 rounded">ESC</kbd>
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {searchResults.length === 0 ? (
                <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                  No settings found
                </div>
              ) : (
                searchResults.map((result, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setActiveTab(result.category);
                      setShowSearch(false);
                      setSearchQuery('');
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors border-b border-gray-100 dark:border-gray-700"
                  >
                    <div className="font-medium text-gray-900 dark:text-white capitalize">{result.key}</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">{String(result.value)}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 animate-slide-up">
          <div className={`flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg ${
            toast.type === 'success' ? 'bg-green-600' : toast.type === 'error' ? 'bg-red-600' : 'bg-blue-600'
          } text-white`}>
            {toast.type === 'success' && <Check size={18} />}
            {toast.type === 'error' && <AlertCircle size={18} />}
            {toast.type === 'info' && <Bell size={18} />}
            <span className="text-sm">{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default AppSettings;