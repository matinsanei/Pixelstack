/**
 * @artemis/editor
 * Monaco-based code editor package for Artemis
 */

// Components
export { MonacoEditor, useMonacoEditor } from './components/MonacoEditor';
export { MultiFileEditor } from './components/MultiFileEditor';
export { DiffEditor } from './components/DiffEditor';

// Types
export type {
  EditorLanguage,
  EditorTheme,
  EditorOptions,
  FileTab,
  EditorMarker,
  CompletionItem,
  EditorAction,
  MonacoEditorProps,
  MultiFileEditorProps,
  DiffEditorProps,
} from './types';

// Utils
export {
  detectLanguageFromFilename,
  formatCode,
  addReactTypes,
  addArtemisTypes,
  getEditorValue,
  setEditorValue,
  insertTextAtCursor,
  getCursorPosition,
  goToLine,
  findAndReplace,
  getSelectedText,
  selectAll,
  undo,
  redo,
} from './utils/editorUtils';
