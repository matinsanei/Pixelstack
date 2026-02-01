import React, { useState, useCallback } from 'react';
import { MonacoEditor } from '@artemis/editor';
import { FileTree } from './components/FileTree';
import { EditorToolbar } from './components/EditorToolbar';
import Icon from '../../components/AppIcon';

/**
 * Code Editor Page
 * 
 * Professional code editor with:
 * - Monaco editor with custom theme
 * - File tree sidebar with icons
 * - Modern toolbar
 * - Status bar
 * - Syntax highlighting
 */
export default function CodeEditorPage() {
  const [code, setCode] = useState(`// Welcome to Artemis Code Editor! 🚀
// Professional TypeScript React development environment

import React, { useState, useCallback } from 'react';

interface ButtonProps {
  label: string;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  className?: string;
}

export const Button: React.FC<ButtonProps> = ({
  label,
  onClick,
  variant = 'primary',
  disabled = false,
  className = ''
}) => {
  const baseStyles = 'px-4 py-2 rounded-lg font-medium transition-all duration-200';
  
  const variantStyles = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800',
    secondary: 'bg-gray-200 text-gray-900 hover:bg-gray-300 active:bg-gray-400',
    ghost: 'bg-transparent text-gray-700 hover:bg-gray-100 active:bg-gray-200'
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={\`
        \${baseStyles}
        \${variantStyles[variant]}
        \${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        \${className}
      \`}
    >
      {label}
    </button>
  );
};

// Example usage
export default function App() {
  const [count, setCount] = useState(0);

  const handleClick = useCallback(() => {
    setCount(prev => prev + 1);
  }, []);

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Counter: {count}</h1>
      <Button 
        label="Increment" 
        onClick={handleClick}
        variant="primary"
      />
    </div>
  );
}
`);

  const [selectedFile, setSelectedFile] = useState('App.tsx');
  const [isDirty, setIsDirty] = useState(false);
  const [cursorPosition, setCursorPosition] = useState({ line: 1, column: 1 });

  const handleCodeChange = useCallback((newCode) => {
    setCode(newCode);
    setIsDirty(true);
  }, []);

  const handleFormat = useCallback(() => {
    console.log('Formatting code...');
    // In real implementation: call Monaco's format action
  }, []);

  const handleSave = useCallback(() => {
    console.log('Saving file...');
    setIsDirty(false);
    // In real implementation: save to file system
  }, []);

  const handleEditorMount = useCallback((editor, monaco) => {
    // Track cursor position
    editor.onDidChangeCursorPosition((e) => {
      setCursorPosition({
        line: e.position.lineNumber,
        column: e.position.column
      });
    });

    // Custom syntax highlighting theme
    monaco.editor.defineTheme('artemis-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'C586C0' },
        { token: 'string', foreground: 'CE9178' },
        { token: 'number', foreground: 'B5CEA8' },
        { token: 'type', foreground: '4EC9B0' },
        { token: 'class', foreground: '4EC9B0' },
        { token: 'function', foreground: 'DCDCAA' },
        { token: 'variable', foreground: '9CDCFE' },
      ],
      colors: {
        'editor.background': '#0f1419',
        'editor.foreground': '#E6EDF3',
        'editor.lineHighlightBackground': '#1c1f26',
        'editor.selectionBackground': '#264F78',
        'editorCursor.foreground': '#0078D4',
        'editorLineNumber.foreground': '#6E7681',
        'editorLineNumber.activeForeground': '#E6EDF3',
      }
    });

    monaco.editor.setTheme('artemis-dark');
  }, []);

  return (
    <div className="flex h-screen bg-gray-950">
      {/* File Tree Sidebar */}
      <div className="w-64 bg-gray-900 border-r border-gray-800 flex flex-col">
        {/* Sidebar Header */}
        <div className="h-12 flex items-center justify-between px-4 border-b border-gray-800">
          <div className="flex items-center gap-2">
            <Icon name="FolderTree" size={16} className="text-gray-400" />
            <h2 className="text-white font-medium text-sm">Explorer</h2>
          </div>
          <button className="text-gray-400 hover:text-white p-1 rounded hover:bg-gray-800 transition-colors">
            <Icon name="Plus" size={14} />
          </button>
        </div>
        
        {/* File Tree */}
        <div className="flex-1 overflow-hidden">
          <FileTree
            selectedFile={selectedFile}
            onFileSelect={setSelectedFile}
          />
        </div>
      </div>

      {/* Editor Panel */}
      <div className="flex-1 flex flex-col">
        {/* Toolbar */}
        <EditorToolbar
          filename={selectedFile}
          onFormat={handleFormat}
          onSave={handleSave}
          isDirty={isDirty}
        />

        {/* Monaco Editor */}
        <div className="flex-1 relative">
          <MonacoEditor
            value={code}
            language="typescript"
            theme="artemis-dark"
            onChange={handleCodeChange}
            onMount={handleEditorMount}
            options={{
              fontSize: 14,
              fontFamily: "'Fira Code', 'JetBrains Mono', 'Consolas', monospace",
              minimap: { enabled: true },
              lineNumbers: 'on',
              wordWrap: 'off',
              folding: true,
              matchBrackets: 'always',
              scrollBeyondLastLine: false,
              renderWhitespace: 'selection',
              cursorBlinking: 'smooth',
              cursorSmoothCaretAnimation: 'on',
              smoothScrolling: true,
              formatOnPaste: true,
              formatOnType: true,
              tabSize: 2,
              insertSpaces: true,
            }}
          />
        </div>

        {/* Status Bar */}
        <div className="h-7 bg-gray-900 border-t border-gray-800 flex items-center justify-between px-4 text-xs">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Icon name="GitBranch" size={12} className="text-gray-400" />
              <span className="text-gray-300">main</span>
            </div>
            <div className="flex items-center gap-2">
              <Icon name="Circle" size={8} className="text-green-500" />
              <span className="text-gray-400">TypeScript React</span>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <span className="text-gray-400">
              Ln {cursorPosition.line}, Col {cursorPosition.column}
            </span>
            <span className="text-gray-400">UTF-8</span>
            <span className="text-gray-400">LF</span>
          </div>
        </div>
      </div>
    </div>
  );
}
