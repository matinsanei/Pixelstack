import React from 'react';
import { AlertCircle, Trash2 } from 'lucide-react';

export default function ResetConfirmModal({ onCancel, onConfirm }) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-card p-6 rounded-xl max-w-md w-full mx-4 border border-border">
        <div className="flex items-center gap-3 text-error mb-4">
          <AlertCircle className="w-6 h-6" />
          <h3 className="text-lg font-semibold">Reset Settings</h3>
        </div>
        <p className="text-muted-foreground mb-6">
          Are you sure you want to reset all settings to their default values? You'll need to save to apply changes.
        </p>
        <div className="flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 border border-border rounded-lg hover:bg-muted transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 bg-destructive hover:bg-destructive/90 text-destructive-foreground rounded-lg transition-colors flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" /> Reset All
          </button>
        </div>
      </div>
    </div>
  );
}