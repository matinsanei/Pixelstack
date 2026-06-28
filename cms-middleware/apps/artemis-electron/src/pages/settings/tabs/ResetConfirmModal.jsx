import React from 'react';
import { AlertCircle, Trash2 } from 'lucide-react';

export default function ResetConfirmModal({ onCancel, onConfirm }) {
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-[#111] border border-white/10 p-6 rounded-2xl max-w-md w-full">
        <div className="flex items-center gap-3 text-red-400 mb-4">
          <AlertCircle className="w-6 h-6" />
          <h3 className="text-lg font-semibold text-white">Reset Settings</h3>
        </div>
        <p className="text-neutral-400 mb-6">
          Are you sure you want to reset all settings to their default values? You'll need to save to apply changes.
        </p>
        <div className="flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 border border-white/10 rounded-xl text-neutral-400 hover:text-white hover:bg-white/5 transition-all text-sm"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl hover:bg-red-500/20 transition-all flex items-center gap-2 text-sm font-medium"
          >
            <Trash2 className="w-4 h-4" /> Reset All
          </button>
        </div>
      </div>
    </div>
  );
}
