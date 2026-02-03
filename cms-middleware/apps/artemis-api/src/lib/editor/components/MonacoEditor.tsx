import React, { useRef, useEffect, useState, useCallback } from 'react';
import Editor from '@monaco-editor/react';
// @ts-expect-error - monaco-editor types not available
import type * as Monaco from 'monaco-editor';
import type {
  MonacoEditorProps,
  EditorMarker,
} from '../types';

/**
 * Monaco Code Editor Component
 * 
 * A professional-grade code editor with:
 * - TypeScript/JavaScript support
 * - Syntax highlighting
 * - Auto-completion
 * - Error detection
 * - Custom actions
 * - Themes
 * 
 * @example
 * ```tsx
 * <MonacoEditor
 *   value={code}
 *   language="typescript"
 *   onChange={(newCode) => setCode(newCode)}
 *   onValidate={(markers) => console.log('Errors:', markers)}
 * />
 * ```
 */
export const MonacoEditor: React.FC<MonacoEditorProps> = ({
  value,
  defaultValue,
  language = 'typescript',
  theme = 'vs-dark',
  options = {},
  monacoOptions,
  height = '100%',
  width = '100%',
  className,
  onChange,
  onMount,
  onValidate,
  completionProvider,
  actions = [],
  loading = <div>Loading editor...</div>,
}) => {
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);
  const [isReady, setIsReady] = useState(false);

  /**
   * Convert custom EditorOptions to Monaco options
   */
  const buildMonacoOptions = useCallback((): Monaco.editor.IStandaloneEditorConstructionOptions => {
    return {
      readOnly: options.readOnly ?? false,
      minimap: {
        enabled: options.minimap ?? true,
      },
      lineNumbers: options.lineNumbers ?? 'on',
      wordWrap: options.wordWrap ?? 'off',
      fontSize: options.fontSize ?? 14,
      tabSize: options.tabSize ?? 2,
      insertSpaces: options.insertSpaces ?? true,
      formatOnPaste: true,
      formatOnType: true,
      folding: options.folding ?? true,
      matchBrackets: options.matchBrackets ?? 'always',
      scrollBeyondLastLine: options.scrollBeyondLastLine ?? false,
      automaticLayout: true,
      quickSuggestions: true,
      suggestOnTriggerCharacters: true,
      acceptSuggestionOnEnter: 'on',
      snippetSuggestions: 'inline',
      ...monacoOptions,
    };
  }, [options, monacoOptions]);

  /**
   * Handle editor mount
   */
  const handleEditorDidMount = useCallback(
    (editor: Monaco.editor.IStandaloneCodeEditor, monaco: typeof Monaco) => {
      editorRef.current = editor;
      monacoRef.current = monaco;
      setIsReady(true);

      // Configure TypeScript compiler options for better IntelliSense
      if (language === 'typescript' || language === 'tsx') {
        monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
          target: monaco.languages.typescript.ScriptTarget.ES2020,
          allowNonTsExtensions: true,
          moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
          module: monaco.languages.typescript.ModuleKind.ESNext,
          noEmit: true,
          esModuleInterop: true,
          jsx: monaco.languages.typescript.JsxEmit.React,
          reactNamespace: 'React',
          allowJs: true,
          typeRoots: ['node_modules/@types'],
        });

        // Enable JSX in TypeScript
        monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
          noSemanticValidation: false,
          noSyntaxValidation: false,
        });
      }

      // Register custom completion provider
      if (completionProvider) {
        const provider = monaco.languages.registerCompletionItemProvider(language, {
          provideCompletionItems: async (model: Monaco.editor.ITextModel, position: Monaco.Position): Promise<Monaco.languages.CompletionList> => {
            const items = await completionProvider(model, position);
            return {
              suggestions: items.map((item) => ({
                label: item.label,
                kind: item.kind,
                documentation: item.documentation,
                insertText: item.insertText,
                range: item.range || model.getWordUntilPosition(position),
              })),
            } as Monaco.languages.CompletionList;
          },
        });

        // Cleanup on unmount
        editor.onDidDispose(() => provider.dispose());
      }

      // Register custom actions
      actions.forEach((action) => {
        editor.addAction({
          id: action.id,
          label: action.label,
          keybindings: action.keybindings,
          contextMenuGroupId: action.contextMenuGroupId,
          run: () => action.run(editor),
        });
      });

      // Call user's onMount
      if (onMount) {
        onMount(editor, monaco);
      }
    },
    [language, completionProvider, actions, onMount]
  );

  /**
   * Handle content change
   */
  const handleEditorChange = useCallback(
    (newValue: string | undefined) => {
      if (onChange && newValue !== undefined) {
        onChange(newValue);
      }
    },
    [onChange]
  );

  /**
   * Handle validation (errors/warnings)
   */
  const handleValidation = useCallback(
    (markers: Monaco.editor.IMarker[]) => {
      if (onValidate) {
        const customMarkers: EditorMarker[] = markers.map((marker) => ({
          severity:
            marker.severity === 8
              ? 'error'
              : marker.severity === 4
              ? 'warning'
              : marker.severity === 2
              ? 'info'
              : 'hint',
          message: marker.message,
          startLineNumber: marker.startLineNumber,
          endLineNumber: marker.endLineNumber,
          startColumn: marker.startColumn,
          endColumn: marker.endColumn,
          source: marker.source,
          code: marker.code?.toString(),
        }));
        onValidate(customMarkers);
      }
    },
    [onValidate]
  );

  /**
   * Public API: Get editor instance
   */
  useEffect(() => {
    if (isReady && editorRef.current) {
      // Expose editor instance via ref (if needed)
      // You can add custom methods here
    }
  }, [isReady]);

  return (
    <div className={className} style={{ height, width }}>
      {/* @ts-ignore - React version compatibility */}
      <Editor
        value={value}
        defaultValue={defaultValue}
        language={language}
        theme={theme}
        options={buildMonacoOptions()}
        height={height}
        width={width}
        onChange={handleEditorChange}
        onMount={handleEditorDidMount}
        onValidate={handleValidation as any}
        loading={loading}
      />
    </div>
  );
};

/**
 * Get editor instance (for advanced use cases)
 */
export const useMonacoEditor = (
  editorRef: React.RefObject<Monaco.editor.IStandaloneCodeEditor | null>
) => {
  const [editor, setEditor] = useState<Monaco.editor.IStandaloneCodeEditor | null>(null);

  useEffect(() => {
    if (editorRef.current) {
      setEditor(editorRef.current);
    }
  }, [editorRef]);

  return editor;
};

export default MonacoEditor;
