/**
 * @fileoverview WebGL Shader Manager for Canvas
 * @description Integrates ShaderEditor with WebGLCanvas
 */

// @ts-expect-error - three.js types not available
import * as THREE from 'three';
import { ShaderEditor, type ShaderDefinition } from 'artemis-codegen';
import type { UniformDefinition } from 'artemis-codegen';

/**
 * Shader material instance
 */
export interface ShaderMaterialInstance {
  id: string;
  material: THREE.ShaderMaterial;
  shader: ShaderDefinition;
  uniforms: Map<string, THREE.IUniform>;
}

/**
 * Shader application target
 */
export interface ShaderTarget {
  type: 'mesh' | 'plane' | 'fullscreen';
  mesh?: THREE.Mesh;
  geometry?: THREE.BufferGeometry;
}

/**
 * WebGL Shader Manager
 * Manages shader materials and their application to Three.js objects
 */
export class WebGLShaderManager {
  private shaderEditor: ShaderEditor;
  private materials: Map<string, ShaderMaterialInstance> = new Map();
  private activeMaterial: ShaderMaterialInstance | null = null;
  
  /**
   * Constructor
   */
  constructor() {
    this.shaderEditor = new ShaderEditor();
  }
  
  /**
   * Get shader editor instance
   */
  getShaderEditor(): ShaderEditor {
    return this.shaderEditor;
  }
  
  /**
   * Create shader material from shader definition
   */
  createShaderMaterial(shaderId: string): ShaderMaterialInstance | null {
    const shader = this.shaderEditor.getShader(shaderId);
    if (!shader) {
      console.error(`Shader ${shaderId} not found`);
      return null;
    }
    
    // Convert uniforms to Three.js format
    const uniforms: Record<string, THREE.IUniform> = {};
    const uniformsMap = new Map<string, THREE.IUniform>();
    
    shader.uniforms.forEach((uniform: UniformDefinition, name: string) => {
      let value: any;
      
      switch (uniform.type) {
        case 'float':
        case 'int':
        case 'bool':
          value = uniform.value;
          break;
        
        case 'vec2':
          value = new THREE.Vector2(
            (uniform.value as number[])[0],
            (uniform.value as number[])[1]
          );
          break;
        
        case 'vec3':
          value = new THREE.Vector3(
            (uniform.value as number[])[0],
            (uniform.value as number[])[1],
            (uniform.value as number[])[2]
          );
          break;
        
        case 'vec4':
          value = new THREE.Vector4(
            (uniform.value as number[])[0],
            (uniform.value as number[])[1],
            (uniform.value as number[])[2],
            (uniform.value as number[])[3]
          );
          break;
        
        case 'color':
          const color = uniform.value as { r: number; g: number; b: number };
          value = new THREE.Color(color.r / 255, color.g / 255, color.b / 255);
          break;
        
        case 'sampler2D':
        case 'samplerCube':
          value = null; // Will be set later
          break;
        
        case 'mat2':
          value = new THREE.Matrix3();
          break;
        
        case 'mat3':
          value = new THREE.Matrix3();
          break;
        
        case 'mat4':
          value = new THREE.Matrix4();
          break;
        
        default:
          value = uniform.value;
      }
      
      const uniformObj = { value };
      uniforms[name] = uniformObj;
      uniformsMap.set(name, uniformObj);
    });
    
    // Create Three.js ShaderMaterial
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: shader.vertexShader,
      fragmentShader: shader.fragmentShader,
      transparent: true,
      side: THREE.DoubleSide,
    });
    
    const instance: ShaderMaterialInstance = {
      id: shaderId,
      material,
      shader,
      uniforms: uniformsMap,
    };
    
    this.materials.set(shaderId, instance);
    return instance;
  }
  
  /**
   * Get shader material instance
   */
  getShaderMaterial(shaderId: string): ShaderMaterialInstance | null {
    return this.materials.get(shaderId) || null;
  }
  
  /**
   * Update uniform value
   */
  updateUniform(shaderId: string, uniformName: string, value: any): boolean {
    const instance = this.materials.get(shaderId);
    if (!instance) {
      console.error(`Shader material ${shaderId} not found`);
      return false;
    }
    
    const uniform = instance.uniforms.get(uniformName);
    if (!uniform) {
      console.error(`Uniform ${uniformName} not found in shader ${shaderId}`);
      return false;
    }
    
    // Update uniform value
    uniform.value = value;
    instance.material.needsUpdate = true;
    
    return true;
  }
  
  /**
   * Update time uniform (for animations)
   */
  updateTime(shaderId: string, time: number): boolean {
    return this.updateUniform(shaderId, 'u_time', time);
  }
  
  /**
   * Update resolution uniform
   */
  updateResolution(shaderId: string, width: number, height: number): boolean {
    return this.updateUniform(shaderId, 'u_resolution', new THREE.Vector2(width, height));
  }
  
  /**
   * Apply shader to target
   */
  applyShaderToTarget(shaderId: string, target: ShaderTarget): boolean {
    const instance = this.materials.get(shaderId);
    if (!instance) {
      console.error(`Shader material ${shaderId} not found`);
      return false;
    }
    
    if (target.type === 'mesh' && target.mesh) {
      target.mesh.material = instance.material;
      return true;
    }
    
    if (target.type === 'plane' && target.geometry) {
      // Create a new mesh with the shader material
      const mesh = new THREE.Mesh(target.geometry, instance.material);
      target.mesh = mesh;
      return true;
    }
    
    if (target.type === 'fullscreen') {
      // For fullscreen effects, use a plane that covers the viewport
      const geometry = new THREE.PlaneGeometry(2, 2);
      const mesh = new THREE.Mesh(geometry, instance.material);
      mesh.position.z = 0;
      target.mesh = mesh;
      target.geometry = geometry;
      return true;
    }
    
    return false;
  }
  
  /**
   * Create fullscreen shader pass
   */
  createFullscreenPass(shaderId: string): THREE.Mesh | null {
    const instance = this.materials.get(shaderId);
    if (!instance) {
      const created = this.createShaderMaterial(shaderId);
      if (!created) return null;
      return this.createFullscreenPass(shaderId);
    }
    
    const geometry = new THREE.PlaneGeometry(2, 2);
    const mesh = new THREE.Mesh(geometry, instance.material);
    mesh.frustumCulled = false; // Always render
    
    return mesh;
  }
  
  /**
   * Set active shader material
   */
  setActiveMaterial(shaderId: string): boolean {
    const instance = this.materials.get(shaderId);
    if (!instance) {
      console.error(`Shader material ${shaderId} not found`);
      return false;
    }
    
    this.activeMaterial = instance;
    return true;
  }
  
  /**
   * Get active shader material
   */
  getActiveMaterial(): ShaderMaterialInstance | null {
    return this.activeMaterial;
  }
  
  /**
   * Create material from preset
   */
  createMaterialFromPreset(presetId: string, name?: string): ShaderMaterialInstance | null {
    try {
      const shader = this.shaderEditor.createFromPreset(presetId, name);
      return this.createShaderMaterial(shader.id);
    } catch (error) {
      console.error(`Failed to create material from preset ${presetId}:`, error);
      return null;
    }
  }
  
  /**
   * Get all available presets
   */
  getAvailablePresets() {
    return this.shaderEditor.getPresets();
  }
  
  /**
   * Search presets
   */
  searchPresets(query: string) {
    return this.shaderEditor.searchPresets(query);
  }
  
  /**
   * Clone shader material
   */
  cloneShaderMaterial(shaderId: string, newName: string): ShaderMaterialInstance | null {
    const instance = this.materials.get(shaderId);
    if (!instance) {
      console.error(`Shader material ${shaderId} not found`);
      return null;
    }
    
    // Export and reimport shader
    const exported = this.shaderEditor.exportShader(instance.shader.id);
    const imported = this.shaderEditor.importShader(exported);
    
    // Update name
    this.shaderEditor.updateShader(imported.id, { name: newName });
    
    return this.createShaderMaterial(imported.id);
  }
  
  /**
   * Remove shader material
   */
  removeShaderMaterial(shaderId: string): boolean {
    const instance = this.materials.get(shaderId);
    if (!instance) {
      return false;
    }
    
    // Dispose material
    instance.material.dispose();
    
    // Remove from map
    this.materials.delete(shaderId);
    
    // Clear active if it was the active material
    if (this.activeMaterial?.id === shaderId) {
      this.activeMaterial = null;
    }
    
    // Delete shader from editor
    this.shaderEditor.deleteShader(shaderId);
    
    return true;
  }
  
  /**
   * Dispose all resources
   */
  dispose(): void {
    // Dispose all materials
    this.materials.forEach((instance) => {
      instance.material.dispose();
    });
    
    this.materials.clear();
    this.activeMaterial = null;
  }
  
  /**
   * Update all time uniforms (for animation loop)
   */
  updateAllTimes(time: number): void {
    this.materials.forEach((instance) => {
      if (instance.uniforms.has('u_time')) {
        instance.uniforms.get('u_time')!.value = time;
      }
    });
  }
  
  /**
   * Update all resolution uniforms
   */
  updateAllResolutions(width: number, height: number): void {
    const resolution = new THREE.Vector2(width, height);
    
    this.materials.forEach((instance) => {
      if (instance.uniforms.has('u_resolution')) {
        instance.uniforms.get('u_resolution')!.value = resolution;
      }
    });
  }
  
  /**
   * Get material count
   */
  getMaterialCount(): number {
    return this.materials.size;
  }
  
  /**
   * Get all material IDs
   */
  getAllMaterialIds(): string[] {
    return Array.from(this.materials.keys());
  }
  
  /**
   * Export all shaders as JSON
   */
  exportAllShaders(): string {
    const shaders: Record<string, string> = {};
    
    this.materials.forEach((instance, id) => {
      shaders[id] = this.shaderEditor.exportShader(instance.shader.id);
    });
    
    return JSON.stringify(shaders, null, 2);
  }
  
  /**
   * Import shaders from JSON
   */
  importShaders(json: string): boolean {
    try {
      const shaders = JSON.parse(json) as Record<string, string>;
      
      Object.entries(shaders).forEach(([_id, shaderJson]) => {
        const shader = this.shaderEditor.importShader(shaderJson);
        this.createShaderMaterial(shader.id);
      });
      
      return true;
    } catch (error) {
      console.error('Failed to import shaders:', error);
      return false;
    }
  }
}

export default WebGLShaderManager;
