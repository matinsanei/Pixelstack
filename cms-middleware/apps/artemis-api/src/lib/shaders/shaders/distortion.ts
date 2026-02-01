/**
 * Distortion Shaders
 * Built-in distortion effect shaders
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { ShaderPreset } from '../core/types';

// ============================================================================
// Wave Distortion
// ============================================================================

export const WaveDistortion: ShaderPreset = {
  id: 'distortion-wave',
  name: 'Wave Distortion',
  category: 'distortion',
  description: 'Sine wave distortion effect',
  tags: ['wave', 'distortion', 'liquid'],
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
    uniform float u_time;
    uniform float u_amplitude;
    uniform float u_frequency;
    uniform float u_speed;
    
    varying vec2 vUv;
    
    void main() {
      vec2 uv = vUv;
      
      // Apply wave distortion
      float wave = sin(uv.y * u_frequency + u_time * u_speed) * u_amplitude;
      uv.x += wave;
      
      gl_FragColor = texture2D(u_texture, uv);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_time', type: 'float', value: 0.0 },
    { name: 'u_amplitude', type: 'float', value: 0.05, min: 0, max: 0.2, step: 0.01 },
    { name: 'u_frequency', type: 'float', value: 10.0, min: 1, max: 50, step: 1 },
    { name: 'u_speed', type: 'float', value: 2.0, min: 0, max: 10, step: 0.1 },
  ],
};

// ============================================================================
// Ripple Effect
// ============================================================================

export const RippleEffect: ShaderPreset = {
  id: 'distortion-ripple',
  name: 'Ripple',
  category: 'distortion',
  description: 'Circular ripple distortion',
  tags: ['ripple', 'water', 'circular'],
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
    uniform float u_time;
    uniform vec2 u_center;
    uniform float u_strength;
    uniform float u_frequency;
    uniform float u_speed;
    
    varying vec2 vUv;
    
    void main() {
      vec2 uv = vUv;
      vec2 dir = uv - u_center;
      float dist = length(dir);
      
      float ripple = sin(dist * u_frequency - u_time * u_speed) * u_strength;
      uv += normalize(dir) * ripple;
      
      gl_FragColor = texture2D(u_texture, uv);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_time', type: 'float', value: 0.0 },
    { name: 'u_center', type: 'vec2', value: { x: 0.5, y: 0.5 } },
    { name: 'u_strength', type: 'float', value: 0.03, min: 0, max: 0.1, step: 0.001 },
    { name: 'u_frequency', type: 'float', value: 20.0, min: 1, max: 100, step: 1 },
    { name: 'u_speed', type: 'float', value: 3.0, min: 0, max: 10, step: 0.1 },
  ],
};

// ============================================================================
// Swirl Effect
// ============================================================================

export const SwirlEffect: ShaderPreset = {
  id: 'distortion-swirl',
  name: 'Swirl',
  category: 'distortion',
  description: 'Twisting swirl distortion',
  tags: ['swirl', 'twist', 'spiral'],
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
    uniform float u_radius;
    uniform float u_angle;
    
    varying vec2 vUv;
    
    void main() {
      vec2 uv = vUv;
      vec2 texSize = vec2(1.0, 1.0); // Assuming square aspect ratio for simplicity
      vec2 center = u_center;
      
      vec2 tc = uv - center;
      float dist = length(tc);
      
      if (dist < u_radius) {
        float percent = (u_radius - dist) / u_radius;
        float theta = percent * percent * u_angle;
        float s = sin(theta);
        float c = cos(theta);
        tc = vec2(dot(tc, vec2(c, -s)), dot(tc, vec2(s, c)));
      }
      
      uv = tc + center;
      gl_FragColor = texture2D(u_texture, uv);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_center', type: 'vec2', value: { x: 0.5, y: 0.5 } },
    { name: 'u_radius', type: 'float', value: 0.5, min: 0.1, max: 1.0, step: 0.01 },
    { name: 'u_angle', type: 'float', value: 5.0, min: -10, max: 10, step: 0.1 },
  ],
};

// ============================================================================
// Pixelate Effect
// ============================================================================

export const PixelateEffect: ShaderPreset = {
  id: 'distortion-pixelate',
  name: 'Pixelate',
  category: 'distortion',
  description: 'Retro pixelation effect',
  tags: ['pixel', 'retro', '8bit'],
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
    uniform float u_pixels;
    
    varying vec2 vUv;
    
    void main() {
      float dx = 1.0 / u_pixels;
      float dy = 1.0 / u_pixels;
      vec2 coord = vec2(
        dx * floor(vUv.x / dx),
        dy * floor(vUv.y / dy)
      );
      gl_FragColor = texture2D(u_texture, coord);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_pixels', type: 'float', value: 50.0, min: 1, max: 200, step: 1 },
  ],
};

// ============================================================================
// Glitch Effect
// ============================================================================

export const GlitchEffect: ShaderPreset = {
  id: 'distortion-glitch',
  name: 'Glitch',
  category: 'distortion',
  description: 'Digital glitch and chromatic aberration',
  tags: ['glitch', 'cyberpunk', 'error'],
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
    uniform float u_time;
    uniform float u_amount;
    
    varying vec2 vUv;
    
    float rand(vec2 co) {
      return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
    }
    
    void main() {
      vec2 uv = vUv;
      float time = u_time;
      
      // Create random offset
      float split = rand(vec2(time, floor(uv.y * 20.0)));
      float offset = (split - 0.5) * u_amount * 0.1;
      
      // RGB Split
      float r = texture2D(u_texture, uv + vec2(offset, 0.0)).r;
      float g = texture2D(u_texture, uv).g;
      float b = texture2D(u_texture, uv - vec2(offset, 0.0)).b;
      
      gl_FragColor = vec4(r, g, b, 1.0);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_time', type: 'float', value: 0.0 },
    { name: 'u_amount', type: 'float', value: 0.5, min: 0, max: 1.0, step: 0.01 },
  ],
};

export const DistortionShaders = [
  WaveDistortion,
  RippleEffect,
  SwirlEffect,
  PixelateEffect,
  GlitchEffect,
];
