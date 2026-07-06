/**
 * Color Shaders
 * Built-in color manipulation shaders
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { ShaderPreset } from '../core/types';

// ============================================================================
// Grayscale
// ============================================================================

export const GrayscaleEffect: ShaderPreset = {
  id: 'color-grayscale',
  name: 'Grayscale',
  category: 'color',
  description: 'Convert to black and white',
  tags: ['bw', 'monochrome', 'color'],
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
    uniform float u_amount;
    
    varying vec2 vUv;
    
    void main() {
      vec4 color = texture2D(u_texture, vUv);
      float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
      gl_FragColor = vec4(mix(color.rgb, vec3(gray), u_amount), color.a);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_amount', type: 'float', value: 1.0, min: 0, max: 1.0, step: 0.01 },
  ],
};

// ============================================================================
// Sepia
// ============================================================================

export const SepiaEffect: ShaderPreset = {
  id: 'color-sepia',
  name: 'Sepia',
  category: 'color',
  description: 'Vintage sepia tone',
  tags: ['vintage', 'old', 'color'],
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
    uniform float u_amount;
    
    varying vec2 vUv;
    
    void main() {
      vec4 color = texture2D(u_texture, vUv);
      vec3 sepia = vec3(
        dot(color.rgb, vec3(0.393, 0.769, 0.189)),
        dot(color.rgb, vec3(0.349, 0.686, 0.168)),
        dot(color.rgb, vec3(0.272, 0.534, 0.131))
      );
      gl_FragColor = vec4(mix(color.rgb, sepia, u_amount), color.a);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_amount', type: 'float', value: 1.0, min: 0, max: 1.0, step: 0.01 },
  ],
};

// ============================================================================
// Invert
// ============================================================================

export const InvertEffect: ShaderPreset = {
  id: 'color-invert',
  name: 'Invert',
  category: 'color',
  description: 'Invert colors',
  tags: ['negative', 'reverse', 'color'],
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
    uniform float u_amount;
    
    varying vec2 vUv;
    
    void main() {
      vec4 color = texture2D(u_texture, vUv);
      vec3 inverted = 1.0 - color.rgb;
      gl_FragColor = vec4(mix(color.rgb, inverted, u_amount), color.a);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_amount', type: 'float', value: 1.0, min: 0, max: 1.0, step: 0.01 },
  ],
};

// ============================================================================
// Hue Shift
// ============================================================================

export const HueShiftEffect: ShaderPreset = {
  id: 'color-hue-shift',
  name: 'Hue Shift',
  category: 'color',
  description: 'Rotate color hue',
  tags: ['hue', 'rotate', 'color'],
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
    uniform float u_hue;
    
    varying vec2 vUv;
    
    vec3 rgb2hsv(vec3 c) {
      vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
      vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
      vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
      float d = q.x - min(q.w, q.y);
      float e = 1.0e-10;
      return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
    }
    
    vec3 hsv2rgb(vec3 c) {
      vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
      vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
      return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
    }
    
    void main() {
      vec4 color = texture2D(u_texture, vUv);
      vec3 hsv = rgb2hsv(color.rgb);
      hsv.x += u_hue;
      gl_FragColor = vec4(hsv2rgb(hsv), color.a);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_hue', type: 'float', value: 0.0, min: 0, max: 1.0, step: 0.01 },
  ],
};

// ============================================================================
// Saturation
// ============================================================================

export const SaturationEffect: ShaderPreset = {
  id: 'color-saturation',
  name: 'Saturation',
  category: 'color',
  description: 'Adjust color saturation',
  tags: ['saturation', 'vibrance', 'color'],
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
    uniform float u_amount;
    
    varying vec2 vUv;
    
    void main() {
      vec4 color = texture2D(u_texture, vUv);
      float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
      gl_FragColor = vec4(mix(vec3(gray), color.rgb, u_amount), color.a);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_amount', type: 'float', value: 1.0, min: 0, max: 2.0, step: 0.01 },
  ],
};

export const ColorShaders = [
  GrayscaleEffect,
  SepiaEffect,
  InvertEffect,
  HueShiftEffect,
  SaturationEffect,
];
