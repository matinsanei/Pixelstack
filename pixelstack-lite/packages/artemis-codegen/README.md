# @artemis/codegen

Zero-runtime code generation from Artemis visual editor state to production-ready React/Next.js code.

## Features

- **Babel AST** - Uses @babel/generator + @babel/types for accurate code generation
- **React 18** - Generates modern React 18 functional components
- **Next.js Support** - Optional Next.js optimizations (Image, Link)
- **Multiple Style Approaches**:
  - **Tailwind CSS** - Auto-generate Tailwind classes
  - **Inline Styles** - React inline style objects
  - **CSS Modules** - Scoped CSS classes
  - **CSS Variables** - Custom properties
- **TypeScript** - Optional TypeScript (.tsx) output
- **Prettier** - Automatic code formatting
- **SSR Safe** - Generates SSR-compatible code
- **Import Detection** - Auto-detects and adds required imports

## Installation

```bash
pnpm add artemis-codegen
```

## Usage

### Basic Example

```typescript
import { generateCode } from 'artemis-codegen';
import { useStore } from 'artemis-core/src/store';

// Get elements from store
const elements = useStore.getState().elements;
const rootId = 'root-element-id';

// Generate code
const result = generateCode(elements, rootId, {
  language: 'tsx',
  typescript: true,
  styleApproach: 'tailwind',
  componentName: 'MyComponent',
  format: true,
});

console.log(result.code);
// Output: Formatted React component with Tailwind classes
```

### Advanced Example

```typescript
import { CodeGenerator } from 'artemis-codegen';

const generator = new CodeGenerator({
  language: 'tsx',
  typescript: true,
  format: true,
  includeImports: true,
  styleApproach: 'tailwind',
  componentName: 'HomePage',
  exportType: 'default',
  ssrSafe: true,
  nextjs: true, // Use Next.js components (Image, Link)
  includeComments: true,
});

const result = generator.generateCode(elements, rootId);

if (result.errors.length === 0) {
  console.log('Generated Code:');
  console.log(result.code);
  
  console.log('\nRequired Packages:');
  console.log(Array.from(result.packages));
  
  console.log('\nImports:');
  console.log(Array.from(result.imports));
} else {
  console.error('Errors:', result.errors);
  console.warn('Warnings:', result.warnings);
}
```

## API

### `generateCode(elements, rootId, options?)`

Quick code generation function.

**Parameters:**
- `elements` - Record of all elements from store
- `rootId` - ID of root element to start from
- `options` - Optional code generation options

**Returns:** `GeneratedCode` object

### `CodeGenerator`

Class for advanced code generation with full control.

**Methods:**
- `constructor(options)` - Create generator instance
- `generateCode(elements, rootId)` - Generate code from elements

## Options

```typescript
interface CodeGenOptions {
  language: 'jsx' | 'tsx';          // Output language
  typescript: boolean;              // Use TypeScript
  format: boolean;                  // Format with Prettier
  includeImports: boolean;          // Add import statements
  styleApproach: 'tailwind' | 'css-modules' | 'inline' | 'css-variables';
  componentName: string;            // Component name
  exportType: 'default' | 'named';  // Export style
  ssrSafe: boolean;                 // SSR compatibility
  nextjs: boolean;                  // Next.js optimizations
  includeComments: boolean;         // Add code comments
}
```

## Generated Code Result

```typescript
interface GeneratedCode {
  code: string;                 // Generated code string
  imports: Set<string>;         // Required imports
  cssVariables: Set<string>;    // CSS variables used
  packages: Set<string>;        // External packages
  errors: string[];             // Errors encountered
  warnings: string[];           // Warnings
}
```

## Style Approaches

### Tailwind CSS (Recommended)

```typescript
const result = generateCode(elements, rootId, {
  styleApproach: 'tailwind',
});

// Generated:
// <div className="flex flex-col w-full h-full bg-[#f0f0f0]">
//   <p className="text-lg font-bold text-center">Hello World</p>
// </div>
```

### Inline Styles

```typescript
const result = generateCode(elements, rootId, {
  styleApproach: 'inline',
});

// Generated:
// <div style={{ width: '100%', height: '100%', backgroundColor: '#f0f0f0' }}>
//   <p style={{ fontSize: '18px', fontWeight: 'bold', textAlign: 'center' }}>Hello World</p>
// </div>
```

### CSS Modules

```typescript
const result = generateCode(elements, rootId, {
  styleApproach: 'css-modules',
});

// Generated:
// import styles from './MyComponent.module.css';
// <div className={styles.container}>
//   <p className={styles.text}>Hello World</p>
// </div>
```

### CSS Variables

```typescript
const result = generateCode(elements, rootId, {
  styleApproach: 'css-variables',
});

// Generated:
// <div className="element-root" style={{
//   '--root-width': '100%',
//   '--root-bg': '#f0f0f0'
// }}>
```

## Example Output

### Input (Artemis State)

```typescript
const elements = {
  'root': {
    id: 'root',
    type: 'container',
    children: ['text-1'],
    styles: {
      layout: { width: '100%', height: '100%' },
      background: { color: '#f0f0f0' },
    },
  },
  'text-1': {
    id: 'text-1',
    type: 'text',
    props: { content: 'Hello World' },
    styles: {
      typography: { fontSize: '18px', fontWeight: 'bold', textAlign: 'center' },
    },
  },
};
```

### Output (Generated Code)

```tsx
import React from 'react';

export default function MyComponent() {
  return (
    <div className="flex flex-col w-full h-full bg-[#f0f0f0]">
      <p className="text-lg font-bold text-center">Hello World</p>
    </div>
  );
}
```

## Integration with Artemis

```typescript
import { useStore } from 'artemis-core/src/store';
import { generateCode } from 'artemis-codegen';

function ExportButton() {
  const elements = useStore((state) => state.elements);
  
  const handleExport = () => {
    const result = generateCode(elements, 'root', {
      language: 'tsx',
      typescript: true,
      styleApproach: 'tailwind',
      componentName: 'GeneratedComponent',
      nextjs: true,
      format: true,
    });
    
    if (result.errors.length === 0) {
      // Download file
      const blob = new Blob([result.code], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'GeneratedComponent.tsx';
      a.click();
      URL.revokeObjectURL(url);
    } else {
      console.error('Generation failed:', result.errors);
    }
  };
  
  return <button onClick={handleExport}>Export Code</button>;
}
```

## Dependencies

- `@babel/generator` ^7.26.2
- `@babel/types` ^7.26.0
- `prettier` ^3.4.2
- `artemis-core` workspace:*

## License

Proprietary - All Rights Reserved
