import React from 'react';
import { DiffEditor as MonacoDiffEditor } from '@monaco-editor/react';
// @ts-expect-error - monaco-editor types not available
import type * as Monaco from 'monaco-editor';
import type { DiffEditorProps } from '../types';

/**
 * Diff Editor Component
 * 
 * Compare two versions of code side-by-side
 * Perfect for Git diffs, before/after comparisons
 * 
 * @example
 * ```tsx
 * <DiffEditor
 *   original={oldCode}
 *   modified={newCode}
 *   language="typescript"
 * />
 * ```
 */
export const DiffEditor: React.FC<DiffEditorProps> = ({
  original,
  modified,
  language = 'typescript',
  theme = 'vs-dark',
  height = '100%',
  readOnly = true,
  onMount,
}) => {
  const handleMount = (
    editor: Monaco.editor.IStandaloneDiffEditor,
    monaco: typeof Monaco
  ) => {
    if (onMount) {
      onMount(editor, monaco);
    }
  };

  return (
    /* @ts-ignore - React version compatibility */
    <MonacoDiffEditor
      original={original}
      modified={modified}
      language={language}
      theme={theme}
      height={height}
      options={{
        readOnly,
        automaticLayout: true,
      }}
      onMount={handleMount as any}
    />
  );
};

export default DiffEditor;
