import React, { useState } from 'react';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';

const AccountSettings = () => {
  const [formData, setFormData] = useState({
    username: 'matinsanei',
    displayName: 'Matin Sanei',
    email: 'matin@example.com',
    language: 'en',
    timezone: 'Asia/Tehran',
    theme: 'system'
  });

  const [saving, setSaving] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));
    setSaving(false);
  };

  const handleExportData = () => {
    // Simulate data export
    const data = JSON.stringify(formData, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'account-data.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-text-primary mb-2">Account settings</h2>
        <p className="text-text-secondary">Manage your account preferences and settings</p>
      </div>

      <div className="space-y-8">
        {/* Account Information */}
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Icon name="User" size={20} className="text-primary" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-text-primary">Account information</h3>
              <p className="text-sm text-text-secondary">Update your personal details and contact information</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="flex items-center space-x-2 text-sm font-medium text-text-primary">
                <Icon name="User" size={16} className="text-text-muted" />
                <span>Username</span>
              </label>
              <input
                type="text"
                value={formData.username}
                onChange={(e) => handleInputChange('username', e.target.value)}
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
                placeholder="Enter your username"
              />
              <p className="text-xs text-text-muted flex items-center space-x-1">
                <Icon name="Info" size={12} />
                <span>Your username is unique and cannot be changed.</span>
              </p>
            </div>

            <div className="space-y-2">
              <label className="flex items-center space-x-2 text-sm font-medium text-text-primary">
                <Icon name="User" size={16} className="text-text-muted" />
                <span>Display name</span>
              </label>
              <input
                type="text"
                value={formData.displayName}
                onChange={(e) => handleInputChange('displayName', e.target.value)}
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
                placeholder="Enter your display name"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <label className="flex items-center space-x-2 text-sm font-medium text-text-primary">
                <Icon name="Mail" size={16} className="text-text-muted" />
                <span>Email address</span>
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
                placeholder="Enter your email address"
              />
            </div>
          </div>
        </div>

        {/* Preferences */}
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-accent/10 rounded-lg">
              <Icon name="Settings" size={20} className="text-accent" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-text-primary">Preferences</h3>
              <p className="text-sm text-text-secondary">Customize your experience and regional settings</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="flex items-center space-x-2 text-sm font-medium text-text-primary">
                <Icon name="Globe" size={16} className="text-text-muted" />
                <span>Language</span>
              </label>
              <select
                value={formData.language}
                onChange={(e) => handleInputChange('language', e.target.value)}
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200 appearance-none"
                style={{ backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e")`, backgroundPosition: 'right 0.5rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.5em 1.5em', paddingRight: '2.5rem' }}
              >
                <option value="en">🇺🇸 English</option>
                <option value="fa">🇮🇷 فارسی</option>
                <option value="es">🇪🇸 Español</option>
                <option value="fr">🇫🇷 Français</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="flex items-center space-x-2 text-sm font-medium text-text-primary">
                <Icon name="Clock" size={16} className="text-text-muted" />
                <span>Timezone</span>
              </label>
              <select
                value={formData.timezone}
                onChange={(e) => handleInputChange('timezone', e.target.value)}
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200 appearance-none"
                style={{ backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e")`, backgroundPosition: 'right 0.5rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.5em 1.5em', paddingRight: '2.5rem' }}
              >
                <option value="Asia/Tehran">🕐 Asia/Tehran (UTC+3:30)</option>
                <option value="UTC">🌍 UTC</option>
                <option value="America/New_York">🕐 America/New_York (UTC-5)</option>
                <option value="Europe/London">🕐 Europe/London (UTC+0)</option>
              </select>
            </div>

            <div className="space-y-2 md:col-span-2">
              <label className="flex items-center space-x-2 text-sm font-medium text-text-primary">
                <Icon name="Monitor" size={16} className="text-text-muted" />
                <span>Theme</span>
              </label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { value: 'light', label: 'Light', icon: 'Sun' },
                  { value: 'dark', label: 'Dark', icon: 'Moon' },
                  { value: 'system', label: 'System', icon: 'Monitor' }
                ].map((theme) => (
                  <button
                    key={theme.value}
                    onClick={() => handleInputChange('theme', theme.value)}
                    className={`flex items-center justify-center space-x-2 p-3 border rounded-lg transition-all duration-200 ${
                      formData.theme === theme.value
                        ? 'border-primary bg-primary/5 text-primary'
                        : 'border-border bg-background text-text-secondary hover:border-primary/50 hover:text-text-primary'
                    }`}
                  >
                    <Icon name={theme.icon} size={16} />
                    <span className="text-sm font-medium">{theme.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Account Actions */}
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-warning/10 rounded-lg">
              <Icon name="AlertTriangle" size={20} className="text-warning" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-text-primary">Account actions</h3>
              <p className="text-sm text-text-secondary">Manage your account data and perform critical actions</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border border-border rounded-lg bg-background/50 hover:bg-background transition-colors duration-200">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-success/10 rounded-lg">
                  <Icon name="Download" size={16} className="text-success" />
                </div>
                <div>
                  <h4 className="font-medium text-text-primary">Export account data</h4>
                  <p className="text-sm text-text-secondary">
                    Download a copy of your account data including profile, settings, and activity.
                  </p>
                </div>
              </div>
              <Button variant="outline" className="hover:bg-success/5 hover:border-success/50">
                <Icon name="Download" size={16} />
                Export
              </Button>
            </div>

            <div className="flex items-center justify-between p-4 border border-red-200 bg-red-50 rounded-lg dark:border-red-800 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors duration-200">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-red-100 rounded-lg dark:bg-red-900/50">
                  <Icon name="Trash2" size={16} className="text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <h4 className="font-medium text-red-900 dark:text-red-200">Delete account</h4>
                  <p className="text-sm text-red-700 dark:text-red-300">
                    Permanently delete your account and all associated data. This action cannot be undone.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                className="text-red-600 border-red-300 hover:bg-red-50 dark:text-red-400 dark:border-red-700 dark:hover:bg-red-900/20"
                onClick={() => setShowDeleteModal(true)}
              >
                <Icon name="Trash2" size={16} />
                Delete account
              </Button>
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Icon name="Save" size={20} className="text-primary" />
              </div>
              <div>
                <h4 className="font-medium text-text-primary">Save changes</h4>
                <p className="text-sm text-text-secondary">
                  Your changes will be saved and applied immediately.
                </p>
              </div>
            </div>
            <Button
              variant="primary"
              onClick={handleSave}
              disabled={saving}
              className="px-8 py-3 hover:shadow-lg transition-all duration-200"
            >
              {saving ? (
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Saving...</span>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <Icon name="Save" size={16} />
                  <span>Save changes</span>
                </div>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Delete Account Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-surface rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-text-primary mb-4">Delete account</h3>
            <p className="text-text-secondary mb-6">
              Are you sure you want to delete your account? This action cannot be undone and will permanently delete all your data.
            </p>
            <div className="flex space-x-3 justify-end">
              <Button variant="ghost" onClick={() => setShowDeleteModal(false)}>
                Cancel
              </Button>
              <Button variant="outline" className="text-red-600 border-red-300 dark:text-red-400 dark:border-red-700">
                Delete account
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountSettings;