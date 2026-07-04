import React, { useState } from 'react';
import { Shield, LogOut, Monitor, LogIn, Lock } from 'lucide-react';

const SecuritySettings = () => {
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [sessions, setSessions] = useState([
    {
      id: 1,
      device: 'Chrome on Windows',
      location: 'Tehran, Iran',
      lastActive: '2 hours ago',
      current: true
    },
    {
      id: 2,
      device: 'Safari on iPhone',
      location: 'Tehran, Iran',
      lastActive: '1 day ago',
      current: false
    }
  ]);

  const [saving, setSaving] = useState(false);

  const handlePasswordChange = (field, value) => {
    setPasswordData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      alert('Passwords do not match');
      return;
    }
    setSaving(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setSaving(false);
    setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
  };

  const handleRevokeSession = (sessionId) => {
    setSessions(prev => prev.filter(session => session.id !== sessionId));
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h2 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">Security settings</h2>
        <p className="text-neutral-500 text-sm mt-1">Manage your account security and authentication</p>
      </div>

      {/* Password Change */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-indigo-500/10 rounded-lg">
            <Lock size={20} className="text-indigo-400" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">Change password</h3>
            <p className="text-sm text-neutral-500">Update your password to keep your account secure</p>
          </div>
        </div>

        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-neutral-300 mb-2">
              Current password
            </label>
            <input
              type="password"
              value={passwordData.currentPassword}
              onChange={(e) => handlePasswordChange('currentPassword', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-300 mb-2">
              New password
            </label>
            <input
              type="password"
              value={passwordData.newPassword}
              onChange={(e) => handlePasswordChange('newPassword', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-300 mb-2">
              Confirm new password
            </label>
            <input
              type="password"
              value={passwordData.confirmPassword}
              onChange={(e) => handlePasswordChange('confirmPassword', e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
              required
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20"
          >
            {saving ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Updating...
              </>
            ) : 'Update password'}
          </button>
        </form>
      </div>

      {/* Two-Factor Authentication */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-violet-500/10 rounded-lg">
            <Shield size={20} className="text-violet-400" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">Two-factor authentication</h3>
            <p className="text-sm text-neutral-500">Add an extra layer of security to your account</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-white/10 rounded-xl gap-4">
          <div>
            <h4 className="font-medium text-white">Authenticator app</h4>
            <p className="text-sm text-neutral-500">
              Use an authenticator app to generate verification codes.
            </p>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-auto">
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
              twoFactorEnabled
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : 'bg-white/5 text-neutral-400 border border-white/10'
            }`}>
              {twoFactorEnabled ? 'Enabled' : 'Disabled'}
            </span>
            <button
              onClick={() => setTwoFactorEnabled(!twoFactorEnabled)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:bg-white/10 hover:text-white transition-colors"
            >
              {twoFactorEnabled ? 'Disable' : 'Enable'}
            </button>
          </div>
        </div>
      </div>

      {/* Active Sessions */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-blue-500/10 rounded-lg">
            <Monitor size={20} className="text-blue-400" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">Active sessions</h3>
            <p className="text-sm text-neutral-500">
              Manage your active sessions across different devices and browsers.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {sessions.map((session) => (
            <div key={session.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-white/10 rounded-xl gap-4">
              <div className="flex items-center gap-3">
                <Monitor size={20} className="text-neutral-500" />
                <div>
                  <p className="font-medium text-white">
                    {session.device}
                    {session.current && (
                      <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        Current
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-neutral-500">
                    {session.location} &middot; Last active {session.lastActive}
                  </p>
                </div>
              </div>
              {!session.current && (
                <button
                  onClick={() => handleRevokeSession(session.id)}
                  className="text-sm text-red-400 hover:text-red-300 transition-colors self-start sm:self-auto"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="pt-4 mt-4 border-t border-white/10">
          <button className="inline-flex items-center gap-2 px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-300 hover:bg-red-500/20 transition-colors">
            <LogOut size={16} />
            Sign out of all devices
          </button>
        </div>
      </div>

      {/* Security Log */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-emerald-500/10 rounded-lg">
            <Shield size={20} className="text-emerald-400" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">Security log</h3>
            <p className="text-sm text-neutral-500">Recent security-related activity on your account</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-3 p-4 border border-white/10 rounded-xl">
            <div className="p-2 bg-emerald-500/10 rounded-lg">
              <Shield size={18} className="text-emerald-400" />
            </div>
            <div>
              <p className="font-medium text-white">Password changed</p>
              <p className="text-sm text-neutral-500">2 days ago &middot; Chrome on Windows</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-4 border border-white/10 rounded-xl">
            <div className="p-2 bg-blue-500/10 rounded-lg">
              <LogIn size={18} className="text-blue-400" />
            </div>
            <div>
              <p className="font-medium text-white">Signed in</p>
              <p className="text-sm text-neutral-500">2 hours ago &middot; Tehran, Iran</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SecuritySettings;
