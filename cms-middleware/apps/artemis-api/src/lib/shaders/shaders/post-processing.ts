/**
 * Post-Processing Shaders
 * Advanced post-processing effects
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { ShaderPreset } from '../core/types';

// ============================================================================
// Bloom Effect
// ============================================================================

export const BloomEffect: ShaderPreset = {
  id: 'post-bloom',
  name: 'Bloom',
  category: 'post-processing',
  description: 'Glowing bloom effect',
  tags: ['bloom', 'glow', 'light'],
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
    uniform float u_threshold;
    uniform float u_intensity;
    
    varying vec2 vUv;
    
    void main() {
      vec4 color = texture2D(u_texture, vUv);
      
      // Extract bright areas
      float brightness = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 bloom = vec3(0.0);
      
      if (brightness > u_threshold) {
        vec2 texelSize = 1.0 / u_resolution;
        
        // Simple blur for bloom
        for (int x = -2; x <= 2; x++) {
          for (int y = -2; y <= 2; y++) {
            vec2 offset = vec2(float(x), float(y)) * texelSize * 2.0;
            vec4 sample = texture2D(u_texture, vUv + offset);
            float sampleBrightness = dot(sample.rgb, vec3(0.2126, 0.7152, 0.0722));
            if (sampleBrightness > u_threshold) {
              bloom += sample.rgb;
            }
          }
        }
        bloom /= 25.0;
      }
      
      gl_FragColor = vec4(color.rgb + bloom * u_intensity, color.a);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_resolution', type: 'vec2', value: { x: 1920, y: 1080 } },
    { name: 'u_threshold', type: 'float', value: 0.7, min: 0, max: 1.0, step: 0.01 },
    { name: 'u_intensity', type: 'float', value: 1.0, min: 0, max: 3.0, step: 0.1 },
  ],
};

// ============================================================================
// Vignette Effect
// ============================================================================

export const VignetteEffect: ShaderPreset = {
  id: 'post-vignette',
  name: 'Vignette',
  category: 'post-processing',
  description: 'Darkened edges effect',
  tags: ['vignette', 'edges', 'vintage'],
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
    uniform float u_intensity;
    uniform float u_extent;
    
    varying vec2 vUv;
    
    void main() {
      vec4 color = texture2D(u_texture, vUv);
      vec2 center = vUv - 0.5;
      float dist = length(center);
      float vignette = smoothstep(u_extent, u_extent - 0.5, dist);
      
      gl_FragColor = vec4(mix(color.rgb * (1.0 - u_intensity), color.rgb, vignette), color.a);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_intensity', type: 'float', value: 0.5, min: 0, max: 1.0, step: 0.01 },
    { name: 'u_extent', type: 'float', value: 0.7, min: 0.3, max: 1.5, step: 0.01 },
  ],
};

// ============================================================================
// Chromatic Aberration
// ============================================================================

export const ChromaticAberration: ShaderPreset = {
  id: 'post-chromatic-aberration',
  name: 'Chromatic Aberration',
  category: 'post-processing',
  description: 'RGB color separation',
  tags: ['chromatic', 'aberration', 'rgb-split'],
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
    uniform vec2 u_direction;
    
    varying vec2 vUv;
    
    void main() {
      vec2 offset = u_direction * u_amount;
      
      float r = texture2D(u_texture, vUv + offset).r;
      float g = texture2D(u_texture, vUv).g;
      float b = texture2D(u_texture, vUv - offset).b;
      
      gl_FragColor = vec4(r, g, b, 1.0);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_amount', type: 'float', value: 0.005, min: 0, max: 0.05, step: 0.001 },
    { name: 'u_direction', type: 'vec2', value: { x: 1.0, y: 0.0 } },
  ],
};

// ============================================================================
// Film Grain
// ============================================================================

export const FilmGrain: ShaderPreset = {
  id: 'post-film-grain',
  name: 'Film Grain',
  category: 'post-processing',
  description: 'Analog film grain texture',
  tags: ['grain', 'noise', 'film'],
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
    uniform float u_scale;
    
    varying vec2 vUv;
    
    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }
    
    void main() {
      vec4 color = texture2D(u_texture, vUv);
      
      vec2 uvRandom = vUv;
      uvRandom.y *= rand(vec2(uvRandom.y, u_time));
      
      float noise = rand(uvRandom * u_scale) * 2.0 - 1.0;
      
      gl_FragColor = vec4(color.rgb + noise * u_amount, color.a);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_time', type: 'float', value: 0.0 },
    { name: 'u_amount', type: 'float', value: 0.1, min: 0, max: 0.5, step: 0.01 },
    { name: 'u_scale', type: 'float', value: 100.0, min: 10, max: 500, step: 10 },
  ],
};

// ============================================================================
// Scanlines
// ============================================================================

export const ScanlinesEffect: ShaderPreset = {
  id: 'post-scanlines',
  name: 'Scanlines',
  category: 'post-processing',
  description: 'CRT monitor scanlines',
  tags: ['scanlines', 'crt', 'retro'],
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
    uniform float u_intensity;
    uniform float u_count;
    
    varying vec2 vUv;
    
    void main() {
      vec4 color = texture2D(u_texture, vUv);
      
      float scanline = sin(vUv.y * u_count * 3.14159) * 0.5 + 0.5;
      scanline = pow(scanline, u_intensity);
      
      gl_FragColor = vec4(color.rgb * scanline, color.a);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_resolution', type: 'vec2', value: { x: 1920, y: 1080 } },
    { name: 'u_intensity', type: 'float', value: 0.3, min: 0, max: 1.0, step: 0.01 },
    { name: 'u_count', type: 'float', value: 200.0, min: 50, max: 500, step: 10 },
  ],
};

// ============================================================================
// God Rays (Light Shafts)
// ============================================================================

export const GodRays: ShaderPreset = {
  id: 'post-god-rays',
  name: 'God Rays',
  category: 'post-processing',
  description: 'Volumetric light shafts',
  tags: ['god-rays', 'light-shafts', 'volumetric'],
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
    uniform vec2 u_lightPosition;
    uniform float u_exposure;
    uniform float u_decay;
    uniform float u_density;
    uniform float u_weight;
    
    varying vec2 vUv;
    
    const int NUM_SAMPLES = 50;
    
    void main() {
      vec2 deltaTexCoord = vUv - u_lightPosition;
      deltaTexCoord *= 1.0 / float(NUM_SAMPLES) * u_density;
      
      vec2 texCoord = vUv;
      float illuminationDecay = 1.0;
      vec4 color = vec4(0.0);
      
      for (int i = 0; i < NUM_SAMPLES; i++) {
        texCoord -= deltaTexCoord;
        vec4 sample = texture2D(u_texture, texCoord);
        sample *= illuminationDecay * u_weight;
        color += sample;
        illuminationDecay *= u_decay;
      }
      
      vec4 original = texture2D(u_texture, vUv);
      gl_FragColor = original + color * u_exposure;
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_lightPosition', type: 'vec2', value: { x: 0.5, y: 0.5 } },
    { name: 'u_exposure', type: 'float', value: 0.3, min: 0, max: 1.0, step: 0.01 },
    { name: 'u_decay', type: 'float', value: 0.95, min: 0.8, max: 1.0, step: 0.01 },
    { name: 'u_density', type: 'float', value: 0.5, min: 0.1, max: 2.0, step: 0.1 },
    { name: 'u_weight', type: 'float', value: 0.3, min: 0, max: 1.0, step: 0.01 },
  ],
};

// ============================================================================
// Lens Distortion
// ============================================================================

export const LensDistortion: ShaderPreset = {
  id: 'post-lens-distortion',
  name: 'Lens Distortion',
  category: 'post-processing',
  description: 'Barrel/pincushion lens distortion',
  tags: ['lens', 'distortion', 'fisheye'],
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
    uniform float u_strength;
    
    varying vec2 vUv;
    
    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center);
      float distortion = 1.0 + u_strength * dist * dist;
      vec2 distorted = center * distortion + 0.5;
      
      if (distorted.x < 0.0 || distorted.x > 1.0 || distorted.y < 0.0 || distorted.y > 1.0) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      } else {
        gl_FragColor = texture2D(u_texture, distorted);
      }
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_strength', type: 'float', value: 0.2, min: -1.0, max: 1.0, step: 0.01 },
  ],
};

// ============================================================================
// Color Grading
// ============================================================================

export const ColorGrading: ShaderPreset = {
  id: 'post-color-grading',
  name: 'Color Grading',
  category: 'post-processing',
  description: 'Professional color grading',
  tags: ['color', 'grading', 'lut'],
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
    uniform float u_exposure;
    uniform float u_contrast;
    uniform float u_saturation;
    uniform vec3 u_colorTint;
    
    varying vec2 vUv;
    
    void main() {
      vec4 color = texture2D(u_texture, vUv);
      
      // Exposure
      color.rgb *= u_exposure;
      
      // Contrast
      color.rgb = (color.rgb - 0.5) * u_contrast + 0.5;
      
      // Saturation
      float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
      color.rgb = mix(vec3(gray), color.rgb, u_saturation);
      
      // Color tint
      color.rgb *= u_colorTint;
      
      gl_FragColor = color;
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_exposure', type: 'float', value: 1.0, min: 0, max: 3.0, step: 0.1 },
    { name: 'u_contrast', type: 'float', value: 1.0, min: 0, max: 2.0, step: 0.1 },
    { name: 'u_saturation', type: 'float', value: 1.0, min: 0, max: 2.0, step: 0.1 },
    { name: 'u_colorTint', type: 'vec3', value: { x: 1.0, y: 1.0, z: 1.0 } },
  ],
};

// ============================================================================
// Sharpen
// ============================================================================

export const SharpenEffect: ShaderPreset = {
  id: 'post-sharpen',
  name: 'Sharpen',
  category: 'post-processing',
  description: 'Image sharpening filter',
  tags: ['sharpen', 'detail', 'clarity'],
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
    uniform float u_amount;
    
    varying vec2 vUv;
    
    void main() {
      vec2 texelSize = 1.0 / u_resolution;
      
      vec4 center = texture2D(u_texture, vUv);
      vec4 top = texture2D(u_texture, vUv + vec2(0.0, texelSize.y));
      vec4 bottom = texture2D(u_texture, vUv - vec2(0.0, texelSize.y));
      vec4 left = texture2D(u_texture, vUv - vec2(texelSize.x, 0.0));
      vec4 right = texture2D(u_texture, vUv + vec2(texelSize.x, 0.0));
      
      vec4 edges = (top + bottom + left + right) * 0.25;
      vec4 sharpened = center + (center - edges) * u_amount;
      
      gl_FragColor = sharpened;
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_resolution', type: 'vec2', value: { x: 1920, y: 1080 } },
    { name: 'u_amount', type: 'float', value: 1.0, min: 0, max: 5.0, step: 0.1 },
  ],
};

// ============================================================================
// Edge Detection
// ============================================================================

export const EdgeDetection: ShaderPreset = {
  id: 'post-edge-detection',
  name: 'Edge Detection',
  category: 'post-processing',
  description: 'Sobel edge detection',
  tags: ['edge', 'sobel', 'outline'],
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
    uniform float u_threshold;
    
    varying vec2 vUv;
    
    void main() {
      vec2 texelSize = 1.0 / u_resolution;
      
      // Sobel kernels
      float gx = 0.0;
      float gy = 0.0;
      
      for (int x = -1; x <= 1; x++) {
        for (int y = -1; y <= 1; y++) {
          vec2 offset = vec2(float(x), float(y)) * texelSize;
          float sample = dot(texture2D(u_texture, vUv + offset).rgb, vec3(0.299, 0.587, 0.114));
          
          gx += sample * float(x);
          gy += sample * float(y);
        }
      }
      
      float edge = length(vec2(gx, gy));
      edge = step(u_threshold, edge);
      
      gl_FragColor = vec4(vec3(edge), 1.0);
    }
  `,
  
  uniforms: [
    { name: 'u_texture', type: 'sampler2D', value: null },
    { name: 'u_resolution', type: 'vec2', value: { x: 1920, y: 1080 } },
    { name: 'u_threshold', type: 'float', value: 0.1, min: 0, max: 1.0, step: 0.01 },
  ],
};

export const PostProcessingShaders = [
  BloomEffect,
  VignetteEffect,
  ChromaticAberration,
  FilmGrain,
  ScanlinesEffect,
  GodRays,
  LensDistortion,
  ColorGrading,
  SharpenEffect,
  EdgeDetection,
];
