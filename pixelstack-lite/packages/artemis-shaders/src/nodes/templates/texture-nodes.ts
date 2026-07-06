/**
 * Texture Node Templates
 * Advanced texture manipulation nodes for shader graphs
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { NodeTemplate } from '../../core/types';

// ============================================================================
// UV Transform Node
// ============================================================================

export const UVTransformNode: NodeTemplate = {
  type: 'texture-uv-transform',
  name: 'UV Transform',
  category: 'texture',
  description: 'Transform UV coordinates (scale, rotate, translate)',
  icon: '🔄',
  color: '#06b6d4', // cyan-500
  
  inputs: [
    { name: 'uv', type: 'vec2', value: { x: 0, y: 0 } },
  ],
  outputs: [
    { name: 'uv', type: 'vec2', value: { x: 0, y: 0 } },
  ],
  
  defaultProperties: {
    scaleX: 1.0,
    scaleY: 1.0,
    rotation: 0.0,
    offsetX: 0.0,
    offsetY: 0.0,
  },
  
  generateGLSL: (node, inputs) => {
    const { scaleX, scaleY, rotation, offsetX, offsetY } = node.properties;
    const uvInput = inputs.uv || 'vUv';
    
    return `
      // UV Transform
      vec2 ${node.id}_center = vec2(0.5, 0.5);
      vec2 ${node.id}_uv = ${uvInput} - ${node.id}_center;
      
      // Rotation
      float ${node.id}_angle = ${rotation} * 3.14159265359 / 180.0;
      float ${node.id}_cos = cos(${node.id}_angle);
      float ${node.id}_sin = sin(${node.id}_angle);
      mat2 ${node.id}_rot = mat2(${node.id}_cos, -${node.id}_sin, ${node.id}_sin, ${node.id}_cos);
      ${node.id}_uv = ${node.id}_rot * ${node.id}_uv;
      
      // Scale
      ${node.id}_uv *= vec2(${scaleX}, ${scaleY});
      
      // Translate
      ${node.id}_uv += ${node.id}_center + vec2(${offsetX}, ${offsetY});
      
      vec2 ${node.id}_uv_out = ${node.id}_uv;
    `;
  },
};

// ============================================================================
// Perlin Noise Node
// ============================================================================

export const PerlinNoiseNode: NodeTemplate = {
  type: 'texture-noise-perlin',
  name: 'Perlin Noise',
  category: 'texture',
  description: 'Generate Perlin noise pattern',
  icon: '🌊',
  color: '#06b6d4',
  
  inputs: [
    { name: 'uv', type: 'vec2', value: { x: 0, y: 0 } },
  ],
  outputs: [
    { name: 'value', type: 'float', value: 0.0 },
  ],
  
  defaultProperties: {
    scale: 5.0,
    octaves: 4,
    persistence: 0.5,
  },
  
  generateGLSL: (node, inputs) => {
    const { scale, octaves, persistence } = node.properties;
    const uvInput = inputs.uv || 'vUv';
    
    return `
      // Perlin Noise Helper Functions
      float ${node.id}_random(vec2 st) {
        return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
      }
      
      float ${node.id}_noise(vec2 st) {
        vec2 i = floor(st);
        vec2 f = fract(st);
        
        float a = ${node.id}_random(i);
        float b = ${node.id}_random(i + vec2(1.0, 0.0));
        float c = ${node.id}_random(i + vec2(0.0, 1.0));
        float d = ${node.id}_random(i + vec2(1.0, 1.0));
        
        vec2 u = f * f * (3.0 - 2.0 * f);
        
        return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
      }
      
      // Perlin Noise with Octaves
      float ${node.id}_value = 0.0;
      float ${node.id}_amplitude = 1.0;
      float ${node.id}_frequency = ${scale};
      
      for (int i = 0; i < ${octaves}; i++) {
        ${node.id}_value += ${node.id}_amplitude * ${node.id}_noise(${uvInput} * ${node.id}_frequency);
        ${node.id}_frequency *= 2.0;
        ${node.id}_amplitude *= ${persistence};
      }
    `;
  },
};

// ============================================================================
// Gradient Node
// ============================================================================

export const GradientNode: NodeTemplate = {
  type: 'texture-gradient',
  name: 'Gradient',
  category: 'texture',
  description: 'Generate linear or radial gradient',
  icon: '🌈',
  color: '#06b6d4',
  
  inputs: [
    { name: 'uv', type: 'vec2', value: { x: 0, y: 0 } },
  ],
  outputs: [
    { name: 'value', type: 'float', value: 0.0 },
  ],
  
  defaultProperties: {
    type: 'linear', // 'linear' or 'radial'
    angle: 0.0,
    centerX: 0.5,
    centerY: 0.5,
  },
  
  generateGLSL: (node, inputs) => {
    const { type, angle, centerX, centerY } = node.properties;
    const uvInput = inputs.uv || 'vUv';
    
    if (type === 'radial') {
      return `
        // Radial Gradient
        vec2 ${node.id}_center = vec2(${centerX}, ${centerY});
        float ${node.id}_value = distance(${uvInput}, ${node.id}_center);
      `;
    } else {
      return `
        // Linear Gradient
        float ${node.id}_angle = ${angle} * 3.14159265359 / 180.0;
        vec2 ${node.id}_dir = vec2(cos(${node.id}_angle), sin(${node.id}_angle));
        float ${node.id}_value = dot(${uvInput} - 0.5, ${node.id}_dir) + 0.5;
      `;
    }
  },
};

// ============================================================================
// Voronoi Node
// ============================================================================

export const VoronoiNode: NodeTemplate = {
  type: 'texture-voronoi',
  name: 'Voronoi',
  category: 'texture',
  description: 'Generate Voronoi (cellular) noise pattern',
  icon: '🔷',
  color: '#06b6d4',
  
  inputs: [
    { name: 'uv', type: 'vec2', value: { x: 0, y: 0 } },
  ],
  outputs: [
    { name: 'value', type: 'float', value: 0.0 },
    { name: 'cellColor', type: 'vec3', value: { x: 0, y: 0, z: 0 } },
  ],
  
  defaultProperties: {
    scale: 5.0,
    randomness: 1.0,
  },
  
  generateGLSL: (node, inputs) => {
    const { scale, randomness } = node.properties;
    const uvInput = inputs.uv || 'vUv';
    
    return `
      // Voronoi Noise
      vec2 ${node.id}_st = ${uvInput} * ${scale};
      vec2 ${node.id}_i_st = floor(${node.id}_st);
      vec2 ${node.id}_f_st = fract(${node.id}_st);
      
      float ${node.id}_min_dist = 1.0;
      vec2 ${node.id}_min_point = vec2(0.0);
      
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec2 ${node.id}_neighbor = vec2(float(x), float(y));
          vec2 ${node.id}_point = ${node.id}_neighbor + vec2(
            fract(sin(dot(${node.id}_i_st + ${node.id}_neighbor, vec2(12.9898, 78.233))) * 43758.5453),
            fract(sin(dot(${node.id}_i_st + ${node.id}_neighbor, vec2(39.3468, 11.135))) * 43758.5453)
          ) * ${randomness};
          
          float ${node.id}_dist = length(${node.id}_point - ${node.id}_f_st);
          
          if (${node.id}_dist < ${node.id}_min_dist) {
            ${node.id}_min_dist = ${node.id}_dist;
            ${node.id}_min_point = ${node.id}_point;
          }
        }
      }
      
      float ${node.id}_value = ${node.id}_min_dist;
      vec3 ${node.id}_cellColor = vec3(
        fract(sin(dot(${node.id}_min_point, vec2(12.9898, 78.233))) * 43758.5453),
        fract(sin(dot(${node.id}_min_point, vec2(39.3468, 11.135))) * 43758.5453),
        fract(sin(dot(${node.id}_min_point, vec2(73.1282, 57.421))) * 43758.5453)
      );
    `;
  },
};

// ============================================================================
// Checker Pattern Node
// ============================================================================

export const CheckerNode: NodeTemplate = {
  type: 'texture-checker',
  name: 'Checker',
  category: 'texture',
  description: 'Generate checkerboard pattern',
  icon: '▦',
  color: '#06b6d4',
  
  inputs: [
    { name: 'uv', type: 'vec2', value: { x: 0, y: 0 } },
  ],
  outputs: [
    { name: 'value', type: 'float', value: 0.0 },
  ],
  
  defaultProperties: {
    scale: 8.0,
  },
  
  generateGLSL: (node, inputs) => {
    const { scale } = node.properties;
    const uvInput = inputs.uv || 'vUv';
    
    return `
      // Checker Pattern
      vec2 ${node.id}_st = ${uvInput} * ${scale};
      float ${node.id}_value = mod(floor(${node.id}_st.x) + floor(${node.id}_st.y), 2.0);
    `;
  },
};

// ============================================================================
// Grid Pattern Node
// ============================================================================

export const GridNode: NodeTemplate = {
  type: 'texture-grid',
  name: 'Grid',
  category: 'texture',
  description: 'Generate grid pattern',
  icon: '⊞',
  color: '#06b6d4',
  
  inputs: [
    { name: 'uv', type: 'vec2', value: { x: 0, y: 0 } },
  ],
  outputs: [
    { name: 'value', type: 'float', value: 0.0 },
  ],
  
  defaultProperties: {
    scale: 10.0,
    thickness: 0.1,
  },
  
  generateGLSL: (node, inputs) => {
    const { scale, thickness } = node.properties;
    const uvInput = inputs.uv || 'vUv';
    
    return `
      // Grid Pattern
      vec2 ${node.id}_st = fract(${uvInput} * ${scale});
      float ${node.id}_x = step(${node.id}_st.x, ${thickness}) + step(1.0 - ${thickness}, ${node.id}_st.x);
      float ${node.id}_y = step(${node.id}_st.y, ${thickness}) + step(1.0 - ${thickness}, ${node.id}_st.y);
      float ${node.id}_value = max(${node.id}_x, ${node.id}_y);
    `;
  },
};

// ============================================================================
// Polar Coordinates Node
// ============================================================================

export const PolarNode: NodeTemplate = {
  type: 'texture-polar',
  name: 'Polar Coordinates',
  category: 'texture',
  description: 'Convert UV to polar coordinates',
  icon: '🎯',
  color: '#06b6d4',
  
  inputs: [
    { name: 'uv', type: 'vec2', value: { x: 0, y: 0 } },
  ],
  outputs: [
    { name: 'angle', type: 'float', value: 0.0 },
    { name: 'radius', type: 'float', value: 0.0 },
    { name: 'polar', type: 'vec2', value: { x: 0, y: 0 } },
  ],
  
  defaultProperties: {
    centerX: 0.5,
    centerY: 0.5,
  },
  
  generateGLSL: (node, inputs) => {
    const { centerX, centerY } = node.properties;
    const uvInput = inputs.uv || 'vUv';
    
    return `
      // Polar Coordinates
      vec2 ${node.id}_center = vec2(${centerX}, ${centerY});
      vec2 ${node.id}_delta = ${uvInput} - ${node.id}_center;
      float ${node.id}_angle = atan(${node.id}_delta.y, ${node.id}_delta.x) / (2.0 * 3.14159265359) + 0.5;
      float ${node.id}_radius = length(${node.id}_delta);
      vec2 ${node.id}_polar = vec2(${node.id}_angle, ${node.id}_radius);
    `;
  },
};

// ============================================================================
// Simplex Noise Node
// ============================================================================

export const SimplexNoiseNode: NodeTemplate = {
  type: 'texture-noise-simplex',
  name: 'Simplex Noise',
  category: 'texture',
  description: 'Generate Simplex noise (smoother than Perlin)',
  icon: '🌀',
  color: '#06b6d4',
  
  inputs: [
    { name: 'uv', type: 'vec2', value: { x: 0, y: 0 } },
  ],
  outputs: [
    { name: 'value', type: 'float', value: 0.0 },
  ],
  
  defaultProperties: {
    scale: 5.0,
  },
  
  generateGLSL: (node, inputs) => {
    const { scale } = node.properties;
    const uvInput = inputs.uv || 'vUv';
    
    return `
      // Simplex Noise (2D)
      vec3 ${node.id}_mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec2 ${node.id}_mod289_2(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec3 ${node.id}_permute(vec3 x) { return ${node.id}_mod289(((x * 34.0) + 1.0) * x); }
      
      float ${node.id}_snoise(vec2 v) {
        const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
        vec2 i = floor(v + dot(v, C.yy));
        vec2 x0 = v - i + dot(i, C.xx);
        vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
        vec4 x12 = x0.xyxy + C.xxzz;
        x12.xy -= i1;
        i = ${node.id}_mod289_2(i);
        vec3 p = ${node.id}_permute(${node.id}_permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
        vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
        m = m * m;
        m = m * m;
        vec3 x = 2.0 * fract(p * C.www) - 1.0;
        vec3 h = abs(x) - 0.5;
        vec3 ox = floor(x + 0.5);
        vec3 a0 = x - ox;
        m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
        vec3 g;
        g.x = a0.x * x0.x + h.x * x0.y;
        g.yz = a0.yz * x12.xz + h.yz * x12.yw;
        return 130.0 * dot(m, g);
      }
      
      float ${node.id}_value = ${node.id}_snoise(${uvInput} * ${scale}) * 0.5 + 0.5;
    `;
  },
};

// ============================================================================
// Export all texture nodes
// ============================================================================

export const TextureNodes: NodeTemplate[] = [
  UVTransformNode,
  PerlinNoiseNode,
  GradientNode,
  VoronoiNode,
  CheckerNode,
  GridNode,
  PolarNode,
  SimplexNoiseNode,
];
