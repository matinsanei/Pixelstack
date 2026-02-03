/**
 * Monaco Editor Types
 * TypeScript type definitions for the Artemis Monaco Editor
 */

// @ts-expect-error - monaco-editor types not available
import type * as Monaco from 'monaco-editor';

/**
 * Supported programming languages
 */
export type EditorLanguage =
  | 'typescript'
  | 'javascript'
  | 'jsx'
  | 'tsx'
  | 'json'
  | 'html'
  | 'css'
  | 'scss'
  | 'markdown'
  | 'yaml'
  | 'xml';

/**
 * Editor theme options
 */
export type EditorTheme = 'vs-dark' | 'light' | 'hc-black' | 'vs';

/**
 * Editor configuration options
 */
export interface EditorOptions {
  /** Programming language */
  language?: EditorLanguage;
  /** Editor theme */
  theme?: EditorTheme;
  /** Read-only mode */
  readOnly?: boolean;
  /** Show minimap */
  minimap?: boolean;
  /** Show line numbers */
  lineNumbers?: 'on' | 'off' | 'relative' | 'interval';
  /** Enable word wrap */
  wordWrap?: 'on' | 'off' | 'wordWrapColumn' | 'bounded';
  /** Font size */
  fontSize?: number;
  /** Tab size */
  tabSize?: number;
  /** Insert spaces instead of tabs */
  insertSpaces?: boolean;
  /** Auto-format on save */
  formatOnSave?: boolean;
  /** Show fold widgets */
  folding?: boolean;
  /** Enable bracket matching */
  matchBrackets?: 'always' | 'near' | 'never';
  /** Scroll beyond last line */
  scrollBeyondLastLine?: boolean;
}

/**
 * File tab information
 */
export interface FileTab {
  /** Unique file ID */
  id: string;
  /** File name */
  name: string;
  /** File path */
  path: string;
  /** Programming language */
  language: EditorLanguage;
  /** File content */
  content: string;
  /** Has unsaved changes */
  isDirty?: boolean;
  /** Is currently active */
  isActive?: boolean;
}

/**
 * Editor error/warning marker
 */
export interface EditorMarker {
  /** Marker severity */
  severity: 'error' | 'warning' | 'info' | 'hint';
  /** Error message */
  message: string;
  /** Start line number */
  startLineNumber: number;
  /** End line number */
  endLineNumber: number;
  /** Start column */
  startColumn: number;
  /** End column */
  endColumn: number;
  /** Source (e.g., 'ESLint', 'TypeScript') */
  source?: string;
  /** Error code */
  code?: string;
}

/**
 * Auto-completion suggestion
 */
export interface CompletionItem {
  /** Label to show in completion list */
  label: string;
  /** Kind of completion */
  kind: Monaco.languages.CompletionItemKind;
  /** Documentation text */
  documentation?: string;
  /** Text to insert */
  insertText: string;
  /** Range to replace */
  range?: Monaco.IRange;
}

/**
 * Editor action definition
 */
export interface EditorAction {
  /** Unique action ID */
  id: string;
  /** Action label */
  label: string;
  /** Keyboard shortcut */
  keybindings?: number[];
  /** Context menu group */
  contextMenuGroupId?: string;
  /** Run function */
  run: (editor: Monaco.editor.IStandaloneCodeEditor) => void;
}

/**
 * Monaco Editor component props
 */
export interface MonacoEditorProps {
  /** File content */
  value?: string;
  /** Default content (uncontrolled) */
  defaultValue?: string;
  /** Programming language */
  language?: EditorLanguage;
  /** Editor theme */
  theme?: EditorTheme;
  /** Editor options */
  options?: EditorOptions;
  /** Custom Monaco options */
  monacoOptions?: Monaco.editor.IStandaloneEditorConstructionOptions;
  /** Editor height */
  height?: string | number;
  /** Editor width */
  width?: string | number;
  /** Class name for container */
  className?: string;
  /** On content change */
  onChange?: (value: string) => void;
  /** On editor mount */
  onMount?: (editor: Monaco.editor.IStandaloneCodeEditor, monaco: typeof Monaco) => void;
  /** On validation (errors/warnings) */
  onValidate?: (markers: EditorMarker[]) => void;
  /** Custom completion provider */
  completionProvider?: (
    model: Monaco.editor.ITextModel,
    position: Monaco.Position
  ) => Promise<CompletionItem[]>;
  /** Custom actions */
  actions?: EditorAction[];
  /** Loading component */
  loading?: React.ReactNode;
}

/**
 * Multi-file editor props
 */
export interface MultiFileEditorProps {
  /** Array of file tabs */
  files: FileTab[];
  /** Active file ID */
  activeFileId?: string;
  /** Editor theme */
  theme?: EditorTheme;
  /** Editor options */
  options?: EditorOptions;
  /** On file change */
  onFileChange?: (fileId: string, content: string) => void;
  /** On file select */
  onFileSelect?: (fileId: string) => void;
  /** On file close */
  onFileClose?: (fileId: string) => void;
  /** On create new file */
  onFileCreate?: () => void;
  /** Class name */
  className?: string;
}

/**
 * Diff editor props (for comparing two versions)
 */
export interface DiffEditorProps {
  /** Original content */
  original: string;
  /** Modified content */
  modified: string;
  /** Language */
  language?: EditorLanguage;
  /** Theme */
  theme?: EditorTheme;
  /** Height */
  height?: string | number;
  /** Read-only */
  readOnly?: boolean;
  /** On mount */
  onMount?: (
    editor: Monaco.editor.IStandaloneDiffEditor,
    monaco: typeof Monaco
  ) => void;
}
