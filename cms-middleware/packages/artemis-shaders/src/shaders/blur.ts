/**
 * Blur Shaders
 * Built-in blur effect shaders
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { ShaderPreset } from '../core/types';

// ============================================================================
// Gaussian Blur
// ============================================================================

export const GaussianBlur: ShaderPreset = {
  id: 'blur-gaussian',
  name: 'Gaussian Blur',
  category: 'blur',
  description: 'Smooth Gaussian blur',
  tags: ['blur', 'smooth', 'gaussian'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec2 position;
    attribute vec2 uv;
    varying vec2 vUv;
    
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform sampler2D u_texture;
    uniform vec2 u_resolution;
    uniform float u_radius;
    
    varying vec2 vUv;
    
    void main() {
      vec2 texelSize = 1.0 / u_resolution;
      vec4 color = vec4(0.0);
      float total = 0.0;
      
      // 9-tap Gaussian kernel
      float kernel[9];
      kernel[0] = 0.05; kernel[1] = 0.09; kernel[2] = 0.12;
      kernel[3] = 0.15; kernel[4] = 0.16; kernel[5] = 0.15;
      kernel[6] = 0.12; kernel[7] = 0.09; kernel[8] = 0.05;
      
      for (int x = -4; x <= 4; x++) {
        for (int y = -4; y <= 4; y++) {
          vec2 offset = vec2(float(x), float(y)) * texelSize * u_radius;
          float weight = kernel[x + 4] * kernel[y + 4];
          color += texture2D(u_texture, vUv + offset) * weight;
          total += weight;
        }
      }
      
      gl_FragColor = color / total;
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_resolution', type: 'vec2', value: { x: 1920, y: 1080 } },
    { name: 'u_radius', type: 'float', value: 2.0, min: 0, max: 10, step: 0.1 },
  ],
};

// ============================================================================
// Box Blur
// ============================================================================

export const BoxBlur: ShaderPreset = {
  id: 'blur-box',
  name: 'Box Blur',
  category: 'blur',
  description: 'Simple box blur (fast)',
  tags: ['blur', 'box', 'fast'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec2 position;
    attribute vec2 uv;
    varying vec2 vUv;
    
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform sampler2D u_texture;
    uniform vec2 u_resolution;
    uniform float u_radius;
    
    varying vec2 vUv;
    
    void main() {
      vec2 texelSize = 1.0 / u_resolution;
      vec4 color = vec4(0.0);
      float count = 0.0;
      
      int iRadius = int(u_radius);
      for (int x = -8; x <= 8; x++) {
        if (abs(x) > iRadius) continue;
        for (int y = -8; y <= 8; y++) {
          if (abs(y) > iRadius) continue;
          vec2 offset = vec2(float(x), float(y)) * texelSize;
          color += texture2D(u_texture, vUv + offset);
          count += 1.0;
        }
      }
      
      gl_FragColor = color / count;
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_resolution', type: 'vec2', value: { x: 1920, y: 1080 } },
    { name: 'u_radius', type: 'float', value: 3.0, min: 1, max: 8, step: 1 },
  ],
};

// ============================================================================
// Radial Blur
// ============================================================================

export const RadialBlur: ShaderPreset = {
  id: 'blur-radial',
  name: 'Radial Blur',
  category: 'blur',
  description: 'Blur radiating from center',
  tags: ['blur', 'radial', 'zoom'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec2 position;
    attribute vec2 uv;
    varying vec2 vUv;
    
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform sampler2D u_texture;
    uniform vec2 u_center;
    uniform float u_strength;
    
    varying vec2 vUv;
    
    void main() {
      vec2 dir = vUv - u_center;
      float dist = length(dir);
      dir = normalize(dir);
      
      vec4 color = vec4(0.0);
      float total = 0.0;
      
      for (int i = 0; i < 10; i++) {
        float t = float(i) / 10.0;
        float weight = 1.0 - t;
        vec2 offset = dir * t * u_strength * dist;
        color += texture2D(u_texture, vUv - offset) * weight;
        total += weight;
      }
      
      gl_FragColor = color / total;
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_center', type: 'vec2', value: { x: 0.5, y: 0.5 } },
    { name: 'u_strength', type: 'float', value: 0.1, min: 0, max: 0.5, step: 0.01 },
  ],
};

// ============================================================================
// Motion Blur
// ============================================================================

export const MotionBlur: ShaderPreset = {
  id: 'blur-motion',
  name: 'Motion Blur',
  category: 'blur',
  description: 'Directional motion blur',
  tags: ['blur', 'motion', 'speed'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec2 position;
    attribute vec2 uv;
    varying vec2 vUv;
    
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform sampler2D u_texture;
    uniform vec2 u_velocity;
    uniform int u_samples;
    
    varying vec2 vUv;
    
    void main() {
      vec4 color = vec4(0.0);
      
      for (int i = 0; i < 16; i++) {
        if (i >= u_samples) break;
        float t = float(i) / float(u_samples);
        vec2 offset = u_velocity * t;
        color += texture2D(u_texture, vUv - offset);
      }
      
      gl_FragColor = color / float(u_samples);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_velocity', type: 'vec2', value: { x: 0.05, y: 0.0 } },
    { name: 'u_samples', type: 'float', value: 8, min: 4, max: 16, step: 1 },
  ],
};

// ============================================================================
// Zoom Blur
// ============================================================================

export const ZoomBlur: ShaderPreset = {
  id: 'blur-zoom',
  name: 'Zoom Blur',
  category: 'blur',
  description: 'Zoom/explosion blur effect',
  tags: ['blur', 'zoom', 'explosion'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec2 position;
    attribute vec2 uv;
    varying vec2 vUv;
    
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform sampler2D u_texture;
    uniform vec2 u_center;
    uniform float u_strength;
    
    varying vec2 vUv;
    
    void main() {
      vec4 color = vec4(0.0);
      float total = 0.0;
      
      vec2 toCenter = u_center - vUv;
      
      for (int i = 0; i < 12; i++) {
        float t = float(i) / 12.0;
        float weight = 1.0;
        vec2 offset = toCenter * t * u_strength;
        color += texture2D(u_texture, vUv + offset) * weight;
        total += weight;
      }
      
      gl_FragColor = color / total;
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_center', type: 'vec2', value: { x: 0.5, y: 0.5 } },
    { name: 'u_strength', type: 'float', value: 0.1, min: 0, max: 0.3, step: 0.01 },
  ],
};

// ============================================================================
// Directional Blur
// ============================================================================

export const DirectionalBlur: ShaderPreset = {
  id: 'blur-directional',
  name: 'Directional Blur',
  category: 'blur',
  description: 'Blur in specific direction',
  tags: ['blur', 'directional', 'angle'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec2 position;
    attribute vec2 uv;
    varying vec2 vUv;
    
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform sampler2D u_texture;
    uniform float u_angle;
    uniform float u_strength;
    
    varying vec2 vUv;
    
    void main() {
      vec2 direction = vec2(cos(u_angle), sin(u_angle));
      vec4 color = vec4(0.0);
      
      for (int i = -5; i <= 5; i++) {
        float t = float(i) / 5.0;
        vec2 offset = direction * t * u_strength;
        color += texture2D(u_texture, vUv + offset);
      }
      
      gl_FragColor = color / 11.0;
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_angle', type: 'float', value: 0.0, min: 0, max: 6.28, step: 0.1 },
    { name: 'u_strength', type: 'float', value: 0.02, min: 0, max: 0.1, step: 0.001 },
  ],
};

// ============================================================================
// Bokeh Blur
// ============================================================================

export const BokehBlur: ShaderPreset = {
  id: 'blur-bokeh',
  name: 'Bokeh Blur',
  category: 'blur',
  description: 'Circular bokeh depth-of-field',
  tags: ['blur', 'bokeh', 'dof'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec2 position;
    attribute vec2 uv;
    varying vec2 vUv;
    
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform sampler2D u_texture;
    uniform vec2 u_resolution;
    uniform float u_radius;
    uniform float u_focus;
    
    varying vec2 vUv;
    
    void main() {
      vec2 texelSize = 1.0 / u_resolution;
      vec4 color = vec4(0.0);
      float total = 0.0;
      
      float dist = abs(vUv.y - u_focus);
      float blur = dist * u_radius;
      
      // Circular sampling pattern
      for (float angle = 0.0; angle < 6.28; angle += 0.5) {
        for (float r = 0.0; r < 1.0; r += 0.2) {
          vec2 offset = vec2(cos(angle), sin(angle)) * r * blur * texelSize;
          color += texture2D(u_texture, vUv + offset);
          total += 1.0;
        }
      }
      
      gl_FragColor = color / total;
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_resolution', type: 'vec2', value: { x: 1920, y: 1080 } },
    { name: 'u_radius', type: 'float', value: 5.0, min: 0, max: 20, step: 0.5 },
    { name: 'u_focus', type: 'float', value: 0.5, min: 0, max: 1.0, step: 0.01 },
  ],
};

// ============================================================================
// Tilt-Shift Blur
// ============================================================================

export const TiltShiftBlur: ShaderPreset = {
  id: 'blur-tilt-shift',
  name: 'Tilt-Shift',
  category: 'blur',
  description: 'Miniature/toy camera effect',
  tags: ['blur', 'tilt-shift', 'miniature'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec2 position;
    attribute vec2 uv;
    varying vec2 vUv;
    
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform sampler2D u_texture;
    uniform vec2 u_resolution;
    uniform float u_focusY;
    uniform float u_range;
    uniform float u_strength;
    
    varying vec2 vUv;
    
    void main() {
      vec2 texelSize = 1.0 / u_resolution;
      
      float dist = abs(vUv.y - u_focusY);
      float blur = smoothstep(0.0, u_range, dist) * u_strength;
      
      vec4 color = vec4(0.0);
      float total = 0.0;
      
      for (int x = -4; x <= 4; x++) {
        for (int y = -4; y <= 4; y++) {
          vec2 offset = vec2(float(x), float(y)) * texelSize * blur;
          color += texture2D(u_texture, vUv + offset);
          total += 1.0;
        }
      }
      
      gl_FragColor = color / total;
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_resolution', type: 'vec2', value: { x: 1920, y: 1080 } },
    { name: 'u_focusY', type: 'float', value: 0.5, min: 0, max: 1.0, step: 0.01 },
    { name: 'u_range', type: 'float', value: 0.3, min: 0.1, max: 0.5, step: 0.01 },
    { name: 'u_strength', type: 'float', value: 5.0, min: 0, max: 15, step: 0.5 },
  ],
};

export const BlurShaders = [
  GaussianBlur,
  BoxBlur,
  RadialBlur,
  MotionBlur,
  ZoomBlur,
  DirectionalBlur,
  BokehBlur,
  TiltShiftBlur,
];
