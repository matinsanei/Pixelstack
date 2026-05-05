import React from 'react';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import ToggleSwitch from '../../../components/ui/ToggleSwitch';

export default function GeneralTab({ settings, onChange }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground mb-2">General Settings</h2>
        <p className="text-sm text-muted-foreground">Configure basic application preferences</p>
      </div>

      <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
        <div>
          <label className="block text-sm font-medium mb-2 text-foreground">Project Name</label>
          <Input value={settings.projectName} onChange={(e) => onChange('projectName', e.target.value)} placeholder="Enter project name" />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-foreground">Auto Save</label>
            <p className="text-xs text-muted-foreground">Automatically save changes</p>
          </div>
          <ToggleSwitch checked={settings.autoSave} onChange={(e) => onChange('autoSave', e.target.checked)} label="Auto Save" />
        </div>

        {settings.autoSave && (
          <div>
            <label className="block text-sm font-medium mb-2 text-foreground">Auto Save Interval (seconds)</label>
            <Input type="number" value={settings.autoSaveInterval} onChange={(e) => onChange('autoSaveInterval', parseInt(e.target.value))} min={10} max={300} />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium mb-2 text-foreground">Language</label>
          <Select value={settings.language} onChange={(e) => onChange('language', e.target.value)}>
            <option value="en">English</option>
            <option value="fa">فارسی (Persian)</option>
            <option value="ar">العربية (Arabic)</option>
            <option value="es">Español</option>
            <option value="fr">Français</option>
          </Select>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-foreground">Show Welcome Screen</label>
            <p className="text-xs text-muted-foreground">Display welcome screen on startup</p>
          </div>
          <ToggleSwitch checked={settings.showWelcomeScreen} onChange={(e) => onChange('showWelcomeScreen', e.target.checked)} label="Show Welcome Screen" />
        </div>
      </div>
    </div>
  );
}