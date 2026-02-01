/**
 * 3D Shaders
 * Lighting and material shaders for 3D rendering
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { ShaderPreset } from '../core/types';

// ============================================================================
// Phong Lighting
// ============================================================================

export const PhongLighting: ShaderPreset = {
  id: '3d-phong',
  name: 'Phong Lighting',
  category: '3d',
  description: 'Classic Phong lighting model',
  tags: ['lighting', 'phong', '3d'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 uv;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    uniform mat3 u_normalMatrix;
    
    varying vec3 vNormal;
    varying vec3 vPosition;
    varying vec2 vUv;
    
    void main() {
      vUv = uv;
      vNormal = normalize(u_normalMatrix * normal);
      vec4 worldPosition = u_modelMatrix * vec4(position, 1.0);
      vPosition = worldPosition.xyz;
      gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform vec3 u_lightPosition;
    uniform vec3 u_cameraPosition;
    uniform vec3 u_ambientColor;
    uniform vec3 u_diffuseColor;
    uniform vec3 u_specularColor;
    uniform float u_shininess;
    
    varying vec3 vNormal;
    varying vec3 vPosition;
    varying vec2 vUv;
    
    void main() {
      vec3 normal = normalize(vNormal);
      vec3 lightDir = normalize(u_lightPosition - vPosition);
      vec3 viewDir = normalize(u_cameraPosition - vPosition);
      vec3 reflectDir = reflect(-lightDir, normal);
      
      // Ambient
      vec3 ambient = u_ambientColor;
      
      // Diffuse
      float diff = max(dot(normal, lightDir), 0.0);
      vec3 diffuse = diff * u_diffuseColor;
      
      // Specular
      float spec = pow(max(dot(viewDir, reflectDir), 0.0), u_shininess);
      vec3 specular = spec * u_specularColor;
      
      vec3 result = ambient + diffuse + specular;
      gl_FragColor = vec4(result, 1.0);
    }
  `,
  
  uniforms: [
    { name: 'u_modelMatrix', type: 'mat4', value: null },
    { name: 'u_viewMatrix', type: 'mat4', value: null },
    { name: 'u_projectionMatrix', type: 'mat4', value: null },
    { name: 'u_normalMatrix', type: 'mat3', value: null },
    { name: 'u_lightPosition', type: 'vec3', value: { x: 5, y: 5, z: 5 } },
    { name: 'u_cameraPosition', type: 'vec3', value: { x: 0, y: 0, z: 5 } },
    { name: 'u_ambientColor', type: 'vec3', value: { x: 0.2, y: 0.2, z: 0.2 } },
    { name: 'u_diffuseColor', type: 'vec3', value: { x: 0.8, y: 0.8, z: 0.8 } },
    { name: 'u_specularColor', type: 'vec3', value: { x: 1.0, y: 1.0, z: 1.0 } },
    { name: 'u_shininess', type: 'float', value: 32.0, min: 1, max: 256, step: 1 },
  ],
};

// ============================================================================
// Normal Mapping
// ============================================================================

export const NormalMapping: ShaderPreset = {
  id: '3d-normal-mapping',
  name: 'Normal Mapping',
  category: '3d',
  description: 'Surface detail using normal maps',
  tags: ['normal', 'mapping', 'detail'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec3 tangent;
    attribute vec2 uv;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    
    varying vec2 vUv;
    varying vec3 vTangent;
    varying vec3 vBitangent;
    varying vec3 vNormal;
    varying vec3 vPosition;
    
    void main() {
      vUv = uv;
      vNormal = normalize((u_modelMatrix * vec4(normal, 0.0)).xyz);
      vTangent = normalize((u_modelMatrix * vec4(tangent, 0.0)).xyz);
      vBitangent = cross(vNormal, vTangent);
      
      vec4 worldPosition = u_modelMatrix * vec4(position, 1.0);
      vPosition = worldPosition.xyz;
      gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform sampler2D u_normalMap;
    uniform sampler2D u_diffuseMap;
    uniform vec3 u_lightPosition;
    uniform float u_normalStrength;
    
    varying vec2 vUv;
    varying vec3 vTangent;
    varying vec3 vBitangent;
    varying vec3 vNormal;
    varying vec3 vPosition;
    
    void main() {
      // Sample normal map
      vec3 normalMap = texture2D(u_normalMap, vUv).xyz * 2.0 - 1.0;
      normalMap.xy *= u_normalStrength;
      
      // Transform to world space
      mat3 TBN = mat3(vTangent, vBitangent, vNormal);
      vec3 normal = normalize(TBN * normalMap);
      
      // Simple lighting
      vec3 lightDir = normalize(u_lightPosition - vPosition);
      float diff = max(dot(normal, lightDir), 0.0);
      
      vec3 color = texture2D(u_diffuseMap, vUv).rgb;
      vec3 result = color * (0.3 + 0.7 * diff);
      
      gl_FragColor = vec4(result, 1.0);
    }
  `,
  
  uniforms: [
    { name: 'u_modelMatrix', type: 'mat4', value: null },
    { name: 'u_viewMatrix', type: 'mat4', value: null },
    { name: 'u_projectionMatrix', type: 'mat4', value: null },
    { name: 'u_normalMap', type: 'sampler2D', value: null },
    { name: 'u_diffuseMap', type: 'sampler2D', value: null },
    { name: 'u_lightPosition', type: 'vec3', value: { x: 5, y: 5, z: 5 } },
    { name: 'u_normalStrength', type: 'float', value: 1.0, min: 0, max: 2.0, step: 0.1 },
  ],
};

// ============================================================================
// Cel Shading (Toon Shading)
// ============================================================================

export const CelShading: ShaderPreset = {
  id: '3d-cel-shading',
  name: 'Cel Shading',
  category: '3d',
  description: 'Cartoon/anime style shading',
  tags: ['cel', 'toon', 'cartoon'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec3 position;
    attribute vec3 normal;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    uniform mat3 u_normalMatrix;
    
    varying vec3 vNormal;
    varying vec3 vPosition;
    
    void main() {
      vNormal = normalize(u_normalMatrix * normal);
      vec4 worldPosition = u_modelMatrix * vec4(position, 1.0);
      vPosition = worldPosition.xyz;
      gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform vec3 u_lightPosition;
    uniform vec3 u_baseColor;
    uniform int u_levels;
    uniform float u_outlineThickness;
    
    varying vec3 vNormal;
    varying vec3 vPosition;
    
    void main() {
      vec3 normal = normalize(vNormal);
      vec3 lightDir = normalize(u_lightPosition - vPosition);
      
      // Quantize lighting
      float intensity = dot(normal, lightDir);
      float levels = float(u_levels);
      intensity = floor(intensity * levels) / levels;
      intensity = max(intensity, 0.2);
      
      vec3 color = u_baseColor * intensity;
      gl_FragColor = vec4(color, 1.0);
    }
  `,
  
  uniforms: [
    { name: 'u_modelMatrix', type: 'mat4', value: null },
    { name: 'u_viewMatrix', type: 'mat4', value: null },
    { name: 'u_projectionMatrix', type: 'mat4', value: null },
    { name: 'u_normalMatrix', type: 'mat3', value: null },
    { name: 'u_lightPosition', type: 'vec3', value: { x: 5, y: 5, z: 5 } },
    { name: 'u_baseColor', type: 'vec3', value: { x: 0.8, y: 0.4, z: 0.2 } },
    { name: 'u_levels', type: 'float', value: 3, min: 2, max: 10, step: 1 },
    { name: 'u_outlineThickness', type: 'float', value: 0.1, min: 0, max: 0.5, step: 0.01 },
  ],
};

// ============================================================================
// Rim Lighting (Fresnel)
// ============================================================================

export const RimLighting: ShaderPreset = {
  id: '3d-rim-lighting',
  name: 'Rim Lighting',
  category: '3d',
  description: 'Edge glow using Fresnel effect',
  tags: ['rim', 'fresnel', 'glow'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec3 position;
    attribute vec3 normal;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    uniform mat3 u_normalMatrix;
    
    varying vec3 vNormal;
    varying vec3 vPosition;
    
    void main() {
      vNormal = normalize(u_normalMatrix * normal);
      vec4 worldPosition = u_modelMatrix * vec4(position, 1.0);
      vPosition = worldPosition.xyz;
      gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform vec3 u_cameraPosition;
    uniform vec3 u_rimColor;
    uniform float u_rimPower;
    uniform float u_rimIntensity;
    
    varying vec3 vNormal;
    varying vec3 vPosition;
    
    void main() {
      vec3 normal = normalize(vNormal);
      vec3 viewDir = normalize(u_cameraPosition - vPosition);
      
      // Fresnel effect
      float rim = 1.0 - max(dot(viewDir, normal), 0.0);
      rim = pow(rim, u_rimPower) * u_rimIntensity;
      
      vec3 color = u_rimColor * rim;
      gl_FragColor = vec4(color, rim);
    }
  `,
  
  uniforms: [
    { name: 'u_modelMatrix', type: 'mat4', value: null },
    { name: 'u_viewMatrix', type: 'mat4', value: null },
    { name: 'u_projectionMatrix', type: 'mat4', value: null },
    { name: 'u_normalMatrix', type: 'mat3', value: null },
    { name: 'u_cameraPosition', type: 'vec3', value: { x: 0, y: 0, z: 5 } },
    { name: 'u_rimColor', type: 'vec3', value: { x: 0.3, y: 0.6, z: 1.0 } },
    { name: 'u_rimPower', type: 'float', value: 3.0, min: 0.5, max: 10.0, step: 0.1 },
    { name: 'u_rimIntensity', type: 'float', value: 1.5, min: 0, max: 5.0, step: 0.1 },
  ],
};

// ============================================================================
// Matcap (Material Capture)
// ============================================================================

export const Matcap: ShaderPreset = {
  id: '3d-matcap',
  name: 'Matcap',
  category: '3d',
  description: 'Material capture shading',
  tags: ['matcap', 'material', 'fast'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec3 position;
    attribute vec3 normal;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    uniform mat3 u_normalMatrix;
    
    varying vec3 vNormal;
    
    void main() {
      vNormal = normalize(u_normalMatrix * normal);
      gl_Position = u_projectionMatrix * u_viewMatrix * u_modelMatrix * vec4(position, 1.0);
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform sampler2D u_matcapTexture;
    
    varying vec3 vNormal;
    
    void main() {
      vec3 viewNormal = normalize(vNormal);
      vec2 matcapUV = viewNormal.xy * 0.5 + 0.5;
      vec4 matcapColor = texture2D(u_matcapTexture, matcapUV);
      
      gl_FragColor = matcapColor;
    }
  `,
  
  uniforms: [
    { name: 'u_modelMatrix', type: 'mat4', value: null },
    { name: 'u_viewMatrix', type: 'mat4', value: null },
    { name: 'u_projectionMatrix', type: 'mat4', value: null },
    { name: 'u_normalMatrix', type: 'mat3', value: null },
    { name: 'u_matcapTexture', type: 'sampler2D', value: null },
  ],
};

// ============================================================================
// Reflection Mapping
// ============================================================================

export const ReflectionMapping: ShaderPreset = {
  id: '3d-reflection',
  name: 'Reflection Mapping',
  category: '3d',
  description: 'Environment reflection',
  tags: ['reflection', 'environment', 'cubemap'],
  createdAt: Date.now(),
  
  vertexShader: `
    attribute vec3 position;
    attribute vec3 normal;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    uniform mat3 u_normalMatrix;
    
    varying vec3 vNormal;
    varying vec3 vPosition;
    
    void main() {
      vNormal = normalize(u_normalMatrix * normal);
      vec4 worldPosition = u_modelMatrix * vec4(position, 1.0);
      vPosition = worldPosition.xyz;
      gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
    }
  `,
  
  fragmentShader: `
    precision mediump float;
    
    uniform sampler2D u_envMap;
    uniform vec3 u_cameraPosition;
    uniform float u_reflectivity;
    
    varying vec3 vNormal;
    varying vec3 vPosition;
    
    void main() {
      vec3 normal = normalize(vNormal);
      vec3 viewDir = normalize(vPosition - u_cameraPosition);
      vec3 reflectDir = reflect(viewDir, normal);
      
      // Convert reflection direction to UV
      float m = 2.0 * sqrt(reflectDir.x * reflectDir.x + reflectDir.y * reflectDir.y + (reflectDir.z + 1.0) * (reflectDir.z + 1.0));
      vec2 envUV = reflectDir.xy / m + 0.5;
      
      vec4 envColor = texture2D(u_envMap, envUV);
      gl_FragColor = vec4(envColor.rgb * u_reflectivity, 1.0);
    }
  `,
  
  uniforms: [
    { name: 'u_modelMatrix', type: 'mat4', value: null },
    { name: 'u_viewMatrix', type: 'mat4', value: null },
    { name: 'u_projectionMatrix', type: 'mat4', value: null },
    { name: 'u_normalMatrix', type: 'mat3', value: null },
    { name: 'u_envMap', type: 'sampler2D', value: null },
    { name: 'u_cameraPosition', type: 'vec3', value: { x: 0, y: 0, z: 5 } },
    { name: 'u_reflectivity', type: 'float', value: 1.0, min: 0, max: 1.0, step: 0.01 },
  ],
};

export const ThreeDShaders = [
  PhongLighting,
  NormalMapping,
  CelShading,
  RimLighting,
  Matcap,
  ReflectionMapping,
];
