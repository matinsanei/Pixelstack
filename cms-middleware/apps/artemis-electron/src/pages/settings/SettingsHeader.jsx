import React from 'react';
import { Settings as SettingsIcon, Save, RotateCcw, Loader2, Check, AlertCircle } from 'lucide-react';

export default function SettingsHeader({ hasChanges, saveStatus, onSave, onReset }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 sm:px-6 py-4 border-b border-white/[0.08] gap-3">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-white/[0.04] border border-white/[0.08] rounded-lg">
          <SettingsIcon className="w-5 h-5 text-white/50" />
        </div>
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-white">Settings</h1>
          <p className="text-xs sm:text-sm text-neutral-500">Customize your Artemis experience</p>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {saveStatus === 'saved' && (
          <div className="flex items-center gap-2 text-emerald-400">
            <Check className="w-4 h-4" />
            <span className="text-sm">Saved</span>
          </div>
        )}
        {saveStatus === 'error' && (
          <div className="flex items-center gap-2 text-red-400">
            <AlertCircle className="w-4 h-4" />
            <span className="text-sm">Failed</span>
          </div>
        )}

        <button
          onClick={onReset}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm text-neutral-400 hover:text-white bg-white/5 border border-white/10 rounded-md hover:bg-white/10 transition-all"
        >
          <RotateCcw className="w-4 h-4" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        {saveStatus === 'saving' ? (
          <button
            disabled
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-white/[0.06] text-white/50 border border-white/[0.1] opacity-70 cursor-not-allowed text-sm"
          >
            <Loader2 className="w-4 h-4 animate-spin" />
            Saving...
          </button>
        ) : (
          <button
            onClick={onSave}
            disabled={!hasChanges}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
              hasChanges
                ? 'bg-white/[0.08] hover:bg-white/[0.12] text-white'
                : 'bg-white/[0.04] border border-white/[0.08] text-white/30'
            }`}
          >
            <Save className="w-4 h-4" />
            Save
          </button>
        )}
      </div>
    </div>
  );
}
