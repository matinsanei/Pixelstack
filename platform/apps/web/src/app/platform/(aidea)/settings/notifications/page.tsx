'use client';

import { useState } from 'react';

// Reusing the same icons from the previous layout for consistency
const icons = {
  bell: (
    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-gray-400">
      <path d="M9 17c1.1 0 2-.9 2-2H7c0 1.1.9 2 2 2z" />
      <path d="M3 13h12l-1.5-2V8a4.5 4.5 0 00-9 0v3L3 13z" />
    </svg>
  ),
  // Add other icons if needed, though 'bell' is the most relevant here.
  // For example, for the 'Save' button, we can use a checkmark or similar.
  saveCheck: (
    <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" className="text-white">
      <path d="M4 8l3 3 7-7" />
    </svg>
  ),
  allOn: (
    <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" className="text-white">
        <path d="M2 6h12v2H2zM2 10h12v2H2z"/>
    </svg>
  ),
  allOff: (
    <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" className="text-white">
        <path d="M2 6h7M7 10h7"/>
    </svg>
  )
};

// Mocking state for checkboxes
const initialNotificationGroups = [
  {
    title: "Ideas & Workspace",
    description: "Notifications related to your ideas, comments, and workspace activity.",
    items: [
      { label: "New comments on my ideas", email: true, push: true },
      { label: "Someone likes my idea", email: false, push: true },
      { label: "Workspace invitations", email: true, push: true },
      { label: "Idea status changes", email: true, push: false },
    ],
  },
  {
    title: "Community",
    description: "Updates about your community interactions, mentions, and invitations.",
    items: [
      { label: "New followers", email: false, push: true },
      { label: "Mentions in discussions", email: true, push: true },
      { label: "Space invitations", email: true, push: true },
      { label: "Event reminders", email: true, push: false },
    ],
  },
  {
    title: "Marketplace",
    description: "Information about new products, price changes, and your purchases.",
    items: [
      { label: "New products from followed creators", email: true, push: false },
      { label: "Price drops on wishlist items", email: true, push: true },
      { label: "Purchase confirmations", email: true, push: true },
    ],
  },
  {
    title: "System",
    description: "Important system messages, updates, and security alerts.",
    items: [
      { label: "Product updates", email: true, push: false },
      { label: "Security alerts", email: true, push: true },
      { label: "Weekly digest", email: true, push: false },
    ],
  },
];

export default function NotificationsSettingsPage() {
  // Use state to manage checkboxes
  const [notificationGroups, setNotificationGroups] = useState(initialNotificationGroups);
  const [isSaving, setIsSaving] = useState(false);

  // Handler to toggle all notifications for a group
  const toggleAllGroupNotifications = (groupTitle: string, type: 'email' | 'push') => {
    setNotificationGroups(prevGroups =>
      prevGroups.map(group => {
        if (group.title === groupTitle) {
          const allEnabled = group.items.every(item => item[type]);
          return {
            ...group,
            items: group.items.map(item => ({ ...item, [type]: !allEnabled })),
          };
        }
        return group;
      })
    );
  };

  // Handler to toggle individual notification settings
  const toggleNotificationSetting = (groupTitle: string, itemLabel: string, type: 'email' | 'push') => {
    setNotificationGroups(prevGroups =>
      prevGroups.map(group => {
        if (group.title === groupTitle) {
          return {
            ...group,
            items: group.items.map(item =>
              item.label === itemLabel ? { ...item, [type]: !item[type] } : item
            ),
          };
        }
        return group;
      })
    );
  };

  // Handler for "Enable All" and "Disable All"
  const handleQuickAction = (action: 'enable' | 'disable') => {
      const newGroups = notificationGroups.map(group => ({
          ...group,
          items: group.items.map(item => ({
              ...item,
              email: action === 'enable',
              push: action === 'enable',
          }))
      }));
      setNotificationGroups(newGroups);
  };

  // Handler for Save button
  const handleSavePreferences = () => {
    setIsSaving(true);
    // Simulate API call
    setTimeout(() => {
      console.log("Preferences Saved:", notificationGroups);
      setIsSaving(false);
      alert("Notification preferences saved successfully!");
    }, 1500);
  };

  // Check if all email/push notifications are enabled for a group
  const areAllGroupNotificationsEnabled = (group: typeof initialNotificationGroups[0], type: 'email' | 'push') =>
    group.items.every(item => item[type]);

  return (
    <div className="min-h-screen bg-[#0c0c0e] p-10"> {/* Dark background for the page */}

      {/* Header */}
      <div className="mb-10">
        <div className="flex items-center gap-3">
          {icons.bell}
          <h2 className="text-3xl font-bold text-white tracking-tight">Notifications</h2>
        </div>
        <p className="text-sm text-gray-400 mt-2 ml-8">
          Configure your notification settings for a personalized experience.
        </p>
      </div>

      {/* Quick Actions */}
      <div className="flex gap-3 mb-10">
        <button
          onClick={() => handleQuickAction('enable')}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 transition-colors duration-200 shadow-md"
        >
            {icons.allOn}
            Enable All
        </button>
        <button
          onClick={() => handleQuickAction('disable')}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-700 text-gray-300 text-sm font-medium rounded-lg hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-colors duration-200 shadow-md"
        >
            {icons.allOff}
            Disable All
        </button>
      </div>

      {/* Notification Groups */}
      <div className="space-y-8">
        {notificationGroups.map((group) => (
          <section
            key={group.title}
            className="bg-[#141419] rounded-2xl border border-white/10 p-8 backdrop-blur-lg shadow-[0_5px_25px_rgba(0,0,0,0.3)]"
          >
            {/* Section Header */}
            <div className="flex items-center justify-between pb-5 border-b border-white/15 mb-6">
              <div>
                <h3 className="text-xl font-bold text-white mb-1">{group.title}</h3>
                <p className="text-xs text-gray-400 max-w-lg">{group.description}</p>
              </div>
              {/* Group Quick Toggles */}
              <div className="flex gap-3">
                <button
                  onClick={() => toggleAllGroupNotifications(group.title, 'email')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md
                    ${areAllGroupNotificationsEnabled(group, 'email')
                      ? 'bg-purple-600/20 text-purple-300 border border-purple-500/30'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}
                    transition-colors duration-200`}>
                  Email {areAllGroupNotificationsEnabled(group, 'email') ? 'On' : 'Off'}
                </button>
                <button
                  onClick={() => toggleAllGroupNotifications(group.title, 'push')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md
                    ${areAllGroupNotificationsEnabled(group, 'push')
                      ? 'bg-purple-600/20 text-purple-300 border border-purple-500/30'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}
                    transition-colors duration-200`}>
                  Push {areAllGroupNotificationsEnabled(group, 'push') ? 'On' : 'Off'}
                </button>
              </div>
            </div>

            {/* Notification Items */}
            <div className="space-y-5">
              {group.items.map((item, index) => (
                <div key={index} className="flex items-center justify-between group/item">
                  <span className="text-sm text-gray-300">{item.label}</span>
                  <div className="flex gap-4 items-center">
                    {/* Email Toggle */}
                    <label className="relative inline-flex items-center cursor-pointer w-16 h-8">
                      <input
                        type="checkbox"
                        checked={item.email}
                        onChange={() => toggleNotificationSetting(group.title, item.label, 'email')}
                        className="sr-only peer"
                      />
                      <div className="w-full h-full bg-gray-700 rounded-full peer-checked:after:translate-x-full peer-checked:bg-purple-600 after:content-[''] after:absolute after:top-1 after:left-[2px] after:bg-white after:rounded-full after:h-6 after:w-6 after:transition-all peer-hover:ring-2 peer-hover:ring-purple-500/50 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-purple-500 peer-focus:ring-offset-2"></div>
                    </label>

                    {/* Push Toggle */}
                    <label className="relative inline-flex items-center cursor-pointer w-16 h-8">
                      <input
                        type="checkbox"
                        checked={item.push}
                        onChange={() => toggleNotificationSetting(group.title, item.label, 'push')}
                        className="sr-only peer"
                      />
                      <div className="w-full h-full bg-gray-700 rounded-full peer-checked:after:translate-x-full peer-checked:bg-purple-600 after:content-[''] after:absolute after:top-1 after:left-[2px] after:bg-white after:rounded-full after:h-6 after:w-6 after:transition-all peer-hover:ring-2 peer-hover:ring-purple-500/50 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-purple-500 peer-focus:ring-offset-2"></div>
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Save Button */}
      <div className="fixed bottom-8 right-8 z-50">
        <button
          onClick={handleSavePreferences}
          disabled={isSaving}
          className={`
            inline-flex items-center gap-2 px-8 py-3 text-white text-base font-semibold rounded-xl shadow-lg
            transition-all duration-300 ease-in-out
            ${isSaving
              ? 'bg-gray-600 cursor-not-allowed'
              : 'bg-gradient-to-br from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 focus:ring-2 focus:ring-offset-2 focus:ring-purple-500'}
          `}
        >
          {isSaving ? (
            <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
            </svg>
          ) : (
            icons.saveCheck
          )}
          {isSaving ? 'Saving...' : 'Save Preferences'}
        </button>
      </div>
    </div>
  );
}
