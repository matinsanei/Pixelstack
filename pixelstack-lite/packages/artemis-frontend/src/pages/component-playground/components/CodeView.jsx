import React, { useState, useEffect } from 'react';
import { Copy, Check, Download } from 'lucide-react';
import { MonacoEditor } from '@artemis/editor';
import { generateCode } from '@artemis/codegen/generator';

/**
 * CodeView - Display generated code with syntax highlighting
 */
export default function CodeView({ component, props }) {
  const [generatedCode, setGeneratedCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [codeFormat, setCodeFormat] = useState('tsx'); // 'tsx' | 'jsx'
  const [styleApproach, setStyleApproach] = useState('tailwind'); // 'tailwind' | 'inline' | 'css-modules'

  // Generate code when component/props change
  useEffect(() => {
    if (!component) {
      setGeneratedCode('// Select a component to generate code');
      return;
    }

    try {
      const result = generateCode(
        { [component.id]: component },
        component.id,
        {
          language: codeFormat,
          typescript: codeFormat === 'tsx',
          styleApproach,
          componentName: 'GeneratedComponent',
          includeImports: true,
          format: true,
          includeComments: true,
        }
      );

      if (result.errors.length > 0) {
        setGeneratedCode(`// Generation errors:\n// ${result.errors.join('\n// ')}`);
      } else {
        setGeneratedCode(result.code);
      }
    } catch (error) {
      setGeneratedCode(`// Error generating code:\n// ${error.message}`);
    }
  }, [component, props, codeFormat, styleApproach]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([generatedCode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GeneratedComponent.${codeFormat}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full flex flex-col bg-gray-50 dark:bg-gray-900">
      {/* Toolbar */}
      <div className="h-12 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          {/* Format Selector */}
          <select
            value={codeFormat}
            onChange={(e) => setCodeFormat(e.target.value)}
            className="px-2 py-1 text-xs border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
          >
            <option value="tsx">TypeScript (.tsx)</option>
            <option value="jsx">JavaScript (.jsx)</option>
          </select>

          {/* Style Approach Selector */}
          <select
            value={styleApproach}
            onChange={(e) => setStyleApproach(e.target.value)}
            className="px-2 py-1 text-xs border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
          >
            <option value="tailwind">Tailwind CSS</option>
            <option value="inline">Inline Styles</option>
            <option value="css-modules">CSS Modules</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {/* Copy Button */}
          <button
            onClick={handleCopy}
            className="px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors flex items-center gap-1.5"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-green-500" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy
              </>
            )}
          </button>

          {/* Download Button */}
          <button
            onClick={handleDownload}
            className="px-3 py-1.5 text-xs font-medium text-white bg-blue-500 hover:bg-blue-600 rounded transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>
        </div>
      </div>

      {/* Code Editor */}
      <div className="flex-1 overflow-hidden">
        <MonacoEditor
          value={generatedCode}
          language={codeFormat === 'tsx' ? 'typescript' : 'javascript'}
          theme="vs-dark"
          options={{
            readOnly: true,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            fontSize: 13,
            lineNumbers: 'on',
            renderWhitespace: 'selection',
            folding: true,
            wordWrap: 'on',
          }}
        />
      </div>

      {/* Footer Info */}
      <div className="h-8 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 flex items-center px-4 text-xs text-gray-500 dark:text-gray-400">
        {generatedCode.split('\n').length} lines • {generatedCode.length} characters
      </div>
    </div>
  );
}
