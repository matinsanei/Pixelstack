import React, { useState } from 'react';
import { Mail, Bell, MessageSquare, Send } from 'lucide-react';

const NotificationSettings = () => {
  const [notifications, setNotifications] = useState({
    email: {
      marketing: true,
      security: true,
      updates: false,
      newsletters: false
    },
    push: {
      alerts: true,
      reminders: true,
      updates: false
    },
    inApp: {
      mentions: true,
      replies: true,
      follows: false,
      likes: false
    }
  });

  const [saving, setSaving] = useState(false);

  const handleToggle = (category, type) => {
    setNotifications(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [type]: !prev[category][type]
      }
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setSaving(false);
  };

  const getDescription = (category, type) => {
    const descriptions = {
      email: {
        marketing: 'Receive emails about new features and promotions',
        security: 'Get notified about security-related events',
        updates: 'Updates about your account and services',
        newsletters: 'Weekly newsletter with industry insights'
      },
      push: {
        alerts: 'Critical alerts and system notifications',
        reminders: 'Reminders for important tasks and deadlines',
        updates: 'Updates about system changes and maintenance'
      },
      inApp: {
        mentions: 'When someone mentions you in comments',
        replies: 'When someone replies to your comments',
        follows: 'When someone follows your profile',
        likes: 'When someone likes your content'
      }
    };
    return descriptions[category]?.[type] || '';
  };

  const NotificationSection = ({ title, icon: Icon, category, options }) => (
    <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <Icon size={20} className="text-neutral-400" />
        <h4 className="text-base sm:text-lg font-medium text-white">{title}</h4>
      </div>

      <div className="space-y-4">
        {Object.entries(options).map(([key, enabled]) => (
          <div key={key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <label className="text-sm font-medium text-white capitalize">
                {key.replace(/([A-Z])/g, ' $1').toLowerCase()}
              </label>
              <p className="text-xs text-neutral-500">
                {getDescription(category, key)}
              </p>
            </div>
            <button
              onClick={() => handleToggle(category, key)}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors self-start sm:self-auto ${
                enabled ? 'bg-indigo-500' : 'bg-white/10'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform mt-0.5 ${
                  enabled ? 'translate-x-5.5 ml-5' : 'translate-x-0.5 ml-0.5'
                }`}
              />
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h2 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">Notification preferences</h2>
        <p className="text-neutral-500 text-sm mt-1">Choose how you want to be notified about activity</p>
      </div>

      {/* Email Notifications */}
      <NotificationSection
        title="Email notifications"
        icon={Mail}
        category="email"
        options={notifications.email}
      />

      {/* Push Notifications */}
      <NotificationSection
        title="Push notifications"
        icon={Bell}
        category="push"
        options={notifications.push}
      />

      {/* In-App Notifications */}
      <NotificationSection
        title="In-app notifications"
        icon={MessageSquare}
        category="inApp"
        options={notifications.inApp}
      />

      {/* Notification Schedule */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <h4 className="text-base sm:text-lg font-medium text-white mb-4">Notification schedule</h4>

        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <label className="text-sm font-medium text-white">Quiet hours</label>
              <p className="text-xs text-neutral-500">
                Pause notifications between 10 PM and 8 AM
              </p>
            </div>
            <button className="relative inline-flex h-6 w-11 flex-shrink-0 rounded-full bg-indigo-500 transition-colors self-start sm:self-auto">
              <span className="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform translate-x-5 ml-5 mt-0.5" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <label className="text-sm font-medium text-white">Weekend notifications</label>
              <p className="text-xs text-neutral-500">
                Receive notifications on weekends
              </p>
            </div>
            <button className="relative inline-flex h-6 w-11 flex-shrink-0 rounded-full bg-white/10 transition-colors self-start sm:self-auto">
              <span className="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform translate-x-0.5 ml-0.5 mt-0.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Test Notifications */}
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 sm:p-6">
        <h4 className="text-base sm:text-lg font-medium text-white mb-2">Test notifications</h4>
        <p className="text-neutral-500 text-sm mb-4">
          Send a test notification to verify your settings are working correctly.
        </p>

        <div className="flex flex-wrap gap-3">
          <button className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:bg-white/10 hover:text-white transition-colors">
            <Mail size={16} />
            Send test email
          </button>
          <button className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:bg-white/10 hover:text-white transition-colors">
            <Bell size={16} />
            Send test push
          </button>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end pt-4 border-t border-white/10">
        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20"
        >
          {saving ? 'Saving...' : 'Save preferences'}
        </button>
      </div>
    </div>
  );
};

export default NotificationSettings;
