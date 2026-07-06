# 🎨 @artemis/effects

**Effect Infinity Engine** - The ultimate visual effects system for Artemis

## Features

- 🔄 **CSS Transforms** - 2D/3D transforms (translate, scale, rotate, skew) - 56 presets
- 🎨 **CSS Filters** - Visual filters (blur, brightness, contrast, etc.) - 14 presets
- ✂️ **Clip-path** - Clip elements with shapes and custom polygons - 12 presets
- 🌫️ **Backdrop Filter** - Background blur and glassmorphism effects - 16 presets 🆕
- 🎭 **Mask** - Image and gradient masking (fade edges, vignette, spotlight) - 16 presets 🆕
- 🎨 **Mix Blend Mode** - Layering and compositing blend modes - 28 presets 🆕
- ⚡ **GPU Acceleration** - Hardware-accelerated effects
- 🔌 **Plugin System** - Extensible architecture for custom effects
- 📦 **Effect Stacks** - Combine multiple effects with blend modes
- 💾 **Presets** - Save and reuse effect configurations (142+ built-in presets)
- 📊 **Performance Monitoring** - Real-time FPS and metrics

## Installation

```bash
pnpm install @artemis/effects
```

## Usage

### Basic Setup

```typescript
import { EffectEngine, useEffectEngine, TransformPlugin, FilterPlugin } from '@artemis/effects';

// Get engine instance
const engine = EffectEngine.getInstance();

// In React component
function MyComponent() {
  const {
    createStack,
    addEffect,
    updateEffect,
    registerPlugin,
  } = useEffectEngine();

  // Register plugins (done automatically for built-in plugins)
  registerPlugin(TransformPlugin);
  registerPlugin(FilterPlugin);

  // Create an effect stack
  const stackId = createStack('My Effects');

  // Add effects to stack
  const transformId = addEffect(stackId, 'css-transform');
  const filterId = addEffect(stackId, 'css-filter');

  // Update effect properties
  updateEffect(stackId, transformId, {
    properties: {
      scaleX: 1.2,
      scaleY: 1.2,
      rotateZ: 45,
    },
  });

  updateEffect(stackId, filterId, {
    properties: {
      blur: 5,
      brightness: 110,
    },
  });

  return <div>Effect System Ready!</div>;
}
```

### Apply Effects to DOM Elements

```typescript
// Apply effects from a stack to an element
const element = document.getElementById('myElement');
engine.applyStack(element, stackId);

// Clear all effects
engine.clearEffects(element);
```

### Presets

```typescript
import { TransformPresets, FilterPresets } from '@artemis/effects';

// Use built-in presets
const scaleUpPreset = TransformPresets['scale-up'];
const grayscalePreset = FilterPresets.grayscale;

// Create custom preset from stack
const presetId = savePreset('My Awesome Effect', 'Cool effect stack', stackId);

// Load preset
const newStackId = loadPreset(presetId);
```

## Built-in Plugins

### Transform Plugin

2D and 3D transformations:

- **Translate**: Move elements (X, Y, Z)
- **Scale**: Resize elements (X, Y, Z)
- **Rotate**: Rotate elements (X, Y, Z axes)
- **Skew**: Skew elements (X, Y)
- **Perspective**: 3D perspective
- **Transform Origin**: Set transformation origin point

**Presets** (56 total):
- **Basic** (10): `scale-up`, `scale-down`, `3d-flip-x`, `3d-flip-y`, `3d-cube`, `skewed`, `slide-right`, `slide-left`, `slide-up`, `slide-down`
- **Bounce** (8): `bounce-in`, `bounce-out`, `bounce-left`, `bounce-right`, `bounce-up`, `bounce-down`, `bounce-scale`, `bounce-rotate`
- **Elastic** (6): `elastic-in`, `elastic-out`, `elastic-left`, `elastic-right`, `elastic-scale`, `elastic-rotate`
- **Swing** (4): `swing-left`, `swing-right`, `swing-top`, `swing-bottom`
- **Wobble** (4): `wobble-horizontal`, `wobble-vertical`, `wobble-rotate`, `wobble-scale`
- **3D Flips** (8): `flip-horizontal`, `flip-vertical`, `flip-diagonal`, `flip-in-x`, `flip-in-y`, `flip-out-x`, `flip-out-y`, `flip-3d`
- **Spins** (6): `spin-clockwise`, `spin-counter`, `spin-fast`, `spin-slow`, `spin-3d-x`, `spin-3d-y`
- **Complex 3D** (8): `cube-rotate`, `card-flip`, `door-swing`, `fold`, `unfold`, `twist`, `spiral`, `helix`
- **Combined** (6): `zoom-rotate`, `slide-fade`, `flip-scale`, `swing-scale`, `bounce-rotate-combined`, `elastic-slide`

### Filter Plugin

Visual filters:

- **Blur**: Gaussian blur (0-50px)
- **Brightness**: Adjust brightness (0-200%)
- **Contrast**: Adjust contrast (0-200%)
- **Grayscale**: Convert to grayscale (0-100%)
- **Hue Rotate**: Rotate hue (0-360°)
- **Invert**: Invert colors (0-100%)
- **Saturate**: Adjust saturation (0-200%)
- **Sepia**: Apply sepia tone (0-100%)
- **Drop Shadow**: Add drop shadow

**Presets**: `grayscale`, `sepia`, `high-contrast`, `low-contrast`, `vibrant`, `faded`, `blur-soft`, `blur-medium`, `blur-heavy`, `invert`, `hue-shift-warm`, `hue-shift-cool`, `vintage`, `dramatic`

### Backdrop Filter Plugin 🆕

Background blur and filter effects (glassmorphism, frosted glass):

- **Blur**: Background blur (0-50px)
- **Brightness**: Background brightness (0-200%)
- **Contrast**: Background contrast (0-200%)
- **Grayscale**: Background grayscale (0-100%)
- **Hue Rotate**: Background hue rotation (0-360°)
- **Invert**: Background color inversion (0-100%)
- **Saturate**: Background saturation (0-200%)
- **Sepia**: Background sepia tone (0-100%)
- **Opacity**: Background opacity (0-100%)

**Presets** (16): `frosted-glass`, `blur-light`, `blur-medium`, `blur-heavy`, `dark-glass`, `light-glass`, `colorful-glass`, `monochrome-blur`, `warm-blur`, `cool-blur`, `dramatic-backdrop`, `subtle-backdrop`, `inverted-glass`, `vintage-glass`, `high-contrast-blur`, `soft-focus`

**Usage Example:**
```typescript
import { BackdropFilterPlugin, BackdropFilterPresets } from '@artemis/effects';

// Apply frosted glass effect
updateEffect(stackId, effectId, {
  properties: BackdropFilterPresets['frosted-glass']
});
```

### Mask Plugin 🆕

Image and gradient masking effects:

- **Type**: Mask type (none, image, linear-gradient, radial-gradient)
- **Image URL**: URL of mask image (PNG with alpha)
- **Gradient Direction**: Direction for linear gradients
- **Radial Shape**: Circle or ellipse for radial gradients
- **Radial Position**: Center position for radial gradients
- **Mask Size**: Size of mask (cover, contain, etc.)
- **Mask Position**: Position of mask
- **Mask Repeat**: Repeat behavior
- **Mask Composite**: How multiple masks combine

**Presets** (16): `fade-edges`, `fade-top`, `fade-bottom`, `fade-left`, `fade-right`, `spotlight`, `vignette`, `circular-fade`, `diagonal-fade`, `diagonal-fade-reverse`, `corner-fade-tl`, `corner-fade-tr`, `corner-fade-bl`, `corner-fade-br`, `double-spotlight`, `soft-edges`

**Usage Example:**
```typescript
import { MaskPlugin, MaskPresets } from '@artemis/effects';

// Apply vignette effect
updateEffect(stackId, effectId, {
  properties: MaskPresets.vignette
});
```

### Mix Blend Mode Plugin 🆕

Blend modes for layering and compositing:

- **Blend Mode**: How element blends with background (16 modes)
- **Isolation**: Create stacking context (auto, isolate)
- **Opacity**: Element opacity (0-100%)

**Blend Modes**: `normal`, `multiply`, `screen`, `overlay`, `darken`, `lighten`, `color-dodge`, `color-burn`, `hard-light`, `soft-light`, `difference`, `exclusion`, `hue`, `saturation`, `color`, `luminosity`

**Presets** (28): `multiply-dark`, `multiply-subtle`, `darken-overlay`, `color-burn-dramatic`, `screen-light`, `screen-subtle`, `lighten-overlay`, `color-dodge-bright`, `overlay-blend`, `overlay-subtle`, `hard-light-dramatic`, `soft-light-subtle`, `difference-invert`, `difference-subtle`, `exclusion-muted`, `hue-shift`, `hue-tint`, `saturation-boost`, `saturation-subtle`, `color-overlay`, `luminosity-only`, `isolated-multiply`, `isolated-screen`, `isolated-overlay`, `transparent-multiply`, `transparent-screen`, `transparent-overlay`

**Usage Example:**
```typescript
import { MixBlendModePlugin, MixBlendModePresets } from '@artemis/effects';

// Apply multiply blend mode
updateEffect(stackId, effectId, {
  properties: MixBlendModePresets['multiply-dark']
});
```

## Creating Custom Plugins

```typescript
import type { EffectPlugin } from '@artemis/effects';

const MyCustomPlugin: EffectPlugin = {
  id: 'my-custom-effect',
  name: 'My Custom Effect',
  category: 'transform',
  description: 'My awesome custom effect',
  icon: '✨',
  color: '#ff6b6b',
  gpu: true,
  properties: [
    {
      id: 'intensity',
      name: 'Intensity',
      type: 'range',
      value: 50,
      min: 0,
      max: 100,
      step: 1,
      description: 'Effect intensity',
    },
  ],
  apply: (element, props) => {
    // Apply your custom effect
    const intensity = props.intensity;
    element.style.opacity = `${intensity / 100}`;
  },
};

// Register custom plugin
const { registerPlugin } = useEffectEngine();
registerPlugin(MyCustomPlugin);
```

## API Reference

### useEffectEngine Hook

- `registerPlugin(plugin)` - Register a new plugin
- `unregisterPlugin(pluginId)` - Unregister a plugin
- `getPlugin(pluginId)` - Get plugin by ID
- `getAllPlugins()` - Get all registered plugins
- `getPluginsByCategory(category)` - Get plugins by category
- `createStack(name)` - Create a new effect stack
- `deleteStack(stackId)` - Delete a stack
- `getStack(stackId)` - Get stack by ID
- `getAllStacks()` - Get all stacks
- `setActiveStack(stackId)` - Set active stack
- `addEffect(stackId, pluginId)` - Add effect to stack
- `removeEffect(stackId, effectId)` - Remove effect from stack
- `updateEffect(stackId, effectId, updates)` - Update effect properties
- `reorderEffect(stackId, effectId, newOrder)` - Reorder effect
- `toggleEffect(stackId, effectId)` - Enable/disable effect
- `savePreset(name, description, stackId)` - Save stack as preset
- `loadPreset(presetId)` - Load preset as new stack
- `deletePreset(presetId)` - Delete preset
- `generateCode(stackId, format)` - Generate code from stack

### EffectEngine Class

- `getInstance()` - Get singleton instance
- `applyStack(element, stackId)` - Apply effects to element
- `clearEffects(element)` - Clear all effects from element
- `getPerformance()` - Get performance metrics

## Roadmap

### Phase 1 (Current)
- ✅ Core architecture
- ✅ CSS Transform plugin
- ✅ CSS Filter plugin
- ✅ Effect stacks
- ✅ Presets system

### Phase 2 (Next)
- 🔄 WebGL Shader system
- 🔄 Visual shader editor (node-based)
- 🔄 Particle system
- 🔄 Physics integration

### Phase 3 (Future)
- 🔄 Animation timeline
- 🔄 Interaction triggers
- 🔄 Code generation
- 🔄 UI components

## Performance

- GPU-accelerated transforms and filters
- Efficient effect stacking with blend modes
- Real-time performance monitoring
- Optimized for 60fps

## License

Proprietary - Part of Artemis Project

## Author

**Matin Sanei** - [GitHub](https://github.com/matinsanei)
