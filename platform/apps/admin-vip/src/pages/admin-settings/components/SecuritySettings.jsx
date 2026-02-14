import React, { useState } from 'react';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';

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
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-text-primary mb-2">Security settings</h2>
        <p className="text-text-secondary">Manage your account security and authentication</p>
      </div>

      <div className="space-y-8">
        {/* Password Change */}
        <div className="space-y-6">
          <h3 className="text-lg font-semibold text-text-primary">Change password</h3>

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                Current password
              </label>
              <input
                type="password"
                value={passwordData.currentPassword}
                onChange={(e) => handlePasswordChange('currentPassword', e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                New password
              </label>
              <input
                type="password"
                value={passwordData.newPassword}
                onChange={(e) => handlePasswordChange('newPassword', e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                Confirm new password
              </label>
              <input
                type="password"
                value={passwordData.confirmPassword}
                onChange={(e) => handlePasswordChange('confirmPassword', e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                required
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={saving}
              className="px-6"
            >
              {saving ? 'Updating...' : 'Update password'}
            </Button>
          </form>
        </div>

        {/* Two-Factor Authentication */}
        <div className="space-y-6">
          <h3 className="text-lg font-semibold text-text-primary">Two-factor authentication</h3>

          <div className="flex items-center justify-between p-4 border border-border rounded-lg">
            <div>
              <h4 className="font-medium text-text-primary">Authenticator app</h4>
              <p className="text-sm text-text-secondary">
                Use an authenticator app to generate verification codes.
              </p>
            </div>
            <div className="flex items-center space-x-3">
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                twoFactorEnabled
                  ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                  : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200'
              }`}>
                {twoFactorEnabled ? 'Enabled' : 'Disabled'}
              </span>
              <Button
                variant="outline"
                onClick={() => setTwoFactorEnabled(!twoFactorEnabled)}
              >
                {twoFactorEnabled ? 'Disable' : 'Enable'}
              </Button>
            </div>
          </div>
        </div>

        {/* Active Sessions */}
        <div className="space-y-6">
          <h3 className="text-lg font-semibold text-text-primary">Active sessions</h3>
          <p className="text-text-secondary">
            Manage your active sessions across different devices and browsers.
          </p>

          <div className="space-y-4">
            {sessions.map((session) => (
              <div key={session.id} className="flex items-center justify-between p-4 border border-border rounded-lg">
                <div className="flex items-center space-x-3">
                  <Icon name="Monitor" size={20} className="text-text-secondary" />
                  <div>
                    <p className="font-medium text-text-primary">
                      {session.device}
                      {session.current && (
                        <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                          Current
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-text-secondary">
                      {session.location} • Last active {session.lastActive}
                    </p>
                  </div>
                </div>
                {!session.current && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRevokeSession(session.id)}
                    className="text-red-600 hover:text-red-700"
                  >
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-border">
            <Button variant="outline" className="text-red-600 border-red-300 hover:bg-red-50 dark:text-red-400 dark:border-red-700 dark:hover:bg-red-900/20">
              <Icon name="LogOut" size={16} />
              Sign out of all devices
            </Button>
          </div>
        </div>

        {/* Security Log */}
        <div className="space-y-6">
          <h3 className="text-lg font-semibold text-text-primary">Security log</h3>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border border-border rounded-lg">
              <div className="flex items-center space-x-3">
                <Icon name="Shield" size={20} className="text-green-600" />
                <div>
                  <p className="font-medium text-text-primary">Password changed</p>
                  <p className="text-sm text-text-secondary">2 days ago • Chrome on Windows</p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between p-4 border border-border rounded-lg">
              <div className="flex items-center space-x-3">
                <Icon name="LogIn" size={20} className="text-blue-600" />
                <div>
                  <p className="font-medium text-text-primary">Signed in</p>
                  <p className="text-sm text-text-secondary">2 hours ago • Tehran, Iran</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SecuritySettings;