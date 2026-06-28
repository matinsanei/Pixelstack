import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast, { Toaster } from 'react-hot-toast';
import SettingsHeader from './SettingsHeader';
import SettingsSidebar from './SettingsSidebar';
import ResetConfirmModal from './tabs//ResetConfirmModal';
import { useTheme } from '../../hooks/useTheme.js';

// Lazy-load tab components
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
    baseUrl: import.meta.env.VITE_API_URL || '',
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

const spring = { type: 'spring', stiffness: 100, damping: 20 };

const Settings = () => {
  const { changeTheme } = useTheme();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState(getInitialActiveTab);
  const [hasChanges, setHasChanges] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Load saved settings and apply theme
  useEffect(() => {
    const savedSettings = loadSettings();
    if (savedSettings) {
      setSettings(savedSettings);
      changeTheme(savedSettings.appearance?.theme || 'default');
    } else {
      changeTheme('default');
    }
  }, [changeTheme]);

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
    <div className="min-h-screen bg-[var(--color-background)] relative">
      {/* Ambient Background Orbs */}
      <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-gradient-to-br from-blue-600/10 to-purple-600/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-emerald-500/10 to-blue-500/10 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />

      <div className="relative z-10 flex flex-col h-full">
        <Toaster position="top-right" toastOptions={{ duration: 4000 }} />

        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring}
        >
          <SettingsHeader
            hasChanges={hasChanges}
            saveStatus={saveStatus}
            onSave={handleSave}
            onReset={() => setShowResetConfirm(true)}
          />
        </motion.div>

        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...spring, delay: 0.1 }}
          >
            <SettingsSidebar activeTab={activeTab} onTabChange={setActiveTab} />
          </motion.div>

          <div className="flex-1 overflow-y-auto">
            <div className="max-w-4xl mx-auto p-4 sm:p-6 md:p-8">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={spring}
                  className="bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-2xl p-6 sm:p-8"
                >
                  <Suspense
                    fallback={
                      <div className="flex items-center justify-center py-16">
                        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                        <span className="ml-3 text-white/50 text-sm">Loading settings...</span>
                      </div>
                    }
                  >
                    <ActiveTabComponent {...tabProps(activeTab)} />
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        <AnimatePresence>
          {showResetConfirm && (
            <ResetConfirmModal
              onCancel={() => setShowResetConfirm(false)}
              onConfirm={handleReset}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default React.memo(Settings);