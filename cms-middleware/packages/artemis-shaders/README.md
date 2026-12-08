# @artemis/shaders

WebGL Shader System for Artemis - Visual node-based shader editor with 100+ built-in shaders.

## Features

- 🎨 **Visual Shader Editor** - Node-based GLSL shader creation
- 📦 **50+ Shader Nodes** - Comprehensive node library (Math, Vector, Texture, Color)
- 🌟 **100+ Built-in Shaders** - Ready-to-use shaders across 5 categories
- ⚡ **GPU Accelerated** - Hardware-accelerated WebGL rendering
- 🔧 **Auto-generated UI** - Uniform controls generated from shader code
- 📊 **Real-time Preview** - Live shader rendering with performance metrics
- 🎯 **GLSL Code Generation** - Automatic shader code compilation from nodes

## Installation

```bash
pnpm add @artemis/shaders
```

## Quick Start

```typescript
import { useShaderEngine, ShaderNode } from '@artemis/shaders';

function MyComponent() {
  const { createShaderGraph, compileShader } = useShaderEngine();
  
  // Create a shader graph
  const graphId = createShaderGraph('My Shader');
  
  // Add nodes and compile
  const glsl = compileShader(graphId);
  
  return <div>Shader ready!</div>;
}
```

## Architecture

### Core Systems
- **WebGL Context Manager** - Manages WebGL contexts and resources
- **Shader Compiler** - Compiles node graphs to GLSL
- **Node System** - 50+ shader nodes with type validation
- **Shader Library** - 100+ pre-built shaders

### Node Categories
- **Input Nodes** (8) - Texture, Color, Float, Vec2/3/4, Time, Mouse
- **Math Nodes** (15) - Add, Multiply, Sin, Cos, Clamp, Mix, etc.
- **Vector Nodes** (10) - Combine/Split RGB, Dot/Cross Product, Normalize
- **Texture Nodes** (8) - Sample, UV Transform, Noise, Gradient
- **Color Nodes** (6) - HSV conversion, Hue Shift, Saturation
- **Output Node** (1) - Fragment Color

### Shader Library (100+ Shaders)
- **Distortion** (10) - Wave, Ripple, Swirl, Bulge, Glitch
- **Color** (15) - Grayscale, Sepia, Duotone, Color Grading
- **Blur** (8) - Gaussian, Radial, Motion, Bokeh
- **3D** (12) - Normal Mapping, PBR, Phong, Cel Shading
- **Post-Processing** (15) - Bloom, God Rays, Vignette, Film Grain

## Status

🚧 **In Development** - Core infrastructure being built

## License

PROPRIETARY - © 2025 Matin Sanei
