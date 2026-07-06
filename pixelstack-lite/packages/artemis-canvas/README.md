# @artemis/canvas

High-performance canvas package for Artemis visual editor with **Konva** and **WebGL** support.

## Features

### KonvaCanvas (Finite, High-Performance)
- **Pixel-Perfect Rendering** - Konva Stage with 1:1 pixel mapping
- **Grid System** - 10px minor grid + 100px major grid
- **Pan & Zoom** - Right-click drag to pan, Ctrl+scroll to zoom (0.1x - 5x)
- **Virtual Rendering** - Only renders visible elements for performance
- **Selection System** - Click to select, marquee selection with drag
- **Transform Controls** - 8-point resize handles + rotation handle
- **Store Integration** - Syncs with Zustand store via EventBus
- **Keyboard Navigation** - Delete, Undo/Redo, Arrow keys
- **HMR Safe** - No memory leaks, proper cleanup

### WebGLCanvas (Infinite, Chunked)
- **Infinite Canvas** - Truly infinite with chunked rendering (1000x1000 tiles)
- **Three.js WebGL** - Hardware-accelerated rendering
- **Chunked Loading** - Load/unload chunks based on viewport (max 100 chunks)
- **Web Workers** - OffscreenCanvas + worker pool for parallel rendering
- **GLSL Shaders** - Custom shader support with uniform injection
- **Export** - Export to PNG/JPEG blob or data URL
- **Fallback** - Automatic fallback to KonvaCanvas if WebGL not supported
- **Memory Efficient** - Automatic chunk unloading for distant areas

## Installation

```bash
pnpm add @artemis/canvas
```

## Usage

### Konva Canvas (Recommended for most use cases)

```tsx
import { KonvaCanvas } from '@artemis/canvas';

function VisualEditor() {
  return (
    <KonvaCanvas
      config={{
        width: 1920,
        height: 1080,
        backgroundColor: '#ffffff',
        gridSize: 10,
        majorGridSize: 100,
        minZoom: 0.1,
        maxZoom: 5,
      }}
      onElementClick={(id) => console.log('Clicked:', id)}
      onCanvasClick={() => console.log('Canvas clicked')}
    />
  );
}
```

### WebGL Infinite Canvas (For massive projects)

```tsx
import { WebGLCanvasReact } from '@artemis/canvas';

function InfiniteEditor() {
  return (
    <WebGLCanvasReact
      config={{
        chunkSize: 1000,
        maxLoadedChunks: 100,
        workerPoolSize: 4,
        enableShaders: true,
        antialias: true,
        backgroundColor: '#1a1a1a',
        gridColor: 'rgba(255, 255, 255, 0.1)',
        gridSize: 50,
      }}
      fallbackToKonva={true}
      konvaFallbackProps={{
        config: { width: 1920, height: 1080 }
      }}
    />
  );
}
```

### Direct WebGL Usage (No React)

```typescript
import { WebGLCanvas } from '@artemis/canvas';

const container = document.getElementById('canvas');
const canvas = new WebGLCanvas(container, {
  chunkSize: 1000,
  maxLoadedChunks: 100,
  workerPoolSize: 4,
});

// Export to image
const blob = await canvas.exportToBlob('image/png', 1.0);

// Add custom shader
canvas.addShader({
  id: 'glow_effect',
  vertexShader: `...`,
  fragmentShader: `...`,
  uniforms: [
    { name: 'time', type: 'float', value: 0.0 },
    { name: 'intensity', type: 'float', value: 1.0 },
  ],
});

// Cleanup
canvas.dispose();
```

## Configuration

### KonvaCanvas Config

```typescript
interface CanvasConfig {
  width: number;              // Artboard width (default: 1920)
  height: number;             // Artboard height (default: 1080)
  backgroundColor?: string;   // Artboard background (default: '#ffffff')
  gridSize?: number;          // Minor grid size in px (default: 10)
  majorGridSize?: number;     // Major grid size in px (default: 100)
  gridColor?: string;         // Minor grid color (default: 'rgba(0,0,0,0.1)')
  majorGridColor?: string;    // Major grid color (default: 'rgba(0,0,0,0.2)')
  minZoom?: number;           // Minimum zoom level (default: 0.1)
  maxZoom?: number;           // Maximum zoom level (default: 5)
}
```

### WebGLCanvas Config

```typescript
interface WebGLCanvasConfig {
  chunkSize: number;          // Chunk size in pixels (default: 1000)
  maxLoadedChunks: number;    // Max chunks in memory (default: 100)
  workerPoolSize: number;     // Number of Web Workers (default: 4)
  enableShaders: boolean;     // Enable GLSL shaders (default: true)
  antialias: boolean;         // WebGL antialiasing (default: true)
  backgroundColor: string;    // Canvas background (default: '#1a1a1a')
  gridColor: string;          // Grid line color (default: 'rgba(255,255,255,0.1)')
  gridSize: number;           // Grid spacing in px (default: 50)
}
```

## Interactions

### Mouse
- **Left Click** - Select element (Ctrl for multi-select)
- **Left Drag on Empty** - Marquee selection
- **Right Click + Drag** - Pan canvas
- **Ctrl + Scroll** - Zoom in/out
- **Drag Element** - Move element
- **Drag Handles** - Resize/rotate element

### Keyboard
- **Delete/Backspace** - Delete selected elements
- **Ctrl+0** - Reset zoom to 100%
- **Arrow Keys** - Move selected elements (1px, 10px with Shift)

## Integration with Artemis Core

The canvas automatically syncs with the Artemis Core store:

```typescript
import { useStore } from 'artemis-core/src/store';

// Elements are automatically rendered from store
const elements = useStore(state => state.elements);

// Selection is synced
const selectedIds = useStore(state => state.selectedElementIds);

// Updates flow through EventBus
import { eventBus, EventType } from 'artemis-core/src/events';

eventBus.on(EventType.ELEMENT_MOVED, ({ elementId }) => {
  console.log('Element moved:', elementId);
});
```

## Architecture

### KonvaCanvas Architecture
```
KonvaCanvas
├── Stage (container)
│   └── Layer
│       ├── Grid (minor + major)
│       ├── Artboard Background
│       ├── Elements (virtualized)
│       ├── Marquee Selection
│       └── Transformer (resize/rotate handles)
├── Pan/Zoom Logic
├── Selection Logic
└── Store Integration
```

### WebGLCanvas Architecture
```
WebGLCanvas
├── Three.js Renderer (WebGL)
├── Scene
│   ├── Orthographic Camera
│   ├── Grid (LineSegments)
│   └── Chunks (Mesh array)
├── ChunkManager
│   ├── Chunk Loading/Unloading
│   ├── Element Assignment
│   └── Viewport Culling
├── WorkerPool (4 workers)
│   ├── OffscreenCanvas Rendering
│   ├── Shader Compilation
│   └── Parallel Processing
└── Store Integration
```

## Performance

### KonvaCanvas
- **Virtual Rendering** - Only visible elements are rendered
- **Layer Caching** - Grid is cached and only redrawn on zoom
- **Batch Updates** - Multiple changes are batched via EventBus
- **Debounced Events** - Zoom/pan events are debounced
- **Best for**: Projects with < 10,000 elements on screen

### WebGLCanvas
- **Chunked Loading** - Only visible chunks (1000x1000 tiles) are loaded
- **Worker-Based Rendering** - Parallel chunk rendering in Web Workers
- **Automatic Unloading** - Distant chunks auto-unload (LRU cache)
- **Hardware Acceleration** - WebGL GPU rendering
- **Memory Efficient** - Max 100 chunks × 1MB ≈ 100MB memory
- **Best for**: Infinite canvases, projects with 100,000+ elements

## Choosing Between Konva and WebGL

| Feature | KonvaCanvas | WebGLCanvas |
|---------|-------------|-------------|
| Canvas Size | Finite (fixed artboard) | Infinite |
| Element Count | < 10,000 | 100,000+ |
| Rendering | Canvas 2D | WebGL |
| Memory Usage | Low | Medium (chunked) |
| Setup Complexity | Simple | Advanced |
| Browser Support | 100% | 95% (fallback to Konva) |
| Custom Shaders | ❌ | ✅ |
| Web Workers | ❌ | ✅ |

**Recommendation**: Start with **KonvaCanvas** for simplicity. Migrate to **WebGLCanvas** when you need infinite canvas or have 10,000+ elements.

## TypeScript

Fully typed with TypeScript. All interfaces are exported:

```typescript
import type { KonvaCanvasProps, CanvasConfig, ViewportState } from '@artemis/canvas';
```

## Dependencies

- `react` ^18.2.0
- `konva` ^9.3.6
- `react-konva` ^18.2.10
- `three` ^0.181.1
- `@artemis/core` workspace:*

## API Reference

### KonvaCanvas
- `config` - Canvas configuration
- `className` - CSS class name
- `onElementClick(id)` - Element click handler
- `onCanvasClick()` - Canvas click handler

### WebGLCanvas (Class)
- `constructor(container, config)` - Create instance
- `exportToDataURL(type, quality)` - Export to data URL
- `exportToBlob(type, quality)` - Export to Blob
- `getWebGLContext()` - Get WebGL context
- `addShader(shader)` - Add custom GLSL shader
- `dispose()` - Cleanup resources

### WebGLCanvasReact (Component)
- `config` - WebGL canvas config
- `className` - CSS class name
- `fallbackToKonva` - Auto-fallback if WebGL unsupported
- `konvaFallbackProps` - Props for Konva fallback

## Advanced: Custom Shaders

```typescript
import { WebGLCanvas, GLSLShader } from '@artemis/canvas';

const canvas = new WebGLCanvas(container);

const glowShader: GLSLShader = {
  id: 'glow',
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float time;
    uniform float intensity;
    varying vec2 vUv;
    
    void main() {
      vec2 center = vec2(0.5, 0.5);
      float dist = distance(vUv, center);
      float glow = intensity * (1.0 - dist) * abs(sin(time));
      vec3 color = vec3(glow, glow * 0.5, 0.0);
      gl_FragColor = vec4(color, 1.0);
    }
  `,
  uniforms: [
    { name: 'time', type: 'float', value: 0.0 },
    { name: 'intensity', type: 'float', value: 1.0 },
  ],
};

canvas.addShader(glowShader);
```

## License

Proprietary - All Rights Reserved
