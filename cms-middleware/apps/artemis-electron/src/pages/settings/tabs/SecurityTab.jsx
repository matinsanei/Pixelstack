import React from 'react';
import Input from '../../../components/ui/Input';
import ToggleSwitch from '../../../components/ui/ToggleSwitch';

export default function SecurityTab({ settings, onChange }) {
  return (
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
          <ToggleSwitch checked={settings.requireAuth} onChange={(e) => onChange('requireAuth', e.target.checked)} label="Require Authentication" />
        </div>

        {settings.requireAuth && (
          <div>
            <label className="block text-sm font-medium mb-2 text-foreground">Session Timeout (seconds)</label>
            <Input type="number" value={settings.sessionTimeout} onChange={(e) => onChange('sessionTimeout', parseInt(e.target.value))} min={300} max={86400} />
          </div>
        )}

        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-foreground">Encrypt Local Storage</label>
            <p className="text-xs text-muted-foreground">Encrypt sensitive data locally</p>
          </div>
          <ToggleSwitch checked={settings.encryptStorage} onChange={(e) => onChange('encryptStorage', e.target.checked)} label="Encrypt Local Storage" />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-foreground">Allow Remote Access</label>
            <p className="text-xs text-muted-foreground">Enable remote collaboration features</p>
          </div>
          <ToggleSwitch checked={settings.allowRemoteAccess} onChange={(e) => onChange('allowRemoteAccess', e.target.checked)} label="Allow Remote Access" />
        </div>
      </div>
    </div>
  );
}