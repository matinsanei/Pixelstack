import React, { useState } from 'react';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';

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

  const NotificationSection = ({ title, icon, category, options }) => (
    <div className="space-y-4">
      <div className="flex items-center space-x-2">
        <Icon name={icon} size={20} className="text-text-secondary" />
        <h4 className="text-lg font-medium text-text-primary">{title}</h4>
      </div>

      <div className="space-y-3 ml-7">
        {Object.entries(options).map(([key, enabled]) => (
          <div key={key} className="flex items-center justify-between">
            <div>
              <label className="text-sm font-medium text-text-primary capitalize">
                {key.replace(/([A-Z])/g, ' $1').toLowerCase()}
              </label>
              <p className="text-xs text-text-secondary">
                {getDescription(category, key)}
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={() => handleToggle(category, key)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/25 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-gray-300 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
            </label>
          </div>
        ))}
      </div>
    </div>
  );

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

  return (
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-text-primary mb-2">Notification preferences</h2>
        <p className="text-text-secondary">Choose how you want to be notified about activity</p>
      </div>

      <div className="space-y-8">
        {/* Email Notifications */}
        <NotificationSection
          title="Email notifications"
          icon="Mail"
          category="email"
          options={notifications.email}
        />

        {/* Push Notifications */}
        <NotificationSection
          title="Push notifications"
          icon="Bell"
          category="push"
          options={notifications.push}
        />

        {/* In-App Notifications */}
        <NotificationSection
          title="In-app notifications"
          icon="MessageSquare"
          category="inApp"
          options={notifications.inApp}
        />

        {/* Notification Schedule */}
        <div className="space-y-4">
          <h4 className="text-lg font-medium text-text-primary">Notification schedule</h4>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-sm font-medium text-text-primary">Quiet hours</label>
                <p className="text-xs text-text-secondary">
                  Pause notifications between 10 PM and 8 AM
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  defaultChecked
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/25 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-gray-300 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <label className="text-sm font-medium text-text-primary">Weekend notifications</label>
                <p className="text-xs text-text-secondary">
                  Receive notifications on weekends
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/25 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-gray-300 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </div>
          </div>
        </div>

        {/* Test Notifications */}
        <div className="space-y-4">
          <h4 className="text-lg font-medium text-text-primary">Test notifications</h4>
          <p className="text-text-secondary">
            Send a test notification to verify your settings are working correctly.
          </p>

          <div className="flex space-x-3">
            <Button variant="outline">
              <Icon name="Mail" size={16} />
              Send test email
            </Button>
            <Button variant="outline">
              <Icon name="Bell" size={16} />
              Send test push
            </Button>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end pt-6 border-t border-border">
          <Button
            variant="primary"
            onClick={handleSave}
            disabled={saving}
            className="px-6"
          >
            {saving ? 'Saving...' : 'Save preferences'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NotificationSettings;