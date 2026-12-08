# @artemis/editor

Monaco-based professional code editor for Artemis with TypeScript support, auto-completion, and advanced features.

## Features

✨ **Full TypeScript Support** - IntelliSense, type checking, auto-completion
🎨 **Multiple Themes** - Dark, Light, High Contrast
📁 **Multi-File Editing** - Tab-based interface
🔍 **Diff Viewer** - Side-by-side comparison
⚡ **Fast & Responsive** - Optimized performance
🎯 **Custom Actions** - Add your own commands
🐛 **Error Detection** - Inline errors and warnings

## Installation

```bash
pnpm add @artemis/editor
```

## Usage

### Basic Editor

```tsx
import { MonacoEditor } from '@artemis/editor';

function App() {
  const [code, setCode] = useState('console.log("Hello!");');

  return (
    <MonacoEditor
      value={code}
      language="typescript"
      onChange={setCode}
      theme="vs-dark"
      height="600px"
    />
  );
}
```

### Multi-File Editor

```tsx
import { MultiFileEditor } from '@artemis/editor';

function App() {
  const [files, setFiles] = useState([
    { id: '1', name: 'App.tsx', path: '/src/App.tsx', language: 'tsx', content: '...' },
    { id: '2', name: 'index.ts', path: '/src/index.ts', language: 'typescript', content: '...' }
  ]);

  return (
    <MultiFileEditor
      files={files}
      onFileChange={(id, content) => {
        setFiles(files.map(f => f.id === id ? {...f, content} : f));
      }}
    />
  );
}
```

### Diff Editor

```tsx
import { DiffEditor } from '@artemis/editor';

function App() {
  return (
    <DiffEditor
      original={oldCode}
      modified={newCode}
      language="typescript"
      height="600px"
    />
  );
}
```

### Advanced: Custom Actions

```tsx
import { MonacoEditor } from '@artemis/editor';
import type * as Monaco from 'monaco-editor';

const actions = [
  {
    id: 'format-code',
    label: 'Format Code',
    keybindings: [Monaco.KeyMod.CtrlCmd | Monaco.KeyCode.KeyF],
    run: (editor) => {
      editor.getAction('editor.action.formatDocument')?.run();
    }
  }
];

<MonacoEditor
  value={code}
  actions={actions}
  onChange={setCode}
/>
```

### Advanced: Custom Completion

```tsx
import { MonacoEditor } from '@artemis/editor';
import type * as Monaco from 'monaco-editor';

const completionProvider = async (model, position) => {
  return [
    {
      label: 'myFunction',
      kind: Monaco.languages.CompletionItemKind.Function,
      documentation: 'My custom function',
      insertText: 'myFunction()',
    }
  ];
};

<MonacoEditor
  value={code}
  completionProvider={completionProvider}
  onChange={setCode}
/>
```

## API Reference

### `<MonacoEditor>`

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `value` | `string` | - | Controlled value |
| `defaultValue` | `string` | - | Initial value (uncontrolled) |
| `language` | `EditorLanguage` | `'typescript'` | Programming language |
| `theme` | `EditorTheme` | `'vs-dark'` | Editor theme |
| `options` | `EditorOptions` | `{}` | Editor configuration |
| `height` | `string \| number` | `'100%'` | Editor height |
| `width` | `string \| number` | `'100%'` | Editor width |
| `onChange` | `(value: string) => void` | - | On content change |
| `onMount` | `(editor, monaco) => void` | - | On editor mount |
| `onValidate` | `(markers: EditorMarker[]) => void` | - | On validation |
| `actions` | `EditorAction[]` | `[]` | Custom actions |
| `completionProvider` | `Function` | - | Custom completion |

### Supported Languages

- `typescript`
- `javascript`
- `jsx`
- `tsx`
- `json`
- `html`
- `css`
- `scss`
- `markdown`
- `yaml`
- `xml`

### Themes

- `vs-dark` (default)
- `light`
- `hc-black` (high contrast)

## Utilities

```tsx
import {
  formatCode,
  detectLanguageFromFilename,
  getEditorValue,
  setEditorValue,
  insertTextAtCursor,
  goToLine,
  findAndReplace,
} from '@artemis/editor';

// Detect language from filename
const lang = detectLanguageFromFilename('App.tsx'); // 'tsx'

// Format code
await formatCode(editorInstance, monaco);

// Go to line
goToLine(editorInstance, 42);

// Find and replace
findAndReplace(editorInstance, 'old', 'new', true);
```

## TypeScript

Full TypeScript support with type definitions included.

```tsx
import type { EditorOptions, FileTab, EditorMarker } from '@artemis/editor';
```

## License

MIT © Artemis Team
