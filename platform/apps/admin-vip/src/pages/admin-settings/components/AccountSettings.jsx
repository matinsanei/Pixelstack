import React, { useState, useEffect } from 'react';
import { User, Settings, Globe, Clock, Monitor, Sun, Moon, Lock, Download, UserX, Trash2, Save, Info, Mail, AlertTriangle } from 'lucide-react';
import { getAccessToken } from '../../../services/authStore';

const API_URL = import.meta.env.VITE_ADMIN_API_URL || '';

const AccountSettings = () => {
  const [formData, setFormData] = useState({
    username: '',
    displayName: '',
    email: '',
    secondaryEmail: '',
    language: 'en',
    timezone: 'Asia/Tehran',
    theme: 'system'
  });

  const [saving, setSaving] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [enteredCode, setEnteredCode] = useState('');
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [showTwoFactorModal, setShowTwoFactorModal] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    setTheme(savedTheme);
    setFormData(prev => ({ ...prev, theme: savedTheme }));

    const loadProfile = async () => {
      try {
        const token = getAccessToken();
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const [meRes, settingsRes] = await Promise.all([
          fetch(`${API_URL}/api/auth/me`, { headers, credentials: 'include' }),
          fetch(`${API_URL}/api/me/settings`, { headers, credentials: 'include' }),
        ]);
        const meData = meRes.ok ? await meRes.json().catch(() => null) : null;
        const settingsData = settingsRes.ok ? await settingsRes.json().catch(() => null) : null;
        const u = meData?.user || meData?.data;
        const s = settingsData?.settings;
        if (u || s) {
          setFormData(prev => ({
            ...prev,
            ...(u ? {
              username: u.username || u.email?.split('@')[0] || '',
              displayName: [s?.firstName, s?.lastName].filter(Boolean).join(' ') || [u.firstName, u.lastName].filter(Boolean).join(' ') || u.name || '',
              email: u.email || '',
            } : {}),
            ...(s ? {
              ...(s.secondaryEmail ? { secondaryEmail: s.secondaryEmail } : {}),
              ...(s.language ? { language: s.language } : {}),
              ...(s.theme ? { theme: s.theme } : {}),
            } : {}),
          }));
        }
      } catch {
        // ignore profile load failure
      }
    };
    loadProfile();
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

  const handleSendVerificationCode = async () => {
    if (sendingCode) return;
    if (!formData.secondaryEmail?.trim()) {
      alert('Please enter a secondary email address.');
      return;
    }
    setSendingCode(true);
    const requestedEmail = formData.secondaryEmail.trim();
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/me/secondary-email/send-code`, {
        method: 'POST',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ email: requestedEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to send verification code');
      setVerificationEmail(requestedEmail);
      setEnteredCode('');
      setShowVerificationModal(true);
    } catch (err) {
      alert(err.message || 'Unable to send verification code.');
    } finally {
      setSendingCode(false);
    }
  };

  const handleVerifyCode = async () => {
    if (verifying) return;
    if (!enteredCode.trim()) {
      alert('Please enter the verification code.');
      return;
    }
    setVerifying(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/me/secondary-email/verify`, {
        method: 'POST',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ email: (verificationEmail || formData.secondaryEmail.trim()), code: enteredCode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || 'Invalid verification code.');
      alert('Email verified successfully!');
      setShowVerificationModal(false);
    } catch (err) {
      alert(err.message || 'Invalid verification code. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleChangePasswordClick = () => {
    setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setShowChangePasswordModal(true);
  };

  const handleChangePassword = async () => {
    if (changingPassword) return;
    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      alert('Please fill in all password fields.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      alert('New passwords do not match.');
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      alert('New password must be at least 8 characters.');
      return;
    }
    setChangingPassword(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/me/password`, {
        method: 'POST',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to change password');
      alert('Password changed successfully!');
      setShowChangePasswordModal(false);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      alert(err.message || 'Failed to change password.');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleToggleTwoFactor = () => {
    setTwoFactorEnabled(!twoFactorEnabled);
    alert(twoFactorEnabled ? 'Two-factor authentication disabled.' : 'Two-factor authentication enabled.');
    setShowTwoFactorModal(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = getAccessToken();
      const nameParts = formData.displayName.trim().split(/\s+/).filter(Boolean);
      const payload = {
        language: formData.language,
        theme: formData.theme,
        ...(nameParts.length > 0 ? {
          firstName: nameParts[0],
          lastName: nameParts.slice(1).join(' '),
        } : {}),
      };
      const res = await fetch(`${API_URL}/api/me/settings`, {
        method: 'PATCH',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to save settings');
      alert('Settings saved successfully!');
    } catch (err) {
      alert(err.message || 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportData = () => {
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
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h2 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">Account settings</h2>
        <p className="text-neutral-500 text-sm mt-1">Manage your account preferences and settings</p>
      </div>

      {/* Account Information */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-indigo-500/10 rounded-lg">
            <User size={20} className="text-indigo-400" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">Account information</h3>
            <p className="text-sm text-neutral-500">Update your personal details and contact information</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-300">
              <User size={16} className="text-neutral-500" />
              <span>Username</span>
            </label>
            <input
              type="text"
              value={formData.username}
              onChange={(e) => handleInputChange('username', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              placeholder="Enter your username"
            />
            <p className="text-xs text-neutral-600 flex items-center gap-1">
              <Info size={12} />
              <span>Your username is unique and cannot be changed.</span>
            </p>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-300">
              <User size={16} className="text-neutral-500" />
              <span>Display name</span>
            </label>
            <input
              type="text"
              value={formData.displayName}
              onChange={(e) => handleInputChange('displayName', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              placeholder="Enter your display name"
            />
          </div>

          <div className="space-y-2 md:col-span-2">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-300">
              <Mail size={16} className="text-neutral-500" />
              <span>Email address</span>
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => handleInputChange('email', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              placeholder="Enter your email address"
            />
          </div>

          <div className="space-y-2 md:col-span-2">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-300">
              <Mail size={16} className="text-neutral-500" />
              <span>Secondary email address</span>
            </label>
            <input
              type="email"
              value={formData.secondaryEmail}
              onChange={(e) => handleInputChange('secondaryEmail', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              placeholder="Enter your secondary email address (optional)"
            />
            <p className="text-xs text-neutral-600 flex items-center gap-1">
              <Info size={12} />
              <span>Secondary email for additional notifications or recovery.</span>
            </p>
            {formData.secondaryEmail && (
              <button
                type="button"
                onClick={handleSendVerificationCode}
                disabled={sendingCode}
                className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Mail size={16} />
                {sendingCode ? 'Sending...' : 'Send Verification Code'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Preferences */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-violet-500/10 rounded-lg">
            <Settings size={20} className="text-violet-400" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">Preferences</h3>
            <p className="text-sm text-neutral-500">Customize your experience and regional settings</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-300">
              <Globe size={16} className="text-neutral-500" />
              <span>Language</span>
            </label>
            <select
              value={formData.language}
              onChange={(e) => handleInputChange('language', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all appearance-none"
              style={{ backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e")`, backgroundPosition: 'right 0.5rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.5em 1.5em', paddingRight: '2.5rem' }}
            >
              <option value="en">English</option>
              <option value="fa">فارسی</option>
              <option value="es">Español</option>
              <option value="fr">Français</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-300">
              <Clock size={16} className="text-neutral-500" />
              <span>Timezone</span>
            </label>
            <select
              value={formData.timezone}
              onChange={(e) => handleInputChange('timezone', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all appearance-none"
              style={{ backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e")`, backgroundPosition: 'right 0.5rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.5em 1.5em', paddingRight: '2.5rem' }}
            >
              <option value="Asia/Tehran">Asia/Tehran (UTC+3:30)</option>
              <option value="UTC">UTC</option>
              <option value="America/New_York">America/New_York (UTC-5)</option>
              <option value="Europe/London">Europe/London (UTC+0)</option>
            </select>
          </div>

          <div className="space-y-2 md:col-span-2">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-300">
              <Monitor size={16} className="text-neutral-500" />
              <span>Theme</span>
            </label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { value: 'light', label: 'Light', Icon: Sun },
                { value: 'dark', label: 'Dark', Icon: Moon },
                { value: 'system', label: 'System', Icon: Monitor }
              ].map((t) => (
                <button
                  key={t.value}
                  onClick={() => handleInputChange('theme', t.value)}
                  className={`flex items-center justify-center gap-2 p-3 rounded-xl text-sm font-medium transition-all border ${
                    formData.theme === t.value
                      ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
                      : 'bg-white/5 text-neutral-400 border-white/10 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <t.Icon size={16} />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Account Actions */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-amber-500/10 rounded-lg">
            <AlertTriangle size={20} className="text-amber-400" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">Account actions</h3>
            <p className="text-sm text-neutral-500">Manage your account data and perform critical actions</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-white/10 rounded-xl bg-white/[0.02] hover:bg-white/[0.04] transition-colors gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <Lock size={16} className="text-blue-400" />
              </div>
              <div>
                <h4 className="font-medium text-white">Change password</h4>
                <p className="text-sm text-neutral-500">Update your password to keep your account secure.</p>
              </div>
            </div>
            <button onClick={handleChangePasswordClick} className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:bg-white/10 hover:text-white transition-colors self-start sm:self-auto">
              <Lock size={16} />
              Change
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-white/10 rounded-xl bg-white/[0.02] hover:bg-white/[0.04] transition-colors gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500/10 rounded-lg">
                <Download size={16} className="text-emerald-400" />
              </div>
              <div>
                <h4 className="font-medium text-white">Export account data</h4>
                <p className="text-sm text-neutral-500">Download a copy of your account data including profile, settings, and activity.</p>
              </div>
            </div>
            <button onClick={handleExportData} className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:bg-white/10 hover:text-white transition-colors self-start sm:self-auto">
              <Download size={16} />
              Export
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-orange-500/20 rounded-xl bg-orange-500/5 hover:bg-orange-500/10 transition-colors gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-500/10 rounded-lg">
                <UserX size={16} className="text-orange-400" />
              </div>
              <div>
                <h4 className="font-medium text-orange-300">Deactivate account</h4>
                <p className="text-sm text-neutral-500">Temporarily disable your account. You can reactivate it anytime.</p>
              </div>
            </div>
            <button
              onClick={() => alert('Account deactivation must be performed by a platform administrator.')}
              className="inline-flex items-center gap-2 px-4 py-2 bg-orange-500/10 border border-orange-500/20 rounded-xl text-sm text-orange-300 hover:bg-orange-500/20 transition-colors self-start sm:self-auto"
            >
              <UserX size={16} />
              Deactivate
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-red-500/20 rounded-xl bg-red-500/5 hover:bg-red-500/10 transition-colors gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-500/10 rounded-lg">
                <Trash2 size={16} className="text-red-400" />
              </div>
              <div>
                <h4 className="font-medium text-red-300">Delete account</h4>
                <p className="text-sm text-neutral-500">Permanently delete your account and all associated data. This action cannot be undone.</p>
              </div>
            </div>
            <button onClick={() => setShowDeleteModal(true)} className="inline-flex items-center gap-2 px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-300 hover:bg-red-500/20 transition-colors self-start sm:self-auto">
              <Trash2 size={16} />
              Delete account
            </button>
          </div>
        </div>
      </div>

      {/* Save Button */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/10 rounded-lg">
              <Save size={20} className="text-indigo-400" />
            </div>
            <div>
              <h4 className="font-medium text-white">Save changes</h4>
              <p className="text-sm text-neutral-500">Your changes will be saved and applied immediately.</p>
            </div>
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-8 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20 self-start sm:self-auto"
          >
            {saving ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Saving...</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Save size={16} />
                <span>Save changes</span>
              </div>
            )}
          </button>
        </div>
      </div>

      {/* Delete Account Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1a1a2e] rounded-2xl p-6 max-w-md w-full border border-white/10">
            <h3 className="text-lg font-semibold text-white mb-4">Delete account</h3>
            <p className="text-neutral-400 mb-6">
              Are you sure you want to delete your account? This action cannot be undone and will permanently delete all your data.
            </p>
            <div className="flex flex-wrap gap-3 justify-end">
              <button onClick={() => setShowDeleteModal(false)} className="px-4 py-2 text-sm text-neutral-400 hover:text-white transition-colors">
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  alert('Account deletion must be performed by a platform administrator.');
                }}
                className="px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-300 hover:bg-red-500/20 transition-colors"
              >
                Delete account
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Email Verification Modal */}
      {showVerificationModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1a1a2e] rounded-2xl p-6 max-w-md w-full border border-white/10">
            <h3 className="text-lg font-semibold text-white mb-4">Verify Secondary Email</h3>
            <p className="text-neutral-400 mb-4">
              We've sent a 6-digit verification code to {formData.secondaryEmail}. Please enter it below.
            </p>
            <input
              type="text"
              value={enteredCode}
              onChange={(e) => setEnteredCode(e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all mb-4"
              placeholder="Enter 6-digit code"
              maxLength={6}
            />
            <div className="flex flex-wrap gap-3 justify-end">
              <button onClick={() => setShowVerificationModal(false)} className="px-4 py-2 text-sm text-neutral-400 hover:text-white transition-colors">
                Cancel
              </button>
              <button onClick={handleVerifyCode} className="px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors">
                Verify
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {showChangePasswordModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1a1a2e] rounded-2xl p-6 max-w-md w-full border border-white/10">
            <h3 className="text-lg font-semibold text-white mb-4">Change Password</h3>
            <div className="space-y-4">
              <input
                type="password"
                value={passwordForm.currentPassword}
                onChange={(e) => setPasswordForm(prev => ({ ...prev, currentPassword: e.target.value }))}
                placeholder="Current password"
                className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              />
              <input
                type="password"
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm(prev => ({ ...prev, newPassword: e.target.value }))}
                placeholder="New password"
                className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              />
              <input
                type="password"
                value={passwordForm.confirmPassword}
                onChange={(e) => setPasswordForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                placeholder="Confirm new password"
                className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              />
            </div>
            <div className="flex flex-wrap gap-3 justify-end mt-6">
              <button onClick={() => setShowChangePasswordModal(false)} className="px-4 py-2 text-sm text-neutral-400 hover:text-white transition-colors">
                Cancel
              </button>
              <button onClick={handleChangePassword} className="px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors">
                Change Password
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Two-Factor Authentication Modal */}
      {showTwoFactorModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1a1a2e] rounded-2xl p-6 max-w-md w-full border border-white/10">
            <h3 className="text-lg font-semibold text-white mb-4">
              {twoFactorEnabled ? 'Disable' : 'Enable'} Two-Factor Authentication
            </h3>
            <p className="text-neutral-400 mb-4">
              {twoFactorEnabled
                ? 'Disabling two-factor authentication will remove the extra security layer from your account.'
                : 'Enable two-factor authentication to add an extra layer of security to your account using an authenticator app.'
              }
            </p>
            <div className="flex flex-wrap gap-3 justify-end">
              <button onClick={() => setShowTwoFactorModal(false)} className="px-4 py-2 text-sm text-neutral-400 hover:text-white transition-colors">
                Cancel
              </button>
              <button onClick={handleToggleTwoFactor} className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
                twoFactorEnabled
                  ? 'bg-white/5 border border-white/10 text-neutral-300 hover:bg-white/10'
                  : 'bg-indigo-500 hover:bg-indigo-400 text-white'
              }`}>
                {twoFactorEnabled ? 'Disable' : 'Enable'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountSettings;
