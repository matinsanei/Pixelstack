import React, { useState, useEffect } from 'react';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';

const AccountSettings = () => {
  const [formData, setFormData] = useState({
    username: 'matinsanei',
    displayName: 'Matin Sanei',
    email: 'matin@example.com',
    secondaryEmail: '',
    language: 'en',
    timezone: 'Asia/Tehran',
    theme: 'system'
  });

  const [saving, setSaving] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [enteredCode, setEnteredCode] = useState('');
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [showTwoFactorModal, setShowTwoFactorModal] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [showPasswordConfirmModal, setShowPasswordConfirmModal] = useState(false);
  const [currentPasswordConfirm, setCurrentPasswordConfirm] = useState('');

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'light';
    setTheme(savedTheme);
    setFormData(prev => ({ ...prev, theme: savedTheme }));
  }, []);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    if (theme === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      root.classList.add(systemTheme);
    } else {
      root.classList.add(theme);
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    if (field === 'theme') {
      setTheme(value);
    }
  };

  const handleSendVerificationCode = () => {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setVerificationCode(code);
    setEnteredCode('');
    setShowVerificationModal(true);
    console.log('Verification code sent to', formData.secondaryEmail, ':', code);
  };

  const handleVerifyCode = () => {
    if (enteredCode === verificationCode) {
      alert('Email verified successfully!');
      setShowVerificationModal(false);
      // Here you could mark the email as verified
    } else {
      alert('Invalid verification code. Please try again.');
    }
  };

  const handleChangePasswordClick = () => {
    setShowPasswordConfirmModal(true);
  };

  const handleConfirmPassword = () => {
    // Mock password verification
    if (currentPasswordConfirm === 'password') { // Mock correct password
      setShowPasswordConfirmModal(false);
      setCurrentPasswordConfirm('');
      setShowChangePasswordModal(true);
    } else {
      alert('Incorrect password. Please try again.');
    }
  };

  const handleChangePassword = () => {
    // Mock password change
    alert('Password changed successfully!');
    setShowChangePasswordModal(false);
  };

  const handleToggleTwoFactor = () => {
    setTwoFactorEnabled(!twoFactorEnabled);
    alert(twoFactorEnabled ? 'Two-factor authentication disabled.' : 'Two-factor authentication enabled.');
    setShowTwoFactorModal(false);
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

            <div className="space-y-2 md:col-span-2">
              <label className="flex items-center space-x-2 text-sm font-medium text-text-primary">
                <Icon name="Mail" size={16} className="text-text-muted" />
                <span>Secondary email address</span>
              </label>
              <input
                type="email"
                value={formData.secondaryEmail}
                onChange={(e) => handleInputChange('secondaryEmail', e.target.value)}
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
                placeholder="Enter your secondary email address (optional)"
              />
              <p className="text-xs text-text-muted flex items-center space-x-1">
                <Icon name="Info" size={12} />
                <span>Secondary email for additional notifications or recovery.</span>
              </p>
              {formData.secondaryEmail && (
                <Button
                  variant="outline"
                  onClick={handleSendVerificationCode}
                  className="mt-2"
                >
                  <Icon name="Mail" size={16} />
                  Send Verification Code
                </Button>
              )}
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
                <div className="p-2 bg-blue-100 rounded-lg dark:bg-blue-900/50">
                  <Icon name="Lock" size={16} className="text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h4 className="font-medium text-text-primary">Change password</h4>
                  <p className="text-sm text-text-secondary">
                    Update your password to keep your account secure.
                  </p>
                </div>
              </div>
              <Button variant="outline" onClick={handleChangePasswordClick}>
                <Icon name="Lock" size={16} />
                Change
              </Button>
            </div>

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

            <div className="flex items-center justify-between p-4 border border-orange-200 bg-orange-50 rounded-lg dark:border-orange-800 dark:bg-orange-900/20 hover:bg-orange-100 dark:hover:bg-orange-900/30 transition-colors duration-200">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-orange-100 rounded-lg dark:bg-orange-900/50">
                  <Icon name="UserX" size={16} className="text-orange-600 dark:text-orange-400" />
                </div>
                <div>
                  <h4 className="font-medium text-orange-900 dark:text-orange-200">Deactivate account</h4>
                  <p className="text-sm text-orange-700 dark:text-orange-300">
                    Temporarily disable your account. You can reactivate it anytime.
                  </p>
                </div>
              </div>
              <Button variant="outline" className="text-orange-600 border-orange-300 hover:bg-orange-50 dark:text-orange-400 dark:border-orange-700 dark:hover:bg-orange-900/20">
                <Icon name="UserX" size={16} />
                Deactivate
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

      {/* Email Verification Modal */}
      {showVerificationModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-surface rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-text-primary mb-4">Verify Secondary Email</h3>
            <p className="text-text-secondary mb-4">
              We've sent a 6-digit verification code to {formData.secondaryEmail}. Please enter it below.
            </p>
            <input
              type="text"
              value={enteredCode}
              onChange={(e) => setEnteredCode(e.target.value)}
              className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200 mb-4"
              placeholder="Enter 6-digit code"
              maxLength={6}
            />
            <div className="flex space-x-3 justify-end">
              <Button variant="ghost" onClick={() => setShowVerificationModal(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleVerifyCode}>
                Verify
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Password Confirmation Modal */}
      {showPasswordConfirmModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-surface rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-text-primary mb-4">Confirm Your Identity</h3>
            <p className="text-text-secondary mb-4">
              For security reasons, please enter your current password to proceed with changing your password.
            </p>
            <input
              type="password"
              value={currentPasswordConfirm}
              onChange={(e) => setCurrentPasswordConfirm(e.target.value)}
              className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200 mb-4"
              placeholder="Enter your current password"
            />
            <div className="flex space-x-3 justify-end">
              <Button variant="ghost" onClick={() => { setShowPasswordConfirmModal(false); setCurrentPasswordConfirm(''); }}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleConfirmPassword}>
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {showChangePasswordModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-surface rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-text-primary mb-4">Change Password</h3>
            <div className="space-y-4">
              <input
                type="password"
                placeholder="Current password"
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
              />
              <input
                type="password"
                placeholder="New password"
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
              />
              <input
                type="password"
                placeholder="Confirm new password"
                className="w-full px-4 py-3 border border-border rounded-lg bg-background text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
              />
            </div>
            <div className="flex space-x-3 justify-end mt-6">
              <Button variant="ghost" onClick={() => setShowChangePasswordModal(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleChangePassword}>
                Change Password
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Two-Factor Authentication Modal */}
      {showTwoFactorModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-surface rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-text-primary mb-4">
              {twoFactorEnabled ? 'Disable' : 'Enable'} Two-Factor Authentication
            </h3>
            <p className="text-text-secondary mb-4">
              {twoFactorEnabled
                ? 'Disabling two-factor authentication will remove the extra security layer from your account.'
                : 'Enable two-factor authentication to add an extra layer of security to your account using an authenticator app.'
              }
            </p>
            <div className="flex space-x-3 justify-end">
              <Button variant="ghost" onClick={() => setShowTwoFactorModal(false)}>
                Cancel
              </Button>
              <Button variant={twoFactorEnabled ? 'outline' : 'primary'} onClick={handleToggleTwoFactor}>
                {twoFactorEnabled ? 'Disable' : 'Enable'}
              </Button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AccountSettings;