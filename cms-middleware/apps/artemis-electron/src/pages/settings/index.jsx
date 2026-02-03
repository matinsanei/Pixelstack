import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Settings as SettingsIcon, 
  User, 
  Globe, 
  Key, 
  Database, 
  Palette, 
  Zap, 
  Bell, 
  Shield, 
  FileText,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Info,
  Plug,
  Server,
  Code2,
  Layout,
  Moon,
  Sun,
  Monitor,
  HardDrive,
  RefreshCw
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';

const Settings = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('general');
  const [hasChanges, setHasChanges] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null); // 'saving', 'saved', 'error'

  // Settings State
  const [settings, setSettings] = useState({
    // General Settings
    general: {
      projectName: 'Artemis',
      autoSave: true,
      autoSaveInterval: 30,
      language: 'en',
      showWelcomeScreen: true
    },
    // Appearance
    appearance: {
      theme: 'system', // 'light', 'dark', 'system'
      colorScheme: 'blue',
      fontSize: 'medium',
      compactMode: false,
      showGridLines: true,
      snapToGrid: true,
      gridSize: 8
    },
    // API Settings
    api: {
      baseUrl: 'http://localhost:3100',
      timeout: 30000,
      retryAttempts: 3,
      enableCaching: true,
      cacheExpiry: 300
    },
    // Plugin Settings
    plugins: {
      autoUpdate: false,
      allowBeta: false,
      pluginDirectory: './plugins',
      enabledPlugins: []
    },
    // Performance
    performance: {
      enableGPUAcceleration: true,
      maxUndoHistory: 50,
      preloadComponents: true,
      lazyLoadAssets: true,
      memoryLimit: 2048
    },
    // Notifications
    notifications: {
      enabled: true,
      desktop: true,
      sound: false,
      buildComplete: true,
      errorAlerts: true
    },
    // Security
    security: {
      requireAuth: false,
      sessionTimeout: 3600,
      encryptStorage: true,
      allowRemoteAccess: false
    },
    // Editor
    editor: {
      tabSize: 2,
      insertSpaces: true,
      wordWrap: true,
      minimap: true,
      autoComplete: true,
      formatOnSave: true
    }
  });

  const tabs = [
    { id: 'general', label: 'General', icon: SettingsIcon },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'api', label: 'API & Backend', icon: Server },
    { id: 'plugins', label: 'Plugins', icon: Plug },
    { id: 'editor', label: 'Code Editor', icon: Code2 },
    { id: 'performance', label: 'Performance', icon: Zap },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security', icon: Shield }
  ];

  const handleSettingChange = (category, key, value) => {
    setSettings(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [key]: value
      }
    }));
    setHasChanges(true);
  };

  const handleSave = async () => {
    setSaveStatus('saving');
    setHasChanges(false);

    try {
      // TODO: Implement actual save to backend/localStorage
      await new Promise(resolve => setTimeout(resolve, 1000));
      localStorage.setItem('artemis-settings', JSON.stringify(settings));
      
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (error) {
      setSaveStatus('error');
      console.error('Failed to save settings:', error);
    }
  };

  const handleReset = () => {
    if (window.confirm('Are you sure you want to reset all settings to default?')) {
      // Reset to defaults
      const defaultSettings = {
        general: {
          projectName: 'Artemis',
          autoSave: true,
          autoSaveInterval: 30,
          language: 'en',
          showWelcomeScreen: true
        },
        appearance: {
          theme: 'system',
          colorScheme: 'blue',
          fontSize: 'medium',
          compactMode: false,
          showGridLines: true,
          snapToGrid: true,
          gridSize: 8
        },
        api: {
          baseUrl: 'http://localhost:3100',
          timeout: 30000,
          retryAttempts: 3,
          enableCaching: true,
          cacheExpiry: 300
        },
        plugins: {
          autoUpdate: false,
          allowBeta: false,
          pluginDirectory: './plugins',
          enabledPlugins: []
        },
        performance: {
          enableGPUAcceleration: true,
          maxUndoHistory: 50,
          preloadComponents: true,
          lazyLoadAssets: true,
          memoryLimit: 2048
        },
        notifications: {
          enabled: true,
          desktop: true,
          sound: false,
          buildComplete: true,
          errorAlerts: true
        },
        security: {
          requireAuth: false,
          sessionTimeout: 3600,
          encryptStorage: true,
          allowRemoteAccess: false
        },
        editor: {
          tabSize: 2,
          insertSpaces: true,
          wordWrap: true,
          minimap: true,
          autoComplete: true,
          formatOnSave: true
        }
      };
      setSettings(defaultSettings);
      setHasChanges(true);
    }
  };

  useEffect(() => {
    // Load settings from localStorage on mount
    const savedSettings = localStorage.getItem('artemis-settings');
    if (savedSettings) {
      try {
        setSettings(JSON.parse(savedSettings));
      } catch (error) {
        console.error('Failed to load settings:', error);
      }
    }
  }, []);

  return (
    <div className="h-full flex flex-col bg-background">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-card/50">
        <div className="flex items-center space-x-3">
          <SettingsIcon className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">Settings</h1>
            <p className="text-sm text-muted-foreground">Customize your Artemis experience</p>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          {saveStatus === 'saved' && (
            <div className="flex items-center space-x-2 text-green-600 dark:text-green-400">
              <CheckCircle2 className="w-4 h-4" />
              <span className="text-sm">Saved successfully</span>
            </div>
          )}
          {saveStatus === 'error' && (
            <div className="flex items-center space-x-2 text-red-600 dark:text-red-400">
              <AlertCircle className="w-4 h-4" />
              <span className="text-sm">Save failed</span>
            </div>
          )}
          
          <Button
            variant="outline"
            onClick={handleReset}
            iconName="RotateCcw"
            iconPosition="left"
            iconSize={16}
          >
            Reset to Default
          </Button>
          
          <Button
            variant={hasChanges ? "default" : "outline"}
            onClick={handleSave}
            disabled={!hasChanges || saveStatus === 'saving'}
            iconName={saveStatus === 'saving' ? 'Loader2' : 'Save'}
            iconPosition="left"
            iconSize={16}
            className={saveStatus === 'saving' ? 'animate-spin' : ''}
          >
            {saveStatus === 'saving' ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <div className="w-64 border-r border-border bg-card/30 overflow-y-auto">
          <div className="p-4 space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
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

        {/* Settings Panel */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-4xl mx-auto p-8">
            {/* General Settings */}
            {activeTab === 'general' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-foreground mb-2">General Settings</h2>
                  <p className="text-sm text-muted-foreground">Configure basic application preferences</p>
                </div>

                <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Project Name
                    </label>
                    <Input
                      value={settings.general.projectName}
                      onChange={(e) => handleSettingChange('general', 'projectName', e.target.value)}
                      placeholder="Enter project name"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Auto Save</label>
                      <p className="text-xs text-muted-foreground">Automatically save changes</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.general.autoSave}
                        onChange={(e) => handleSettingChange('general', 'autoSave', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  {settings.general.autoSave && (
                    <div>
                      <label className="block text-sm font-medium mb-2 text-foreground">
                        Auto Save Interval (seconds)
                      </label>
                      <Input
                        type="number"
                        value={settings.general.autoSaveInterval}
                        onChange={(e) => handleSettingChange('general', 'autoSaveInterval', parseInt(e.target.value))}
                        min={10}
                        max={300}
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Language
                    </label>
                    <Select
                      value={settings.general.language}
                      onChange={(e) => handleSettingChange('general', 'language', e.target.value)}
                    >
                      <option value="en">English</option>
                      <option value="fa">فارسی (Persian)</option>
                      <option value="ar">العربية (Arabic)</option>
                      <option value="es">Español</option>
                      <option value="fr">Français</option>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Show Welcome Screen</label>
                      <p className="text-xs text-muted-foreground">Display welcome screen on startup</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.general.showWelcomeScreen}
                        onChange={(e) => handleSettingChange('general', 'showWelcomeScreen', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* Appearance Settings */}
            {activeTab === 'appearance' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-foreground mb-2">Appearance</h2>
                  <p className="text-sm text-muted-foreground">Customize the look and feel of Artemis</p>
                </div>

                <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Theme Mode
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { value: 'light', label: 'Light', icon: Sun },
                        { value: 'dark', label: 'Dark', icon: Moon },
                        { value: 'system', label: 'System', icon: Monitor }
                      ].map(({ value, label, icon: Icon }) => (
                        <button
                          key={value}
                          onClick={() => handleSettingChange('appearance', 'theme', value)}
                          className={`flex flex-col items-center justify-center p-4 rounded-lg border-2 transition-all ${
                            settings.appearance.theme === value
                              ? 'border-primary bg-primary/10'
                              : 'border-border hover:border-primary/50'
                          }`}
                        >
                          <Icon className="w-6 h-6 mb-2" />
                          <span className="text-sm font-medium">{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Color Scheme
                    </label>
                    <div className="grid grid-cols-4 gap-3">
                      {['blue', 'green', 'purple', 'orange'].map((color) => (
                        <button
                          key={color}
                          onClick={() => handleSettingChange('appearance', 'colorScheme', color)}
                          className={`h-12 rounded-lg border-2 transition-all ${
                            settings.appearance.colorScheme === color
                              ? 'border-primary ring-2 ring-primary/20'
                              : 'border-border hover:border-primary/50'
                          }`}
                          style={{ 
                            backgroundColor: {
                              blue: '#3b82f6',
                              green: '#10b981',
                              purple: '#8b5cf6',
                              orange: '#f97316'
                            }[color]
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Font Size
                    </label>
                    <Select
                      value={settings.appearance.fontSize}
                      onChange={(e) => handleSettingChange('appearance', 'fontSize', e.target.value)}
                    >
                      <option value="small">Small</option>
                      <option value="medium">Medium</option>
                      <option value="large">Large</option>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Compact Mode</label>
                      <p className="text-xs text-muted-foreground">Reduce spacing for more content</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.appearance.compactMode}
                        onChange={(e) => handleSettingChange('appearance', 'compactMode', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Show Grid Lines</label>
                      <p className="text-xs text-muted-foreground">Display grid overlay in canvas</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.appearance.showGridLines}
                        onChange={(e) => handleSettingChange('appearance', 'showGridLines', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Snap to Grid</label>
                      <p className="text-xs text-muted-foreground">Automatically align elements</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.appearance.snapToGrid}
                        onChange={(e) => handleSettingChange('appearance', 'snapToGrid', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  {settings.appearance.snapToGrid && (
                    <div>
                      <label className="block text-sm font-medium mb-2 text-foreground">
                        Grid Size (pixels)
                      </label>
                      <Input
                        type="number"
                        value={settings.appearance.gridSize}
                        onChange={(e) => handleSettingChange('appearance', 'gridSize', parseInt(e.target.value))}
                        min={4}
                        max={32}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* API Settings */}
            {activeTab === 'api' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-foreground mb-2">API & Backend</h2>
                  <p className="text-sm text-muted-foreground">Configure backend connection and API settings</p>
                </div>

                <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Base URL
                    </label>
                    <Input
                      value={settings.api.baseUrl}
                      onChange={(e) => handleSettingChange('api', 'baseUrl', e.target.value)}
                      placeholder="http://localhost:3100"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      The base URL for the Artemis API server
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Request Timeout (ms)
                    </label>
                    <Input
                      type="number"
                      value={settings.api.timeout}
                      onChange={(e) => handleSettingChange('api', 'timeout', parseInt(e.target.value))}
                      min={1000}
                      max={120000}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Retry Attempts
                    </label>
                    <Input
                      type="number"
                      value={settings.api.retryAttempts}
                      onChange={(e) => handleSettingChange('api', 'retryAttempts', parseInt(e.target.value))}
                      min={0}
                      max={10}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Enable Caching</label>
                      <p className="text-xs text-muted-foreground">Cache API responses for better performance</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.api.enableCaching}
                        onChange={(e) => handleSettingChange('api', 'enableCaching', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  {settings.api.enableCaching && (
                    <div>
                      <label className="block text-sm font-medium mb-2 text-foreground">
                        Cache Expiry (seconds)
                      </label>
                      <Input
                        type="number"
                        value={settings.api.cacheExpiry}
                        onChange={(e) => handleSettingChange('api', 'cacheExpiry', parseInt(e.target.value))}
                        min={60}
                        max={3600}
                      />
                    </div>
                  )}

                  <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                    <div className="flex items-start space-x-2">
                      <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                          Connection Status: Connected
                        </p>
                        <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                          Last checked: Just now
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Plugin Settings */}
            {activeTab === 'plugins' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-foreground mb-2">Plugin Management</h2>
                  <p className="text-sm text-muted-foreground">Configure plugin behavior and preferences</p>
                </div>

                <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Auto Update Plugins</label>
                      <p className="text-xs text-muted-foreground">Automatically update plugins to latest version</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.plugins.autoUpdate}
                        onChange={(e) => handleSettingChange('plugins', 'autoUpdate', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Allow Beta Plugins</label>
                      <p className="text-xs text-muted-foreground">Enable installation of beta/experimental plugins</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.plugins.allowBeta}
                        onChange={(e) => handleSettingChange('plugins', 'allowBeta', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Plugin Directory
                    </label>
                    <Input
                      value={settings.plugins.pluginDirectory}
                      onChange={(e) => handleSettingChange('plugins', 'pluginDirectory', e.target.value)}
                      placeholder="./plugins"
                    />
                  </div>

                  <div className="mt-4">
                    <Button
                      variant="outline"
                      onClick={() => navigate('/plugin-dashboard')}
                      iconName="Package"
                      iconPosition="left"
                      iconSize={16}
                      className="w-full"
                    >
                      Open Plugin Dashboard
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Editor Settings */}
            {activeTab === 'editor' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-foreground mb-2">Code Editor</h2>
                  <p className="text-sm text-muted-foreground">Configure code editor preferences</p>
                </div>

                <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Tab Size
                    </label>
                    <Select
                      value={settings.editor.tabSize}
                      onChange={(e) => handleSettingChange('editor', 'tabSize', parseInt(e.target.value))}
                    >
                      <option value={2}>2 spaces</option>
                      <option value={4}>4 spaces</option>
                      <option value={8}>8 spaces</option>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Insert Spaces</label>
                      <p className="text-xs text-muted-foreground">Use spaces instead of tabs</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.editor.insertSpaces}
                        onChange={(e) => handleSettingChange('editor', 'insertSpaces', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Word Wrap</label>
                      <p className="text-xs text-muted-foreground">Wrap long lines</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.editor.wordWrap}
                        onChange={(e) => handleSettingChange('editor', 'wordWrap', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Show Minimap</label>
                      <p className="text-xs text-muted-foreground">Display code minimap overview</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.editor.minimap}
                        onChange={(e) => handleSettingChange('editor', 'minimap', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Auto Complete</label>
                      <p className="text-xs text-muted-foreground">Enable IntelliSense suggestions</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.editor.autoComplete}
                        onChange={(e) => handleSettingChange('editor', 'autoComplete', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Format on Save</label>
                      <p className="text-xs text-muted-foreground">Automatically format code when saving</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.editor.formatOnSave}
                        onChange={(e) => handleSettingChange('editor', 'formatOnSave', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* Performance Settings */}
            {activeTab === 'performance' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-foreground mb-2">Performance</h2>
                  <p className="text-sm text-muted-foreground">Optimize application performance</p>
                </div>

                <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">GPU Acceleration</label>
                      <p className="text-xs text-muted-foreground">Use GPU for rendering (requires restart)</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.performance.enableGPUAcceleration}
                        onChange={(e) => handleSettingChange('performance', 'enableGPUAcceleration', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Max Undo History
                    </label>
                    <Input
                      type="number"
                      value={settings.performance.maxUndoHistory}
                      onChange={(e) => handleSettingChange('performance', 'maxUndoHistory', parseInt(e.target.value))}
                      min={10}
                      max={200}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Preload Components</label>
                      <p className="text-xs text-muted-foreground">Load components in advance for faster access</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.performance.preloadComponents}
                        onChange={(e) => handleSettingChange('performance', 'preloadComponents', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Lazy Load Assets</label>
                      <p className="text-xs text-muted-foreground">Load images and assets on demand</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.performance.lazyLoadAssets}
                        onChange={(e) => handleSettingChange('performance', 'lazyLoadAssets', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Memory Limit (MB)
                    </label>
                    <Input
                      type="number"
                      value={settings.performance.memoryLimit}
                      onChange={(e) => handleSettingChange('performance', 'memoryLimit', parseInt(e.target.value))}
                      min={512}
                      max={8192}
                      step={256}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Notification Settings */}
            {activeTab === 'notifications' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-foreground mb-2">Notifications</h2>
                  <p className="text-sm text-muted-foreground">Control notification preferences</p>
                </div>

                <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Enable Notifications</label>
                      <p className="text-xs text-muted-foreground">Show notifications in app</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.notifications.enabled}
                        onChange={(e) => handleSettingChange('notifications', 'enabled', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  {settings.notifications.enabled && (
                    <>
                      <div className="flex items-center justify-between">
                        <div>
                          <label className="block text-sm font-medium text-foreground">Desktop Notifications</label>
                          <p className="text-xs text-muted-foreground">Show system notifications</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.notifications.desktop}
                            onChange={(e) => handleSettingChange('notifications', 'desktop', e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                        </label>
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <label className="block text-sm font-medium text-foreground">Sound</label>
                          <p className="text-xs text-muted-foreground">Play notification sounds</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.notifications.sound}
                            onChange={(e) => handleSettingChange('notifications', 'sound', e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                        </label>
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <label className="block text-sm font-medium text-foreground">Build Complete</label>
                          <p className="text-xs text-muted-foreground">Notify when build finishes</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.notifications.buildComplete}
                            onChange={(e) => handleSettingChange('notifications', 'buildComplete', e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                        </label>
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <label className="block text-sm font-medium text-foreground">Error Alerts</label>
                          <p className="text-xs text-muted-foreground">Notify on errors and warnings</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.notifications.errorAlerts}
                            onChange={(e) => handleSettingChange('notifications', 'errorAlerts', e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                        </label>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Security Settings */}
            {activeTab === 'security' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-foreground mb-2">Security</h2>
                  <p className="text-sm text-muted-foreground">Manage security and privacy settings</p>
                </div>

                <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Require Authentication</label>
                      <p className="text-xs text-muted-foreground">Require login to access editor</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.security.requireAuth}
                        onChange={(e) => handleSettingChange('security', 'requireAuth', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  {settings.security.requireAuth && (
                    <div>
                      <label className="block text-sm font-medium mb-2 text-foreground">
                        Session Timeout (seconds)
                      </label>
                      <Input
                        type="number"
                        value={settings.security.sessionTimeout}
                        onChange={(e) => handleSettingChange('security', 'sessionTimeout', parseInt(e.target.value))}
                        min={300}
                        max={86400}
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Encrypt Local Storage</label>
                      <p className="text-xs text-muted-foreground">Encrypt sensitive data locally</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.security.encryptStorage}
                        onChange={(e) => handleSettingChange('security', 'encryptStorage', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-foreground">Allow Remote Access</label>
                      <p className="text-xs text-muted-foreground">Enable remote collaboration features</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.security.allowRemoteAccess}
                        onChange={(e) => handleSettingChange('security', 'allowRemoteAccess', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 dark:peer-focus:ring-primary/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
