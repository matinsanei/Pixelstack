/**
 * @fileoverview Shader Editor - GLSL shader editor with live preview and uniform controls
 * @module artemis-codegen/shader
 */

/**
 * نوع‌های shader
 */
export type ShaderType = 'fragment' | 'vertex' | 'compute';

/**
 * نوع‌های uniform
 */
export type UniformType = 
  | 'float' 
  | 'int' 
  | 'bool'
  | 'vec2' 
  | 'vec3' 
  | 'vec4'
  | 'mat2'
  | 'mat3' 
  | 'mat4'
  | 'sampler2D'
  | 'samplerCube'
  | 'color';

/**
 * نوع‌های دسته‌بندی shader
 */
export type ShaderCategory = 
  | 'noise'
  | 'pattern'
  | 'distortion'
  | 'color'
  | 'lighting'
  | 'post-processing'
  | 'raymarching'
  | 'particle'
  | 'water'
  | 'fire'
  | 'terrain'
  | 'procedural'
  | 'utility'
  | 'custom';

/**
 * Uniform value types
 */
export type UniformValue = 
  | number 
  | boolean
  | number[] // for vec2/3/4, mat2/3/4
  | string   // for texture paths
  | { r: number; g: number; b: number; a?: number }; // for colors

/**
 * تعریف uniform
 */
export interface UniformDefinition {
  name: string;
  type: UniformType;
  value: UniformValue;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  description?: string;
}

/**
 * تعریف shader
 */
export interface ShaderDefinition {
  id: string;
  name: string;
  category: ShaderCategory;
  description?: string;
  vertexShader: string;
  fragmentShader: string;
  uniforms: Map<string, UniformDefinition>;
  tags?: string[];
  author?: string;
  thumbnail?: string; // base64 or URL
}

/**
 * نتیجه کامپایل shader
 */
export interface ShaderCompilationResult {
  success: boolean;
  errors: Array<{
    line: number;
    message: string;
    type: 'error' | 'warning';
  }>;
  warnings: string[];
}

/**
 * کد تولید شده shader
 */
export interface GeneratedShaderCode {
  // Three.js ShaderMaterial
  threejs: string;
  // React Three Fiber
  reactThreeFiber: string;
  // WebGL raw
  webgl: string;
  // Babylon.js
  babylonjs: string;
  // GLSL files
  glsl: {
    vertex: string;
    fragment: string;
  };
}

/**
 * Shader preset از کتابخانه
 */
export interface ShaderPreset {
  id: string;
  name: string;
  category: ShaderCategory;
  description: string;
  code: {
    vertex: string;
    fragment: string;
  };
  uniforms: UniformDefinition[];
  tags: string[];
  thumbnail?: string;
}

/**
 * کلاس اصلی Shader Editor
 */
export class ShaderEditor {
  private shaders: Map<string, ShaderDefinition> = new Map();
  private presets: Map<string, ShaderPreset> = new Map();
  private activeShader: string | null = null;

  constructor() {
    this.initializePresets();
  }

  /**
   * ایجاد shader جدید
   */
  createShader(
    name: string,
    category: ShaderCategory = 'custom',
    options?: {
      vertexShader?: string;
      fragmentShader?: string;
      description?: string;
    }
  ): ShaderDefinition {
    const id = `shader_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const shader: ShaderDefinition = {
      id,
      name,
      category,
      description: options?.description,
      vertexShader: options?.vertexShader || this.getDefaultVertexShader(),
      fragmentShader: options?.fragmentShader || this.getDefaultFragmentShader(),
      uniforms: new Map(),
      tags: [],
    };

    this.shaders.set(id, shader);
    this.activeShader = id;
    
    return shader;
  }

  /**
   * دریافت shader
   */
  getShader(id: string): ShaderDefinition | undefined {
    return this.shaders.get(id);
  }

  /**
   * به‌روزرسانی shader
   */
  updateShader(
    id: string,
    updates: {
      name?: string;
      category?: ShaderCategory;
      description?: string;
      vertexShader?: string;
      fragmentShader?: string;
      tags?: string[];
      author?: string;
      thumbnail?: string;
    }
  ): ShaderDefinition {
    const shader = this.shaders.get(id);
    if (!shader) {
      throw new Error(`Shader with id ${id} not found`);
    }

    Object.assign(shader, updates);
    return shader;
  }

  /**
   * حذف shader
   */
  deleteShader(id: string): boolean {
    if (this.activeShader === id) {
      this.activeShader = null;
    }
    return this.shaders.delete(id);
  }

  /**
   * افزودن uniform به shader
   */
  addUniform(
    shaderId: string,
    uniform: UniformDefinition
  ): ShaderDefinition {
    const shader = this.shaders.get(shaderId);
    if (!shader) {
      throw new Error(`Shader with id ${shaderId} not found`);
    }

    shader.uniforms.set(uniform.name, uniform);
    return shader;
  }

  /**
   * به‌روزرسانی uniform
   */
  updateUniform(
    shaderId: string,
    uniformName: string,
    updates: Partial<UniformDefinition>
  ): ShaderDefinition {
    const shader = this.shaders.get(shaderId);
    if (!shader) {
      throw new Error(`Shader with id ${shaderId} not found`);
    }

    const uniform = shader.uniforms.get(uniformName);
    if (!uniform) {
      throw new Error(`Uniform ${uniformName} not found in shader ${shaderId}`);
    }

    Object.assign(uniform, updates);
    return shader;
  }

  /**
   * حذف uniform
   */
  deleteUniform(shaderId: string, uniformName: string): boolean {
    const shader = this.shaders.get(shaderId);
    if (!shader) {
      throw new Error(`Shader with id ${shaderId} not found`);
    }

    return shader.uniforms.delete(uniformName);
  }

  /**
   * کامپایل و validate shader
   */
  compileShader(shaderId: string): ShaderCompilationResult {
    const shader = this.shaders.get(shaderId);
    if (!shader) {
      throw new Error(`Shader with id ${shaderId} not found`);
    }

    const errors: ShaderCompilationResult['errors'] = [];
    const warnings: string[] = [];

    // بررسی vertex shader
    const vertexErrors = this.validateGLSL(shader.vertexShader, 'vertex');
    errors.push(...vertexErrors);

    // بررسی fragment shader
    const fragmentErrors = this.validateGLSL(shader.fragmentShader, 'fragment');
    errors.push(...fragmentErrors);

    // بررسی uniforms
    const uniformWarnings = this.validateUniforms(shader);
    warnings.push(...uniformWarnings);

    return {
      success: errors.filter(e => e.type === 'error').length === 0,
      errors,
      warnings,
    };
  }

  /**
   * تولید کد Three.js
   */
  generateThreeJsCode(shaderId: string): string {
    const shader = this.shaders.get(shaderId);
    if (!shader) {
      throw new Error(`Shader with id ${shaderId} not found`);
    }

    const uniformsCode = this.generateThreeJsUniforms(shader.uniforms);

    return `import * as THREE from 'three';

// ${shader.name}
${shader.description ? `// ${shader.description}` : ''}

const ${this.toVariableName(shader.name)}Material = new THREE.ShaderMaterial({
  uniforms: {
${uniformsCode}
  },
  vertexShader: \`
${this.indentCode(shader.vertexShader, 4)}
  \`,
  fragmentShader: \`
${this.indentCode(shader.fragmentShader, 4)}
  \`,
  transparent: true,
  side: THREE.DoubleSide,
});

export { ${this.toVariableName(shader.name)}Material };`;
  }

  /**
   * تولید کد React Three Fiber
   */
  generateReactThreeFiberCode(shaderId: string): string {
    const shader = this.shaders.get(shaderId);
    if (!shader) {
      throw new Error(`Shader with id ${shaderId} not found`);
    }

    const uniformsCode = this.generateR3FUniforms(shader.uniforms);
    const componentName = this.toPascalCase(shader.name);

    return `import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ${shader.name}
${shader.description ? `// ${shader.description}` : ''}

const vertexShader = \`
${this.indentCode(shader.vertexShader, 2)}
\`;

const fragmentShader = \`
${this.indentCode(shader.fragmentShader, 2)}
\`;

export function ${componentName}Material(props) {
  const materialRef = useRef();
  
  // Animation loop for time-based effects
  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.u_time.value = state.clock.elapsedTime;
    }
  });

  return (
    <shaderMaterial
      ref={materialRef}
      attach="material"
      args={[{
        uniforms: {
${uniformsCode}
        },
        vertexShader,
        fragmentShader,
        transparent: true,
        side: THREE.DoubleSide,
      }]}
      {...props}
    />
  );
}`;
  }

  /**
   * تولید کد WebGL خالص
   */
  generateWebGLCode(shaderId: string): string {
    const shader = this.shaders.get(shaderId);
    if (!shader) {
      throw new Error(`Shader with id ${shaderId} not found`);
    }

    return `// ${shader.name} - WebGL Implementation
${shader.description ? `// ${shader.description}` : ''}

// Vertex Shader
const vertexShaderSource = \`
${this.indentCode(shader.vertexShader, 2)}
\`;

// Fragment Shader
const fragmentShaderSource = \`
${this.indentCode(shader.fragmentShader, 2)}
\`;

function createShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('Shader compilation error:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  
  return shader;
}

function createProgram(gl, vertexShader, fragmentShader) {
  const program = gl.createProgram();
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Program linking error:', gl.getProgramInfoLog(program));
    return null;
  }
  
  return program;
}

// Initialize
const canvas = document.getElementById('canvas');
const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');

const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);
const program = createProgram(gl, vertexShader, fragmentShader);

${this.generateWebGLUniforms(shader.uniforms)}

// Use program
gl.useProgram(program);`;
  }

  /**
   * تولید کد Babylon.js
   */
  generateBabylonJsCode(shaderId: string): string {
    const shader = this.shaders.get(shaderId);
    if (!shader) {
      throw new Error(`Shader with id ${shaderId} not found`);
    }

    const uniformsCode = this.generateBabylonUniforms(shader.uniforms);

    return `import * as BABYLON from '@babylonjs/core';

// ${shader.name}
${shader.description ? `// ${shader.description}` : ''}

BABYLON.Effect.ShadersStore["${this.toVariableName(shader.name)}VertexShader"] = \`
${this.indentCode(shader.vertexShader, 2)}
\`;

BABYLON.Effect.ShadersStore["${this.toVariableName(shader.name)}FragmentShader"] = \`
${this.indentCode(shader.fragmentShader, 2)}
\`;

export class ${this.toPascalCase(shader.name)}Material extends BABYLON.ShaderMaterial {
  constructor(name, scene) {
    super(name, scene, {
      vertex: "${this.toVariableName(shader.name)}",
      fragment: "${this.toVariableName(shader.name)}",
    }, {
      attributes: ["position", "normal", "uv"],
      uniforms: [${Array.from(shader.uniforms.keys()).map(u => `"${u}"`).join(', ')}],
    });
    
    // Set uniform values
${uniformsCode}
  }
}`;
  }

  /**
   * تولید کد کامل
   */
  generateFullCode(shaderId: string): GeneratedShaderCode {
    const shader = this.shaders.get(shaderId);
    if (!shader) {
      throw new Error(`Shader with id ${shaderId} not found`);
    }

    return {
      threejs: this.generateThreeJsCode(shaderId),
      reactThreeFiber: this.generateReactThreeFiberCode(shaderId),
      webgl: this.generateWebGLCode(shaderId),
      babylonjs: this.generateBabylonJsCode(shaderId),
      glsl: {
        vertex: shader.vertexShader,
        fragment: shader.fragmentShader,
      },
    };
  }

  /**
   * ایجاد shader از preset
   */
  createFromPreset(presetId: string, name?: string): ShaderDefinition {
    const preset = this.presets.get(presetId);
    if (!preset) {
      throw new Error(`Preset with id ${presetId} not found`);
    }

    const shader = this.createShader(
      name || preset.name,
      preset.category,
      {
        vertexShader: preset.code.vertex,
        fragmentShader: preset.code.fragment,
        description: preset.description,
      }
    );

    // افزودن uniforms
    preset.uniforms.forEach(uniform => {
      shader.uniforms.set(uniform.name, { ...uniform });
    });

    if (preset.tags) {
      shader.tags = [...preset.tags];
    }

    return shader;
  }

  /**
   * دریافت لیست presets
   */
  getPresets(category?: ShaderCategory): ShaderPreset[] {
    const presets = Array.from(this.presets.values());
    
    if (category) {
      return presets.filter(p => p.category === category);
    }
    
    return presets;
  }

  /**
   * جستجو در presets
   */
  searchPresets(query: string): ShaderPreset[] {
    const lowerQuery = query.toLowerCase();
    
    return Array.from(this.presets.values()).filter(preset => 
      preset.name.toLowerCase().includes(lowerQuery) ||
      preset.description.toLowerCase().includes(lowerQuery) ||
      preset.tags.some(tag => tag.toLowerCase().includes(lowerQuery))
    );
  }

  /**
   * Export shader به JSON
   */
  exportShader(shaderId: string): string {
    const shader = this.shaders.get(shaderId);
    if (!shader) {
      throw new Error(`Shader with id ${shaderId} not found`);
    }

    const shaderData = {
      ...shader,
      uniforms: Array.from(shader.uniforms.entries()).map(([uniformName, uniform]) => ({
        ...uniform,
        name: uniformName,
      })),
    };

    return JSON.stringify(shaderData, null, 2);
  }

  /**
   * Import shader از JSON
   */
  importShader(json: string): ShaderDefinition {
    const data = JSON.parse(json);
    
    const id = `shader_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const shader: ShaderDefinition = {
      id,
      name: data.name,
      category: data.category,
      description: data.description,
      vertexShader: data.vertexShader,
      fragmentShader: data.fragmentShader,
      uniforms: new Map(
        data.uniforms.map((u: any) => [u.name, u])
      ),
      tags: data.tags || [],
      author: data.author,
      thumbnail: data.thumbnail,
    };

    this.shaders.set(id, shader);
    return shader;
  }

  /**
   * تنظیم active shader
   */
  setActiveShader(shaderId: string | null): void {
    if (shaderId && !this.shaders.has(shaderId)) {
      throw new Error(`Shader with id ${shaderId} not found`);
    }
    this.activeShader = shaderId;
  }

  /**
   * دریافت active shader
   */
  getActiveShader(): ShaderDefinition | null {
    if (!this.activeShader) return null;
    return this.shaders.get(this.activeShader) || null;
  }

  /**
   * دریافت تمام shaders
   */
  getAllShaders(): ShaderDefinition[] {
    return Array.from(this.shaders.values());
  }

  // ==================== Private Methods ====================

  /**
   * دریافت default vertex shader
   */
  private getDefaultVertexShader(): string {
    return `precision mediump float;

attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;

uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform mat3 normalMatrix;

varying vec2 v_uv;
varying vec3 v_normal;
varying vec3 v_position;

void main() {
  v_uv = uv;
  v_normal = normalize(normalMatrix * normal);
  v_position = (modelMatrix * vec4(position, 1.0)).xyz;
  
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}`;
  }

  /**
   * دریافت default fragment shader
   */
  private getDefaultFragmentShader(): string {
    return `precision mediump float;

uniform float u_time;
uniform vec2 u_resolution;

varying vec2 v_uv;
varying vec3 v_normal;
varying vec3 v_position;

void main() {
  vec3 color = vec3(v_uv, 0.5 + 0.5 * sin(u_time));
  gl_FragColor = vec4(color, 1.0);
}`;
  }

  /**
   * Validate GLSL code
   */
  private validateGLSL(code: string, type: 'vertex' | 'fragment'): ShaderCompilationResult['errors'] {
    const errors: ShaderCompilationResult['errors'] = [];
    const lines = code.split('\n');

    // بررسی syntax ساده
    lines.forEach((line, index) => {
      const lineNum = index + 1;
      
      // بررسی semicolon
      if (line.trim() && 
          !line.trim().startsWith('//') &&
          !line.trim().startsWith('#') &&
          !line.trim().startsWith('/*') &&
          !line.trim().endsWith('{') &&
          !line.trim().endsWith('}') &&
          !line.trim().endsWith(';')) {
        
        // ممکن است نیاز به semicolon داشته باشد
        if (line.includes('=') || line.includes('float') || line.includes('vec')) {
          errors.push({
            line: lineNum,
            message: 'Missing semicolon',
            type: 'warning',
          });
        }
      }

      // بررسی main function
      if (type === 'vertex' && line.includes('gl_Position') && !code.includes('void main()')) {
        errors.push({
          line: lineNum,
          message: 'Missing main() function',
          type: 'error',
        });
      }

      if (type === 'fragment' && line.includes('gl_FragColor') && !code.includes('void main()')) {
        errors.push({
          line: lineNum,
          message: 'Missing main() function',
          type: 'error',
        });
      }
    });

    return errors;
  }

  /**
   * Validate uniforms
   */
  private validateUniforms(shader: ShaderDefinition): string[] {
    const warnings: string[] = [];
    const vertexCode = shader.vertexShader;
    const fragmentCode = shader.fragmentShader;

    // بررسی uniforms تعریف شده که استفاده نشده‌اند
    shader.uniforms.forEach((_uniform, name) => {
      const usedInVertex = vertexCode.includes(name);
      const usedInFragment = fragmentCode.includes(name);

      if (!usedInVertex && !usedInFragment) {
        warnings.push(`Uniform "${name}" is defined but not used`);
      }
    });

    return warnings;
  }

  /**
   * تولید Three.js uniforms code
   */
  private generateThreeJsUniforms(uniforms: Map<string, UniformDefinition>): string {
    const lines: string[] = [];

    uniforms.forEach((uniform) => {
      const value = this.formatUniformValueForThreeJs(uniform);
      lines.push(`    ${uniform.name}: { value: ${value} },`);
    });

    return lines.join('\n');
  }

  /**
   * تولید R3F uniforms code
   */
  private generateR3FUniforms(uniforms: Map<string, UniformDefinition>): string {
    const lines: string[] = [];

    uniforms.forEach((uniform) => {
      const value = this.formatUniformValueForThreeJs(uniform);
      lines.push(`          ${uniform.name}: { value: ${value} },`);
    });

    return lines.join('\n');
  }

  /**
   * تولید WebGL uniforms code
   */
  private generateWebGLUniforms(uniforms: Map<string, UniformDefinition>): string {
    const lines: string[] = [];

    uniforms.forEach((uniform) => {
      const location = `const ${uniform.name}Location = gl.getUniformLocation(program, '${uniform.name}');`;
      lines.push(location);

      const setter = this.getWebGLUniformSetter(uniform);
      lines.push(setter);
      lines.push('');
    });

    return lines.join('\n');
  }

  /**
   * تولید Babylon uniforms code
   */
  private generateBabylonUniforms(uniforms: Map<string, UniformDefinition>): string {
    const lines: string[] = [];

    uniforms.forEach((uniform) => {
      const value = this.formatUniformValueForBabylon(uniform);
      lines.push(`    this.set${this.toPascalCase(uniform.type)}("${uniform.name}", ${value});`);
    });

    return lines.join('\n');
  }

  /**
   * Format uniform value برای Three.js
   */
  private formatUniformValueForThreeJs(uniform: UniformDefinition): string {
    switch (uniform.type) {
      case 'float':
      case 'int':
      case 'bool':
        return String(uniform.value);
      
      case 'vec2':
        const vec2 = uniform.value as number[];
        return `new THREE.Vector2(${vec2[0]}, ${vec2[1]})`;
      
      case 'vec3':
        const vec3 = uniform.value as number[];
        return `new THREE.Vector3(${vec3[0]}, ${vec3[1]}, ${vec3[2]})`;
      
      case 'vec4':
        const vec4 = uniform.value as number[];
        return `new THREE.Vector4(${vec4[0]}, ${vec4[1]}, ${vec4[2]}, ${vec4[3]})`;
      
      case 'color':
        const color = uniform.value as { r: number; g: number; b: number };
        return `new THREE.Color(${color.r / 255}, ${color.g / 255}, ${color.b / 255})`;
      
      case 'sampler2D':
        return `new THREE.TextureLoader().load('${uniform.value}')`;
      
      default:
        return 'null';
    }
  }

  /**
   * Format uniform value برای Babylon.js
   */
  private formatUniformValueForBabylon(uniform: UniformDefinition): string {
    switch (uniform.type) {
      case 'float':
      case 'int':
      case 'bool':
        return String(uniform.value);
      
      case 'vec2':
        const vec2 = uniform.value as number[];
        return `new BABYLON.Vector2(${vec2[0]}, ${vec2[1]})`;
      
      case 'vec3':
        const vec3 = uniform.value as number[];
        return `new BABYLON.Vector3(${vec3[0]}, ${vec3[1]}, ${vec3[2]})`;
      
      case 'color':
        const color = uniform.value as { r: number; g: number; b: number };
        return `new BABYLON.Color3(${color.r / 255}, ${color.g / 255}, ${color.b / 255})`;
      
      default:
        return 'null';
    }
  }

  /**
   * دریافت WebGL uniform setter
   */
  private getWebGLUniformSetter(uniform: UniformDefinition): string {
    switch (uniform.type) {
      case 'float':
        return `gl.uniform1f(${uniform.name}Location, ${uniform.value});`;
      case 'int':
      case 'bool':
        return `gl.uniform1i(${uniform.name}Location, ${uniform.value});`;
      case 'vec2':
        const vec2 = uniform.value as number[];
        return `gl.uniform2f(${uniform.name}Location, ${vec2[0]}, ${vec2[1]});`;
      case 'vec3':
        const vec3 = uniform.value as number[];
        return `gl.uniform3f(${uniform.name}Location, ${vec3[0]}, ${vec3[1]}, ${vec3[2]});`;
      case 'vec4':
        const vec4 = uniform.value as number[];
        return `gl.uniform4f(${uniform.name}Location, ${vec4[0]}, ${vec4[1]}, ${vec4[2]}, ${vec4[3]});`;
      default:
        return `// TODO: Set ${uniform.type} uniform`;
    }
  }

  /**
   * Indent code
   */
  private indentCode(code: string, spaces: number): string {
    const indent = ' '.repeat(spaces);
    return code.split('\n').map(line => indent + line).join('\n');
  }

  /**
   * تبدیل به variable name
   */
  private toVariableName(name: string): string {
    return name
      .replace(/[^a-zA-Z0-9]/g, '_')
      .replace(/^[0-9]/, '_$&')
      .toLowerCase();
  }

  /**
   * تبدیل به PascalCase
   */
  private toPascalCase(name: string): string {
    return name
      .replace(/[^a-zA-Z0-9]/g, ' ')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join('');
  }

  /**
   * مقداردهی اولیه presets
   */
  private initializePresets(): void {
    // Noise shaders
    this.addPreset({
      id: 'simplex-noise',
      name: 'Simplex Noise',
      category: 'noise',
      description: '2D Simplex noise implementation',
      code: {
        vertex: this.getDefaultVertexShader(),
        fragment: `precision mediump float;

uniform float u_time;
uniform vec2 u_resolution;

varying vec2 v_uv;

// Simplex 2D noise
vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439,
           -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy) );
  vec2 x0 = v -   i + dot(i, C.xx);
  vec2 i1;
  i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 ))
  + i.x + vec3(0.0, i1.x, 1.0 ));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy),
    dot(x12.zw,x12.zw)), 0.0);
  m = m*m ;
  m = m*m ;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

void main() {
  vec2 st = v_uv * 5.0;
  float n = snoise(st + u_time * 0.5);
  
  vec3 color = vec3(n * 0.5 + 0.5);
  gl_FragColor = vec4(color, 1.0);
}`,
      },
      uniforms: [
        { name: 'u_time', type: 'float', value: 0, label: 'Time' },
        { name: 'u_resolution', type: 'vec2', value: [1920, 1080], label: 'Resolution' },
      ],
      tags: ['noise', 'procedural', 'simplex'],
    });

    // Pattern shaders
    this.addPreset({
      id: 'checkerboard',
      name: 'Checkerboard Pattern',
      category: 'pattern',
      description: 'Classic checkerboard pattern',
      code: {
        vertex: this.getDefaultVertexShader(),
        fragment: `precision mediump float;

uniform float u_scale;
uniform vec3 u_color1;
uniform vec3 u_color2;

varying vec2 v_uv;

void main() {
  vec2 pos = floor(v_uv * u_scale);
  float pattern = mod(pos.x + pos.y, 2.0);
  
  vec3 color = mix(u_color1, u_color2, pattern);
  gl_FragColor = vec4(color, 1.0);
}`,
      },
      uniforms: [
        { name: 'u_scale', type: 'float', value: 10, min: 1, max: 50, label: 'Scale' },
        { name: 'u_color1', type: 'color', value: { r: 255, g: 255, b: 255 }, label: 'Color 1' },
        { name: 'u_color2', type: 'color', value: { r: 0, g: 0, b: 0 }, label: 'Color 2' },
      ],
      tags: ['pattern', 'geometric', 'checker'],
    });

    // Water shader
    this.addPreset({
      id: 'water-waves',
      name: 'Water Waves',
      category: 'water',
      description: 'Animated water surface with waves',
      code: {
        vertex: this.getDefaultVertexShader(),
        fragment: `precision mediump float;

uniform float u_time;
uniform vec3 u_waterColor;
uniform float u_waveSpeed;
uniform float u_waveAmplitude;

varying vec2 v_uv;
varying vec3 v_normal;

void main() {
  vec2 uv = v_uv;
  
  // Create waves
  float wave1 = sin(uv.x * 10.0 + u_time * u_waveSpeed) * u_waveAmplitude;
  float wave2 = sin(uv.y * 8.0 - u_time * u_waveSpeed * 0.7) * u_waveAmplitude;
  float waves = wave1 + wave2;
  
  // Add some depth variation
  float depth = 1.0 - uv.y * 0.3;
  
  vec3 color = u_waterColor * depth;
  color += vec3(waves * 0.2);
  
  gl_FragColor = vec4(color, 0.8);
}`,
      },
      uniforms: [
        { name: 'u_time', type: 'float', value: 0, label: 'Time' },
        { name: 'u_waterColor', type: 'color', value: { r: 0, g: 150, b: 255 }, label: 'Water Color' },
        { name: 'u_waveSpeed', type: 'float', value: 1.0, min: 0, max: 5, step: 0.1, label: 'Wave Speed' },
        { name: 'u_waveAmplitude', type: 'float', value: 0.1, min: 0, max: 1, step: 0.01, label: 'Wave Amplitude' },
      ],
      tags: ['water', 'animated', 'waves', 'ocean'],
    });

    // FBM Noise (Fractional Brownian Motion)
    this.addPreset({
      id: 'fbm-noise',
      name: 'FBM Noise',
      category: 'noise',
      description: 'Fractional Brownian Motion noise for organic textures',
      code: {
        vertex: this.getDefaultVertexShader(),
        fragment: `precision mediump float;

uniform float u_time;
uniform float u_scale;
uniform int u_octaves;
uniform float u_persistence;

varying vec2 v_uv;

// Hash function
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// Value noise
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// FBM
float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  float frequency = 1.0;
  
  for (int i = 0; i < 8; i++) {
    if (i >= u_octaves) break;
    value += amplitude * noise(p * frequency);
    frequency *= 2.0;
    amplitude *= u_persistence;
  }
  
  return value;
}

void main() {
  vec2 st = v_uv * u_scale;
  float n = fbm(st + u_time * 0.2);
  
  vec3 color = vec3(n);
  gl_FragColor = vec4(color, 1.0);
}`,
      },
      uniforms: [
        { name: 'u_time', type: 'float', value: 0, label: 'Time' },
        { name: 'u_scale', type: 'float', value: 3.0, min: 0.1, max: 10, step: 0.1, label: 'Scale' },
        { name: 'u_octaves', type: 'int', value: 5, min: 1, max: 8, step: 1, label: 'Octaves' },
        { name: 'u_persistence', type: 'float', value: 0.5, min: 0, max: 1, step: 0.01, label: 'Persistence' },
      ],
      tags: ['noise', 'fbm', 'procedural', 'organic'],
    });

    // Voronoi
    this.addPreset({
      id: 'voronoi',
      name: 'Voronoi Pattern',
      category: 'pattern',
      description: 'Cellular/Voronoi pattern generator',
      code: {
        vertex: this.getDefaultVertexShader(),
        fragment: `precision mediump float;

uniform float u_time;
uniform float u_scale;
uniform vec3 u_color1;
uniform vec3 u_color2;

varying vec2 v_uv;

vec2 random2(vec2 p) {
  return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), 
                        dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}

void main() {
  vec2 st = v_uv * u_scale;
  vec2 i_st = floor(st);
  vec2 f_st = fract(st);
  
  float min_dist = 1.0;
  
  // Check neighboring cells
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 neighbor = vec2(float(x), float(y));
      vec2 point = random2(i_st + neighbor);
      point = 0.5 + 0.5 * sin(u_time * 0.5 + 6.2831 * point);
      
      vec2 diff = neighbor + point - f_st;
      float dist = length(diff);
      min_dist = min(min_dist, dist);
    }
  }
  
  vec3 color = mix(u_color1, u_color2, min_dist);
  gl_FragColor = vec4(color, 1.0);
}`,
      },
      uniforms: [
        { name: 'u_time', type: 'float', value: 0, label: 'Time' },
        { name: 'u_scale', type: 'float', value: 5.0, min: 1, max: 20, step: 0.5, label: 'Scale' },
        { name: 'u_color1', type: 'color', value: { r: 255, g: 100, b: 0 }, label: 'Color 1' },
        { name: 'u_color2', type: 'color', value: { r: 0, g: 100, b: 255 }, label: 'Color 2' },
      ],
      tags: ['voronoi', 'cellular', 'pattern', 'procedural'],
    });

    // Raymarching Sphere
    this.addPreset({
      id: 'raymarching-sphere',
      name: 'Raymarching Sphere',
      category: 'raymarching',
      description: 'Simple raymarched sphere with lighting',
      code: {
        vertex: this.getDefaultVertexShader(),
        fragment: `precision mediump float;

uniform float u_time;
uniform vec2 u_resolution;
uniform vec3 u_lightPos;

varying vec2 v_uv;

#define MAX_STEPS 100
#define MAX_DIST 100.0
#define SURF_DIST 0.01

float sdSphere(vec3 p, float r) {
  return length(p) - r;
}

float getDist(vec3 p) {
  float sphereDist = sdSphere(p - vec3(0, 1, 0), 1.0);
  float planeDist = p.y;
  return min(sphereDist, planeDist);
}

float rayMarch(vec3 ro, vec3 rd) {
  float dO = 0.0;
  
  for (int i = 0; i < MAX_STEPS; i++) {
    vec3 p = ro + rd * dO;
    float dS = getDist(p);
    dO += dS;
    if (dO > MAX_DIST || dS < SURF_DIST) break;
  }
  
  return dO;
}

vec3 getNormal(vec3 p) {
  float d = getDist(p);
  vec2 e = vec2(0.01, 0);
  
  vec3 n = d - vec3(
    getDist(p - e.xyy),
    getDist(p - e.yxy),
    getDist(p - e.yyx)
  );
  
  return normalize(n);
}

float getLight(vec3 p) {
  vec3 lightPos = u_lightPos;
  vec3 l = normalize(lightPos - p);
  vec3 n = getNormal(p);
  
  float dif = clamp(dot(n, l), 0.0, 1.0);
  float d = rayMarch(p + n * SURF_DIST * 2.0, l);
  if (d < length(lightPos - p)) dif *= 0.1;
  
  return dif;
}

void main() {
  vec2 uv = (v_uv - 0.5) * 2.0;
  uv.x *= u_resolution.x / u_resolution.y;
  
  vec3 ro = vec3(0, 1, -3);
  vec3 rd = normalize(vec3(uv, 1));
  
  float d = rayMarch(ro, rd);
  
  vec3 p = ro + rd * d;
  float dif = getLight(p);
  
  vec3 color = vec3(dif);
  gl_FragColor = vec4(color, 1.0);
}`,
      },
      uniforms: [
        { name: 'u_time', type: 'float', value: 0, label: 'Time' },
        { name: 'u_resolution', type: 'vec2', value: [1920, 1080], label: 'Resolution' },
        { name: 'u_lightPos', type: 'vec3', value: [2, 5, -3], label: 'Light Position' },
      ],
      tags: ['raymarching', '3d', 'sdf', 'lighting'],
    });

    // Fire Effect
    this.addPreset({
      id: 'fire-effect',
      name: 'Fire Effect',
      category: 'fire',
      description: 'Animated fire/flame effect',
      code: {
        vertex: this.getDefaultVertexShader(),
        fragment: `precision mediump float;

uniform float u_time;
uniform float u_intensity;
uniform vec3 u_fireColor1;
uniform vec3 u_fireColor2;

varying vec2 v_uv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  
  for (int i = 0; i < 6; i++) {
    value += amplitude * noise(p);
    p *= 2.0;
    amplitude *= 0.5;
  }
  
  return value;
}

void main() {
  vec2 uv = v_uv;
  
  // Create upward movement
  vec2 q = vec2(uv.x, uv.y - u_time * 0.5);
  
  // Distortion
  q.x += fbm(q * 3.0 + u_time) * 0.1;
  
  // Multiple layers of noise
  float n1 = fbm(q * 3.0);
  float n2 = fbm(q * 6.0);
  
  // Combine noises
  float fire = n1 * 0.7 + n2 * 0.3;
  
  // Shape the fire
  fire *= smoothstep(0.0, 0.2, uv.y);
  fire *= smoothstep(1.0, 0.7, uv.y);
  fire *= smoothstep(0.0, 0.2, uv.x);
  fire *= smoothstep(1.0, 0.8, uv.x);
  
  // Apply intensity
  fire = pow(fire, 1.0 / u_intensity);
  
  // Color gradient
  vec3 color = mix(u_fireColor1, u_fireColor2, fire);
  color *= fire;
  
  gl_FragColor = vec4(color, fire);
}`,
      },
      uniforms: [
        { name: 'u_time', type: 'float', value: 0, label: 'Time' },
        { name: 'u_intensity', type: 'float', value: 1.5, min: 0.5, max: 3, step: 0.1, label: 'Intensity' },
        { name: 'u_fireColor1', type: 'color', value: { r: 255, g: 200, b: 0 }, label: 'Inner Color' },
        { name: 'u_fireColor2', type: 'color', value: { r: 255, g: 50, b: 0 }, label: 'Outer Color' },
      ],
      tags: ['fire', 'flame', 'animated', 'particle'],
    });

    // Bloom Post-Processing
    this.addPreset({
      id: 'bloom-postprocess',
      name: 'Bloom Post-Process',
      category: 'post-processing',
      description: 'Bloom/glow post-processing effect',
      code: {
        vertex: this.getDefaultVertexShader(),
        fragment: `precision mediump float;

uniform sampler2D u_texture;
uniform float u_threshold;
uniform float u_intensity;
uniform vec2 u_resolution;

varying vec2 v_uv;

vec3 blur(sampler2D tex, vec2 uv, vec2 resolution) {
  vec3 color = vec3(0.0);
  float total = 0.0;
  
  float radius = 5.0;
  
  for (float x = -radius; x <= radius; x += 1.0) {
    for (float y = -radius; y <= radius; y += 1.0) {
      vec2 offset = vec2(x, y) / resolution;
      float weight = 1.0 - length(vec2(x, y)) / radius;
      weight = max(weight, 0.0);
      
      color += texture2D(tex, uv + offset).rgb * weight;
      total += weight;
    }
  }
  
  return color / total;
}

void main() {
  vec3 original = texture2D(u_texture, v_uv).rgb;
  
  // Extract bright areas
  vec3 bright = max(original - u_threshold, 0.0);
  
  // Blur bright areas
  vec3 bloom = blur(u_texture, v_uv, u_resolution);
  bloom = bright * u_intensity;
  
  // Combine with original
  vec3 color = original + bloom;
  
  gl_FragColor = vec4(color, 1.0);
}`,
      },
      uniforms: [
        { name: 'u_texture', type: 'sampler2D', value: '', label: 'Input Texture' },
        { name: 'u_threshold', type: 'float', value: 0.8, min: 0, max: 1, step: 0.01, label: 'Threshold' },
        { name: 'u_intensity', type: 'float', value: 1.5, min: 0, max: 5, step: 0.1, label: 'Intensity' },
        { name: 'u_resolution', type: 'vec2', value: [1920, 1080], label: 'Resolution' },
      ],
      tags: ['bloom', 'glow', 'post-processing', 'fx'],
    });

    // Gradient Shader
    this.addPreset({
      id: 'gradient',
      name: 'Multi-Color Gradient',
      category: 'color',
      description: 'Smooth multi-color gradient',
      code: {
        vertex: this.getDefaultVertexShader(),
        fragment: `precision mediump float;

uniform vec3 u_color1;
uniform vec3 u_color2;
uniform vec3 u_color3;
uniform float u_angle;
uniform float u_smoothness;

varying vec2 v_uv;

void main() {
  // Rotate UV
  float rad = u_angle * 3.14159 / 180.0;
  vec2 uv = v_uv - 0.5;
  uv = vec2(
    uv.x * cos(rad) - uv.y * sin(rad),
    uv.x * sin(rad) + uv.y * cos(rad)
  ) + 0.5;
  
  // Create gradient
  float t = uv.y;
  t = smoothstep(0.0, u_smoothness, t);
  t = smoothstep(1.0, 1.0 - u_smoothness, t);
  
  vec3 color;
  if (t < 0.5) {
    color = mix(u_color1, u_color2, t * 2.0);
  } else {
    color = mix(u_color2, u_color3, (t - 0.5) * 2.0);
  }
  
  gl_FragColor = vec4(color, 1.0);
}`,
      },
      uniforms: [
        { name: 'u_color1', type: 'color', value: { r: 255, g: 0, b: 150 }, label: 'Color 1' },
        { name: 'u_color2', type: 'color', value: { r: 100, g: 200, b: 255 }, label: 'Color 2' },
        { name: 'u_color3', type: 'color', value: { r: 150, g: 0, b: 255 }, label: 'Color 3' },
        { name: 'u_angle', type: 'float', value: 90, min: 0, max: 360, step: 1, label: 'Angle' },
        { name: 'u_smoothness', type: 'float', value: 0.5, min: 0, max: 1, step: 0.01, label: 'Smoothness' },
      ],
      tags: ['gradient', 'color', 'blend'],
    });

    // Distortion Effect
    this.addPreset({
      id: 'distortion-wave',
      name: 'Wave Distortion',
      category: 'distortion',
      description: 'UV distortion with wave patterns',
      code: {
        vertex: this.getDefaultVertexShader(),
        fragment: `precision mediump float;

uniform float u_time;
uniform float u_amplitude;
uniform float u_frequency;
uniform sampler2D u_texture;

varying vec2 v_uv;

void main() {
  vec2 uv = v_uv;
  
  // Create wave distortion
  float wave1 = sin(uv.x * u_frequency + u_time * 2.0) * u_amplitude;
  float wave2 = cos(uv.y * u_frequency * 0.8 - u_time * 1.5) * u_amplitude;
  
  uv.x += wave1;
  uv.y += wave2;
  
  // Sample texture with distorted UV
  vec3 color = texture2D(u_texture, uv).rgb;
  
  gl_FragColor = vec4(color, 1.0);
}`,
      },
      uniforms: [
        { name: 'u_time', type: 'float', value: 0, label: 'Time' },
        { name: 'u_amplitude', type: 'float', value: 0.05, min: 0, max: 0.2, step: 0.001, label: 'Amplitude' },
        { name: 'u_frequency', type: 'float', value: 10.0, min: 1, max: 30, step: 0.5, label: 'Frequency' },
        { name: 'u_texture', type: 'sampler2D', value: '', label: 'Input Texture' },
      ],
      tags: ['distortion', 'wave', 'fx', 'uv'],
    });
  }

  /**
   * افزودن preset
   */
  private addPreset(preset: ShaderPreset): void {
    this.presets.set(preset.id, preset);
  }
}
