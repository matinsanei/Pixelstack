import React from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import ToggleSwitch from '../../../components/ui/ToggleSwitch';

export default function PluginsTab({ settings, onChange }) {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground mb-2">Plugin Management</h2>
        <p className="text-sm text-muted-foreground">Configure plugin behavior and preferences</p>
      </div>

      <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-foreground">Auto Update Plugins</label>
            <p className="text-xs text-muted-foreground">Automatically update plugins to latest version</p>
          </div>
          <ToggleSwitch checked={settings.autoUpdate} onChange={(e) => onChange('autoUpdate', e.target.checked)} label="Auto Update Plugins" />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-foreground">Allow Beta Plugins</label>
            <p className="text-xs text-muted-foreground">Enable installation of beta/experimental plugins</p>
          </div>
          <ToggleSwitch checked={settings.allowBeta} onChange={(e) => onChange('allowBeta', e.target.checked)} label="Allow Beta Plugins" />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2 text-foreground">Plugin Directory</label>
          <Input value={settings.pluginDirectory} onChange={(e) => onChange('pluginDirectory', e.target.value)} placeholder="./plugins" />
        </div>

        <div className="mt-4">
          <Button variant="outline" onClick={() => navigate('/plugin-dashboard')} iconName="Package" iconPosition="left" iconSize={16} className="w-full">
            Open Plugin Dashboard
          </Button>
        </div>
      </div>
    </div>
  );
}