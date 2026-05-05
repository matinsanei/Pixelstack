import React from 'react';
import ToggleSwitch from '../../../components/ui/ToggleSwitch';

export default function NotificationsTab({ settings, onChange }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground mb-2">Notifications</h2>
        <p className="text-sm text-muted-foreground">Control notification preferences</p>
      </div>

      <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
        <SettingRow label="Enable Notifications" description="Show notifications in app">
          <ToggleSwitch checked={settings.enabled} onChange={(e) => onChange('enabled', e.target.checked)} label="Enable Notifications" />
        </SettingRow>

        {settings.enabled && (
          <>
            <SettingRow label="Desktop Notifications" description="Show system notifications">
              <ToggleSwitch checked={settings.desktop} onChange={(e) => onChange('desktop', e.target.checked)} label="Desktop Notifications" />
            </SettingRow>
            <SettingRow label="Sound" description="Play notification sounds">
              <ToggleSwitch checked={settings.sound} onChange={(e) => onChange('sound', e.target.checked)} label="Sound" />
            </SettingRow>
            <SettingRow label="Build Complete" description="Notify when build finishes">
              <ToggleSwitch checked={settings.buildComplete} onChange={(e) => onChange('buildComplete', e.target.checked)} label="Build Complete" />
            </SettingRow>
            <SettingRow label="Error Alerts" description="Notify on errors and warnings">
              <ToggleSwitch checked={settings.errorAlerts} onChange={(e) => onChange('errorAlerts', e.target.checked)} label="Error Alerts" />
            </SettingRow>
          </>
        )}
      </div>
    </div>
  );
}

function SettingRow({ label, description, children }) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <label className="block text-sm font-medium text-foreground">{label}</label>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}