import React from 'react';
import Select from '../../../components/ui/Select';
import ToggleSwitch from '../../../components/ui/ToggleSwitch';

export default function EditorTab({ settings, onChange }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground mb-2">Code Editor</h2>
        <p className="text-sm text-muted-foreground">Configure code editor preferences</p>
      </div>

      <div className="space-y-4 bg-card p-6 rounded-lg border border-border">
        <div>
          <label className="block text-sm font-medium mb-2 text-foreground">Tab Size</label>
          <Select value={settings.tabSize} onChange={(e) => onChange('tabSize', parseInt(e.target.value))}>
            <option value={2}>2 spaces</option>
            <option value={4}>4 spaces</option>
            <option value={8}>8 spaces</option>
          </Select>
        </div>

        <SettingRow label="Insert Spaces" description="Use spaces instead of tabs">
          <ToggleSwitch checked={settings.insertSpaces} onChange={(e) => onChange('insertSpaces', e.target.checked)} label="Insert Spaces" />
        </SettingRow>

        <SettingRow label="Word Wrap" description="Wrap long lines">
          <ToggleSwitch checked={settings.wordWrap} onChange={(e) => onChange('wordWrap', e.target.checked)} label="Word Wrap" />
        </SettingRow>

        <SettingRow label="Show Minimap" description="Display code minimap overview">
          <ToggleSwitch checked={settings.minimap} onChange={(e) => onChange('minimap', e.target.checked)} label="Show Minimap" />
        </SettingRow>

        <SettingRow label="Auto Complete" description="Enable IntelliSense suggestions">
          <ToggleSwitch checked={settings.autoComplete} onChange={(e) => onChange('autoComplete', e.target.checked)} label="Auto Complete" />
        </SettingRow>

        <SettingRow label="Format on Save" description="Automatically format code when saving">
          <ToggleSwitch checked={settings.formatOnSave} onChange={(e) => onChange('formatOnSave', e.target.checked)} label="Format on Save" />
        </SettingRow>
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