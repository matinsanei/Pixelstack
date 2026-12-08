import React from 'react';
import Editor from '@monaco-editor/react';

export default function CodeViewer({ code }) {
  return (
    <Editor
      height="100%"
      defaultLanguage="typescript"
      theme="vs-dark"
      value={code || ''}
      options={{
        fontSize: 13,
        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        lineNumbers: 'on',
        readOnly: true,
        cursorStyle: 'line-thin',
        automaticLayout: true,
        tabSize: 2,
        wordWrap: 'on',
        padding: { top: 12 },
        renderLineHighlight: 'none',
        bracketPairColorization: { enabled: true },
        guides: { bracketPairs: true },
        overviewRulerBorder: false,
        hideCursorInOverviewRuler: true,
        scrollbar: { vertical: 'hidden' },
      }}
    />
  );
}
