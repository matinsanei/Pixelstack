/**
 * Editor utilities and helpers
 */

// @ts-expect-error - monaco-editor types not available
import type * as Monaco from 'monaco-editor';
import type { EditorLanguage } from '../types';

/**
 * Detect language from file extension
 */
export function detectLanguageFromFilename(filename: string): EditorLanguage {
  const ext = filename.split('.').pop()?.toLowerCase();
  
  switch (ext) {
    case 'ts':
      return 'typescript';
    case 'tsx':
      return 'tsx';
    case 'js':
      return 'javascript';
    case 'jsx':
      return 'jsx';
    case 'json':
      return 'json';
    case 'html':
    case 'htm':
      return 'html';
    case 'css':
      return 'css';
    case 'scss':
    case 'sass':
      return 'scss';
    case 'md':
    case 'markdown':
      return 'markdown';
    case 'yaml':
    case 'yml':
      return 'yaml';
    case 'xml':
      return 'xml';
    default:
      return 'typescript';
  }
}

/**
 * Format code using Monaco's built-in formatter
 */
export async function formatCode(
  editor: Monaco.editor.IStandaloneCodeEditor
): Promise<void> {
  await editor.getAction('editor.action.formatDocument')?.run();
}

/**
 * Add React type definitions to Monaco
 */
export function addReactTypes(monaco: typeof Monaco): void {
  const reactTypes = `
declare module 'react' {
  export interface FC<P = {}> {
    (props: P): React.ReactElement | null;
  }
  
  export interface ReactElement<P = any> {
    type: any;
    props: P;
    key: string | number | null;
  }
  
  export interface ReactNode {}
  
  export function useState<S>(initialState: S | (() => S)): [S, (newState: S) => void];
  export function useEffect(effect: () => void | (() => void), deps?: any[]): void;
  export function useCallback<T extends Function>(callback: T, deps: any[]): T;
  export function useMemo<T>(factory: () => T, deps: any[]): T;
  export function useRef<T>(initialValue: T): { current: T };
}
`;

  monaco.languages.typescript.typescriptDefaults.addExtraLib(
    reactTypes,
    'file:///node_modules/@types/react/index.d.ts'
  );
}

/**
 * Add common Artemis types to Monaco
 */
export function addArtemisTypes(monaco: typeof Monaco): void {
  const artemisTypes = `
declare namespace Artemis {
  interface Element {
    id: string;
    type: string;
    props: Record<string, any>;
    children?: Element[];
  }
  
  interface StyleProps {
    width?: string | number;
    height?: string | number;
    backgroundColor?: string;
    color?: string;
    padding?: string | number;
    margin?: string | number;
    display?: 'flex' | 'block' | 'inline' | 'grid';
    [key: string]: any;
  }
}
`;

  monaco.languages.typescript.typescriptDefaults.addExtraLib(
    artemisTypes,
    'file:///node_modules/@artemis/types/index.d.ts'
  );
}

/**
 * Get editor content as string
 */
export function getEditorValue(editor: Monaco.editor.IStandaloneCodeEditor): string {
  return editor.getValue();
}

/**
 * Set editor content
 */
export function setEditorValue(
  editor: Monaco.editor.IStandaloneCodeEditor,
  value: string
): void {
  editor.setValue(value);
}

/**
 * Insert text at cursor position
 */
export function insertTextAtCursor(
  editor: Monaco.editor.IStandaloneCodeEditor,
  text: string
): void {
  const selection = editor.getSelection();
  if (selection) {
    editor.executeEdits('', [
      {
        range: selection,
        text,
        forceMoveMarkers: true,
      },
    ]);
  }
}

/**
 * Get current cursor position
 */
export function getCursorPosition(
  editor: Monaco.editor.IStandaloneCodeEditor
): Monaco.Position | null {
  return editor.getPosition();
}

/**
 * Go to specific line
 */
export function goToLine(
  editor: Monaco.editor.IStandaloneCodeEditor,
  lineNumber: number
): void {
  editor.revealLineInCenter(lineNumber);
  editor.setPosition({ lineNumber, column: 1 });
}

/**
 * Find and replace text
 */
export function findAndReplace(
  editor: Monaco.editor.IStandaloneCodeEditor,
  searchText: string,
  replaceText: string,
  replaceAll: boolean = false
): void {
  const model = editor.getModel();
  if (!model) return;

  const matches = model.findMatches(
    searchText,
    true, // searchOnlyEditableRange
    false, // isRegex
    true, // matchCase
    null, // wordSeparators
    true // captureMatches
  );

  if (matches.length === 0) return;

  if (replaceAll) {
    editor.executeEdits('', matches.map((match: Monaco.editor.FindMatch) => ({
      range: match.range,
      text: replaceText,
    })));
  } else {
    // Replace first match only
    editor.executeEdits('', [{
      range: matches[0].range,
      text: replaceText,
    }]);
  }
}

/**
 * Get selected text
 */
export function getSelectedText(editor: Monaco.editor.IStandaloneCodeEditor): string {
  const selection = editor.getSelection();
  if (!selection) return '';
  return editor.getModel()?.getValueInRange(selection) || '';
}

/**
 * Select all text
 */
export function selectAll(editor: Monaco.editor.IStandaloneCodeEditor): void {
  const model = editor.getModel();
  if (!model) return;
  
  const fullRange = model.getFullModelRange();
  editor.setSelection(fullRange);
}

/**
 * Undo last change
 */
export function undo(editor: Monaco.editor.IStandaloneCodeEditor): void {
  editor.trigger('', 'undo', {});
}

/**
 * Redo last undone change
 */
export function redo(editor: Monaco.editor.IStandaloneCodeEditor): void {
  editor.trigger('', 'redo', {});
}
