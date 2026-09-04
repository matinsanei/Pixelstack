import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast, { Toaster } from 'react-hot-toast';
import SettingsHeader from './SettingsHeader';
import SettingsSidebar from './SettingsSidebar';
import ResetConfirmModal from './tabs/ResetConfirmModal';

// Lazy-load tab components
const GeneralTab = lazy(() => import('./tabs/GeneralTab'));
const ApiTab = lazy(() => import('./tabs/ApiTab'));
const PluginsTab = lazy(() => import('./tabs/PluginsTab'));
const EditorTab = lazy(() => import('./tabs/EditorTab'));

const DEFAULT_SETTINGS = {
  general: {
    projectName: 'Artemis',
    autoSave: true,
    autoSaveInterval: 30,
    language: 'en',
    showWelcomeScreen: true,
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
  editor: {
    tabSize: 2,
    insertSpaces: true,
    wordWrap: true,
    minimap: true,
    autoComplete: true,
    formatOnSave: true,
  },
  appearance: {
    theme: 'dark',
  },
};

const TABS = {
  general: GeneralTab,
  api: ApiTab,
  plugins: PluginsTab,
  editor: EditorTab,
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
  const saved = localStorage.getItem('artemis-settings-activeTab');
  if (saved && TABS[saved]) return saved;
  return 'general';
};

const spring = { type: 'spring', stiffness: 100, damping: 20 };

const Settings = () => {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState(getInitialActiveTab);
  const [hasChanges, setHasChanges] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Load saved settings
  useEffect(() => {
    const savedSettings = loadSettings();
    if (savedSettings) {
      setSettings(savedSettings);
    }
  }, []);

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
      setSaveStatus('saved');
      setHasChanges(false);
      toast.success('Settings saved successfully');
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (error) {
      setSaveStatus('error');
      toast.error('Failed to save settings');
    }
  }, [settings]);

  const handleReset = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setHasChanges(true);
    setShowResetConfirm(false);
    toast.success('Settings reset to defaults. Save to apply.');
  }, []);

  const tabProps = useMemo(() => {
    return (category) => ({
      settings: settings[category],
      onChange: (key, value) => handleSettingChange(category, key, value),
    });
  }, [settings, handleSettingChange]);

  const ActiveTabComponent = TABS[activeTab] || GeneralTab;

  return (
    <div className="h-screen bg-[#050505] relative overflow-hidden">
      <div className="relative z-10 flex flex-col h-full">
        <Toaster position="top-right" toastOptions={{ duration: 4000 }} />

        <SettingsHeader
          hasChanges={hasChanges}
          saveStatus={saveStatus}
          onSave={handleSave}
          onReset={() => setShowResetConfirm(true)}
        />

        {/* Mobile: dropdown above content */}
        <div className="md:hidden">
          <SettingsSidebar activeTab={activeTab} onTabChange={setActiveTab} />
        </div>

        <div className="flex-1 flex overflow-hidden">
          {/* Desktop: sidebar panel */}
          <div className="hidden md:block">
            <SettingsSidebar activeTab={activeTab} onTabChange={setActiveTab} />
          </div>

          <div className="flex-1 overflow-y-auto">
            <div className="max-w-4xl mx-auto p-4 sm:p-6 md:p-8">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={spring}
                  className="bg-white/[0.03] border border-white/10 rounded-lg p-4 sm:p-6 md:p-8"
                >
                  <Suspense
                    fallback={
                      <div className="flex items-center justify-center py-16">
                        <div className="w-8 h-8 border-2 border-white/20 border-t-white/60 rounded-full animate-spin" />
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