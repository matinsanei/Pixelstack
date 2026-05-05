import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import SettingsHeader from './SettingsHeader';
import SettingsSidebar from './SettingsSidebar';
import ResetConfirmModal from './tabs//ResetConfirmModal';
import { useTheme } from '../../hooks/useTheme.js';

// Lazy-load tab components for better performance
const GeneralTab = lazy(() => import('./tabs/GeneralTab'));
const AppearanceTab = lazy(() => import('./tabs/AppearanceTab'));
const ApiTab = lazy(() => import('./tabs/ApiTab'));
const PluginsTab = lazy(() => import('./tabs/PluginsTab'));
const EditorTab = lazy(() => import('./tabs/EditorTab'));
const PerformanceTab = lazy(() => import('./tabs/PerformanceTab'));
const NotificationsTab = lazy(() => import('./tabs/NotificationsTab'));
const SecurityTab = lazy(() => import('./tabs/SecurityTab'));

const DEFAULT_SETTINGS = {
  general: {
    projectName: 'Artemis',
    autoSave: true,
    autoSaveInterval: 30,
    language: 'en',
    showWelcomeScreen: true,
  },
  appearance: {
    theme: 'default',
    colorScheme: 'blue',
    fontSize: 'medium',
    compactMode: false,
    showGridLines: true,
    snapToGrid: true,
    gridSize: 8,
  },
  api: {
    baseUrl: 'http://localhost:3100',
    timeout: 30000,
    retryAttempts: 3,
    enableCaching: true,
    cacheExpiry: 300,
  },
  plugins: {
    autoUpdate: false,
    allowBeta: false,
    pluginDirectory: './plugins',
    enabledPlugins: [],
  },
  performance: {
    enableGPUAcceleration: true,
    maxUndoHistory: 50,
    preloadComponents: true,
    lazyLoadAssets: true,
    memoryLimit: 2048,
  },
  notifications: {
    enabled: true,
    desktop: true,
    sound: false,
    buildComplete: true,
    errorAlerts: true,
  },
  security: {
    requireAuth: false,
    sessionTimeout: 3600,
    encryptStorage: true,
    allowRemoteAccess: false,
  },
  editor: {
    tabSize: 2,
    insertSpaces: true,
    wordWrap: true,
    minimap: true,
    autoComplete: true,
    formatOnSave: true,
  },
};

const TABS = {
  general: GeneralTab,
  appearance: AppearanceTab,
  api: ApiTab,
  plugins: PluginsTab,
  editor: EditorTab,
  performance: PerformanceTab,
  notifications: NotificationsTab,
  security: SecurityTab,
};

const loadSettings = () => {
  try {
    const saved = localStorage.getItem('artemis-settings');
    return saved ? JSON.parse(saved) : null;
  } catch {
    toast.error('Failed to parse saved settings, using defaults.');
    return null;
  }
};

const saveSettingsToStorage = (settings) => {
  localStorage.setItem('artemis-settings', JSON.stringify(settings));
  localStorage.setItem('artemis-theme-id', settings.appearance.theme);
};

const getInitialActiveTab = () => {
  return localStorage.getItem('artemis-settings-activeTab') || 'general';
};

const Settings = () => {
  const { changeTheme } = useTheme();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState(getInitialActiveTab);
  const [hasChanges, setHasChanges] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null); // 'saving' | 'saved' | 'error' | null
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Load saved settings and apply theme on mount
  useEffect(() => {
    const savedSettings = loadSettings();
    if (savedSettings) {
      setSettings(savedSettings);
      changeTheme(savedSettings.appearance?.theme || 'default');
    } else {
      changeTheme('default');
    }
  }, [changeTheme]);

  // Persist active tab to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('artemis-settings-activeTab', activeTab);
  }, [activeTab]);

  const handleSettingChange = useCallback((category, key, value) => {
    setSettings((prev) => ({
      ...prev,
      [category]: { ...prev[category], [key]: value },
    }));
    setHasChanges(true);
  }, []);

  const handleSave = useCallback(async () => {
    setSaveStatus('saving');
    try {
      // Simulate async save (you can replace with real API call)
      await new Promise((resolve) => setTimeout(resolve, 300));
      saveSettingsToStorage(settings);
      changeTheme(settings.appearance.theme);
      setSaveStatus('saved');
      setHasChanges(false);
      toast.success('Settings saved successfully');
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (error) {
      setSaveStatus('error');
      toast.error('Failed to save settings');
    }
  }, [settings, changeTheme]);

  const handleReset = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setHasChanges(true);
    setShowResetConfirm(false);
    toast.success('Settings reset to defaults. Save to apply.');
    changeTheme('default');
  }, [changeTheme]);

  const tabProps = useMemo(() => {
    return (category) => ({
      settings: settings[category],
      onChange: (key, value) => handleSettingChange(category, key, value),
    });
  }, [settings, handleSettingChange]);

  const ActiveTabComponent = TABS[activeTab] || GeneralTab;

  return (
    <div className="h-full flex flex-col bg-background">
      <Toaster position="top-right" toastOptions={{ duration: 4000 }} />

      <SettingsHeader
        hasChanges={hasChanges}
        saveStatus={saveStatus}
        onSave={handleSave}
        onReset={() => setShowResetConfirm(true)}
      />

      <div className="flex-1 flex overflow-hidden">
        <SettingsSidebar activeTab={activeTab} onTabChange={setActiveTab} />

        <div className="flex-1 overflow-y-auto">
          <div className="max-w-4xl mx-auto p-8">
            <Suspense fallback={<div className="p-8 text-center">Loading tab...</div>}>
              <ActiveTabComponent {...tabProps(activeTab)} />
            </Suspense>
          </div>
        </div>
      </div>

      {showResetConfirm && (
        <ResetConfirmModal
          onCancel={() => setShowResetConfirm(false)}
          onConfirm={handleReset}
        />
      )}
    </div>
  );
};

export default React.memo(Settings);