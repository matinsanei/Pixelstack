import React from 'react';
import { Settings as SettingsIcon, Save, RotateCcw, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import Button from '../../components/ui/Button';

export default function SettingsHeader({ hasChanges, saveStatus, onSave, onReset }) {
  return (
    <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-card/50">
      <div className="flex items-center space-x-3">
        <SettingsIcon className="w-6 h-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground">Customize your Artemis experience</p>
        </div>
      </div>

      <div className="flex items-center space-x-2">
        {saveStatus === 'saved' && (
          <div className="flex items-center space-x-2 text-green-600 dark:text-green-400 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4" />
            <span className="text-sm">Saved successfully</span>
          </div>
        )}
        {saveStatus === 'error' && (
          <div className="flex items-center space-x-2 text-red-600 dark:text-red-400 animate-in fade-in">
            <AlertCircle className="w-4 h-4" />
            <span className="text-sm">Save failed</span>
          </div>
        )}

        <Button variant="outline" onClick={onReset} iconName="RotateCcw" iconPosition="left" iconSize={16}>
          Reset to Default
        </Button>

        {saveStatus === 'saving' ? (
          <button
            disabled
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground opacity-70 cursor-not-allowed"
          >
            <Loader2 className="w-4 h-4 animate-spin" />
            Saving...
          </button>
        ) : (
          <Button
            variant={hasChanges ? "default" : "outline"}
            onClick={onSave}
            disabled={!hasChanges}
            iconName="Save"
            iconPosition="left"
            iconSize={16}
          >
            Save Changes
          </Button>
        )}
      </div>
    </div>
  );
}