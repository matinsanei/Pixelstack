import React from 'react';
import Button from '../../../components/ui/Button';

/**
 * Editor Toolbar
 * Professional toolbar with file info and actions
 */
export function EditorToolbar({ filename, onFormat, onSave, isDirty }) {
  return (
    <div className="flex items-center justify-between h-12 px-4 bg-gray-900 border-b border-gray-800">
      {/* Left: File info */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-blue-500" />
          <span className="text-white font-medium text-sm">{filename}</span>
          {isDirty && (
            <span className="text-xs text-gray-400">(Modified)</span>
          )}
        </div>
        <div className="h-4 w-px bg-gray-700" />
        <span className="text-gray-400 text-xs">TypeScript React</span>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={onFormat}
          iconName="Sparkles"
          iconPosition="left"
          iconSize={14}
          className="h-8 px-3 text-xs text-gray-300 hover:text-white"
        >
          Format Code
        </Button>
        <Button
          variant={isDirty ? "default" : "ghost"}
          size="sm"
          onClick={onSave}
          iconName="Save"
          iconPosition="left"
          iconSize={14}
          className="h-8 px-3 text-xs"
          disabled={!isDirty}
        >
          Save
        </Button>
      </div>
    </div>
  );
}
