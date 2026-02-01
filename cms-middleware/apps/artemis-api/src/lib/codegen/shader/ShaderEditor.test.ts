/**
 * @fileoverview Tests for ShaderEditor
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  ShaderEditor,
  type ShaderDefinition,
  type UniformDefinition,
} from './ShaderEditor';

describe('ShaderEditor', () => {
  let editor: ShaderEditor;

  beforeEach(() => {
    editor = new ShaderEditor();
  });

  describe('Shader Management', () => {
    it('should create a new shader', () => {
      const shader = editor.createShader('Test Shader', 'custom');
      
      expect(shader).toBeDefined();
      expect(shader.id).toBeDefined();
      expect(shader.name).toBe('Test Shader');
      expect(shader.category).toBe('custom');
      expect(shader.vertexShader).toBeDefined();
      expect(shader.fragmentShader).toBeDefined();
      expect(shader.uniforms).toBeInstanceOf(Map);
    });

    it('should get a shader', () => {
      const created = editor.createShader('Test');
      const retrieved = editor.getShader(created.id);
      
      expect(retrieved).toEqual(created);
    });

    it('should return undefined for non-existent shader', () => {
      const shader = editor.getShader('non-existent');
      expect(shader).toBeUndefined();
    });

    it('should update a shader', () => {
      const shader = editor.createShader('Test');
      const updated = editor.updateShader(shader.id, {
        name: 'Updated Shader',
        description: 'New description',
      });
      
      expect(updated.name).toBe('Updated Shader');
      expect(updated.description).toBe('New description');
    });

    it('should throw error for updating non-existent shader', () => {
      expect(() => {
        editor.updateShader('non-existent', { name: 'Test' });
      }).toThrow();
    });

    it('should delete a shader', () => {
      const shader = editor.createShader('Test');
      const deleted = editor.deleteShader(shader.id);
      
      expect(deleted).toBe(true);
      expect(editor.getShader(shader.id)).toBeUndefined();
    });

    it('should set active shader', () => {
      const shader = editor.createShader('Test');
      editor.setActiveShader(shader.id);
      
      const active = editor.getActiveShader();
      expect(active?.id).toBe(shader.id);
    });

    it('should return null for empty active shader', () => {
      editor.setActiveShader(null);
      expect(editor.getActiveShader()).toBeNull();
    });
  });

  describe('Uniform Management', () => {
    let shader: ShaderDefinition;

    beforeEach(() => {
      shader = editor.createShader('Test Shader');
    });

    it('should add float uniform', () => {
      const uniform: UniformDefinition = {
        name: 'u_time',
        type: 'float',
        value: 0,
        label: 'Time',
      };
      
      const updated = editor.addUniform(shader.id, uniform);
      
      expect(updated.uniforms.has('u_time')).toBe(true);
      expect(updated.uniforms.get('u_time')?.type).toBe('float');
    });

    it('should add vec3 uniform', () => {
      const uniform: UniformDefinition = {
        name: 'u_color',
        type: 'vec3',
        value: [1, 0, 0],
      };
      
      editor.addUniform(shader.id, uniform);
      
      const retrieved = editor.getShader(shader.id);
      expect(retrieved?.uniforms.get('u_color')?.value).toEqual([1, 0, 0]);
    });

    it('should add color uniform', () => {
      const uniform: UniformDefinition = {
        name: 'u_baseColor',
        type: 'color',
        value: { r: 255, g: 128, b: 0 },
      };
      
      editor.addUniform(shader.id, uniform);
      
      const retrieved = editor.getShader(shader.id);
      const color = retrieved?.uniforms.get('u_baseColor')?.value as any;
      expect(color.r).toBe(255);
      expect(color.g).toBe(128);
      expect(color.b).toBe(0);
    });

    it('should update uniform', () => {
      const uniform: UniformDefinition = {
        name: 'u_scale',
        type: 'float',
        value: 1.0,
      };
      
      editor.addUniform(shader.id, uniform);
      editor.updateUniform(shader.id, 'u_scale', { value: 2.5 });
      
      const retrieved = editor.getShader(shader.id);
      expect(retrieved?.uniforms.get('u_scale')?.value).toBe(2.5);
    });

    it('should delete uniform', () => {
      const uniform: UniformDefinition = {
        name: 'u_temp',
        type: 'float',
        value: 0,
      };
      
      editor.addUniform(shader.id, uniform);
      const deleted = editor.deleteUniform(shader.id, 'u_temp');
      
      expect(deleted).toBe(true);
      
      const retrieved = editor.getShader(shader.id);
      expect(retrieved?.uniforms.has('u_temp')).toBe(false);
    });

    it('should add multiple different uniforms', () => {
      editor.addUniform(shader.id, { name: 'u_time', type: 'float', value: 0 });
      editor.addUniform(shader.id, { name: 'u_resolution', type: 'vec2', value: [1920, 1080] });
      editor.addUniform(shader.id, { name: 'u_color', type: 'color', value: { r: 255, g: 0, b: 0 } });
      
      const retrieved = editor.getShader(shader.id);
      expect(retrieved?.uniforms.size).toBe(3);
    });
  });

  describe('Shader Compilation', () => {
    it('should compile valid shader', () => {
      const shader = editor.createShader('Valid Shader');
      const result = editor.compileShader(shader.id);
      
      expect(result.success).toBe(true);
      expect(result.errors.filter(e => e.type === 'error').length).toBe(0);
    });

    it('should detect invalid shader', () => {
      const shader = editor.createShader('Invalid Shader', 'custom', {
        fragmentShader: `
          precision mediump float;
          void main() {
            vec3 color = vec3(1.0, 0.0, 0.0)
          }
        `,
      });
      
      const result = editor.compileShader(shader.id);
      
      // Should have at least one warning or error
      expect(result.errors.length + result.warnings.length).toBeGreaterThan(0);
    });

    it('should warn about unused uniform', () => {
      const shader = editor.createShader('Test');
      editor.addUniform(shader.id, {
        name: 'u_unused',
        type: 'float',
        value: 1.0,
      });
      
      const result = editor.compileShader(shader.id);
      
      expect(result.warnings.some(w => w.includes('u_unused'))).toBe(true);
    });
  });

  describe('Code Generation - Three.js', () => {
    let shader: ShaderDefinition;

    beforeEach(() => {
      shader = editor.createShader('Test Shader');
      editor.addUniform(shader.id, { name: 'u_time', type: 'float', value: 0 });
      editor.addUniform(shader.id, { name: 'u_color', type: 'vec3', value: [1, 0, 0] });
    });

    it('should generate Three.js code', () => {
      const code = editor.generateThreeJsCode(shader.id);
      
      expect(code).toContain('import * as THREE from');
      expect(code).toContain('ShaderMaterial');
      expect(code).toContain('u_time');
      expect(code).toContain('u_color');
      expect(code).toContain('uniforms:');
      expect(code).toContain('vertexShader:');
      expect(code).toContain('fragmentShader:');
    });

    it('should generate correct uniform values', () => {
      const code = editor.generateThreeJsCode(shader.id);
      
      expect(code).toContain('u_time: { value: 0 }');
      expect(code).toContain('new THREE.Vector3');
    });
  });

  describe('Code Generation - React Three Fiber', () => {
    let shader: ShaderDefinition;

    beforeEach(() => {
      shader = editor.createShader('Test Shader');
      editor.addUniform(shader.id, { name: 'u_time', type: 'float', value: 0 });
    });

    it('should generate React Three Fiber code', () => {
      const code = editor.generateReactThreeFiberCode(shader.id);
      
      expect(code).toContain('import React');
      expect(code).toContain('useFrame');
      expect(code).toContain('<shaderMaterial');
      expect(code).toContain('u_time');
    });

    it('should generate correct component name', () => {
      const shader = editor.createShader('My Cool Shader');
      const code = editor.generateReactThreeFiberCode(shader.id);
      
      expect(code).toContain('function MyCoolShaderMaterial');
    });

    it('should have useFrame for animation', () => {
      const code = editor.generateReactThreeFiberCode(shader.id);
      
      expect(code).toContain('useFrame');
      expect(code).toContain('state.clock.elapsedTime');
    });
  });

  describe('Code Generation - WebGL', () => {
    let shader: ShaderDefinition;

    beforeEach(() => {
      shader = editor.createShader('Test Shader');
      editor.addUniform(shader.id, { name: 'u_scale', type: 'float', value: 1.0 });
    });

    it('should generate raw WebGL code', () => {
      const code = editor.generateWebGLCode(shader.id);
      
      expect(code).toContain('createShader');
      expect(code).toContain('createProgram');
      expect(code).toContain('gl.createShader');
      expect(code).toContain('vertexShaderSource');
      expect(code).toContain('fragmentShaderSource');
    });

    it('should generate uniform locations', () => {
      const code = editor.generateWebGLCode(shader.id);
      
      expect(code).toContain('getUniformLocation');
      expect(code).toContain('u_scale');
    });
  });

  describe('Code Generation - Babylon.js', () => {
    let shader: ShaderDefinition;

    beforeEach(() => {
      shader = editor.createShader('Test Shader');
      editor.addUniform(shader.id, { name: 'u_time', type: 'float', value: 0 });
    });

    it('should generate Babylon.js code', () => {
      const code = editor.generateBabylonJsCode(shader.id);
      
      expect(code).toContain('import * as BABYLON from');
      expect(code).toContain('BABYLON.Effect.ShadersStore');
      expect(code).toContain('extends BABYLON.ShaderMaterial');
    });

    it('should generate shader stores', () => {
      const code = editor.generateBabylonJsCode(shader.id);
      
      expect(code).toContain('VertexShader');
      expect(code).toContain('FragmentShader');
    });
  });

  describe('Full Code Generation', () => {
    it('should generate full code for all frameworks', () => {
      const shader = editor.createShader('Complete Shader');
      editor.addUniform(shader.id, { name: 'u_time', type: 'float', value: 0 });
      
      const code = editor.generateFullCode(shader.id);
      
      expect(code.threejs).toBeDefined();
      expect(code.reactThreeFiber).toBeDefined();
      expect(code.webgl).toBeDefined();
      expect(code.babylonjs).toBeDefined();
      expect(code.glsl.vertex).toBeDefined();
      expect(code.glsl.fragment).toBeDefined();
    });

    it('should return raw GLSL', () => {
      const shader = editor.createShader('Test', 'custom', {
        vertexShader: 'void main() {}',
        fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
      });
      
      const code = editor.generateFullCode(shader.id);
      
      expect(code.glsl.vertex).toBe('void main() {}');
      expect(code.glsl.fragment).toBe('void main() { gl_FragColor = vec4(1.0); }');
    });
  });

  describe('Presets', () => {
    it('should have initial presets', () => {
      const presets = editor.getPresets();
      
      expect(presets.length).toBeGreaterThan(0);
    });

    it('should filter presets by category', () => {
      const noisePresets = editor.getPresets('noise');
      
      expect(noisePresets.length).toBeGreaterThan(0);
      expect(noisePresets.every(p => p.category === 'noise')).toBe(true);
    });

    it('should search in presets', () => {
      const results = editor.searchPresets('noise');
      
      expect(results.length).toBeGreaterThan(0);
    });

    it('should create shader from preset', () => {
      const presets = editor.getPresets();
      const firstPreset = presets[0];
      
      const shader = editor.createFromPreset(firstPreset.id, 'My Custom Shader');
      
      expect(shader.name).toBe('My Custom Shader');
      expect(shader.category).toBe(firstPreset.category);
      expect(shader.vertexShader).toBe(firstPreset.code.vertex);
      expect(shader.fragmentShader).toBe(firstPreset.code.fragment);
    });

    it('should copy uniforms from preset', () => {
      const presets = editor.getPresets();
      const preset = presets.find(p => p.uniforms.length > 0);
      
      if (preset) {
        const shader = editor.createFromPreset(preset.id);
        expect(shader.uniforms.size).toBe(preset.uniforms.length);
      }
    });

    it('should throw error for non-existent preset', () => {
      expect(() => {
        editor.createFromPreset('non-existent-preset');
      }).toThrow();
    });
  });

  describe('Import/Export', () => {
    it('should export shader', () => {
      const shader = editor.createShader('Export Test');
      editor.addUniform(shader.id, { name: 'u_time', type: 'float', value: 0 });
      
      const json = editor.exportShader(shader.id);
      
      expect(json).toBeDefined();
      const parsed = JSON.parse(json);
      expect(parsed.name).toBe('Export Test');
      expect(parsed.uniforms).toBeInstanceOf(Array);
    });

    it('should import shader', () => {
      const shader = editor.createShader('Import Test');
      editor.addUniform(shader.id, { name: 'u_scale', type: 'float', value: 2.0 });
      
      const json = editor.exportShader(shader.id);
      const imported = editor.importShader(json);
      
      expect(imported.name).toBe('Import Test');
      expect(imported.uniforms.has('u_scale')).toBe(true);
      expect(imported.uniforms.get('u_scale')?.value).toBe(2.0);
    });

    it('should generate new ID for imported shader', () => {
      const shader = editor.createShader('Test');
      const json = editor.exportShader(shader.id);
      const imported = editor.importShader(json);
      
      expect(imported.id).not.toBe(shader.id);
    });
  });

  describe('Complex Scenarios', () => {
    it('should create complex shader with multiple uniforms', () => {
      const shader = editor.createShader('Complex Shader', 'lighting');
      
      editor.addUniform(shader.id, { name: 'u_time', type: 'float', value: 0 });
      editor.addUniform(shader.id, { name: 'u_resolution', type: 'vec2', value: [1920, 1080] });
      editor.addUniform(shader.id, { name: 'u_lightPos', type: 'vec3', value: [0, 10, 5] });
      editor.addUniform(shader.id, { name: 'u_lightColor', type: 'color', value: { r: 255, g: 255, b: 200 } });
      editor.addUniform(shader.id, { name: 'u_intensity', type: 'float', value: 1.0, min: 0, max: 2, step: 0.1 });
      
      expect(shader.uniforms.size).toBe(5);
      
      const code = editor.generateFullCode(shader.id);
      expect(code.threejs).toContain('u_time');
      expect(code.threejs).toContain('u_resolution');
      expect(code.threejs).toContain('u_lightPos');
      expect(code.threejs).toContain('u_lightColor');
      expect(code.threejs).toContain('u_intensity');
    });

    it('should manage multiple shaders', () => {
      const shader1 = editor.createShader('Shader 1');
      const shader2 = editor.createShader('Shader 2');
      const shader3 = editor.createShader('Shader 3');
      
      const all = editor.getAllShaders();
      expect(all.length).toBe(3);
      expect(all.find(s => s.id === shader1.id)).toBeDefined();
      expect(all.find(s => s.id === shader2.id)).toBeDefined();
      expect(all.find(s => s.id === shader3.id)).toBeDefined();
    });

    it('should switch active shader between shaders', () => {
      const shader1 = editor.createShader('Shader 1');
      const shader2 = editor.createShader('Shader 2');
      
      editor.setActiveShader(shader1.id);
      expect(editor.getActiveShader()?.id).toBe(shader1.id);
      
      editor.setActiveShader(shader2.id);
      expect(editor.getActiveShader()?.id).toBe(shader2.id);
      
      editor.setActiveShader(null);
      expect(editor.getActiveShader()).toBeNull();
    });
  });

  describe('Edge Cases', () => {
    it('should work with shader without uniforms', () => {
      const shader = editor.createShader('No Uniforms');
      const code = editor.generateThreeJsCode(shader.id);
      
      expect(code).toContain('uniforms:');
    });

    it('should throw error for operations on non-existent shader', () => {
      expect(() => editor.updateShader('non-existent', {})).toThrow();
      expect(() => editor.deleteUniform('non-existent', 'u_test')).toThrow();
      expect(() => editor.compileShader('non-existent')).toThrow();
      expect(() => editor.generateThreeJsCode('non-existent')).toThrow();
      expect(() => editor.exportShader('non-existent')).toThrow();
    });

    it('should throw error for non-existent uniform', () => {
      const shader = editor.createShader('Test');
      
      expect(() => {
        editor.updateUniform(shader.id, 'non-existent', { value: 1 });
      }).toThrow();
    });

    it('should work with special shader names', () => {
      const shader = editor.createShader('My-Cool Shader! #123');
      const code = editor.generateThreeJsCode(shader.id);
      
      expect(code).toBeDefined();
      // Should convert name to valid variable name
      expect(code).toContain('Material');
    });
  });

  describe('Uniform Types', () => {
    let shader: ShaderDefinition;

    beforeEach(() => {
      shader = editor.createShader('Type Test');
    });

    it('should work with all uniform types', () => {
      editor.addUniform(shader.id, { name: 'u_float', type: 'float', value: 1.5 });
      editor.addUniform(shader.id, { name: 'u_int', type: 'int', value: 42 });
      editor.addUniform(shader.id, { name: 'u_bool', type: 'bool', value: true });
      editor.addUniform(shader.id, { name: 'u_vec2', type: 'vec2', value: [1, 2] });
      editor.addUniform(shader.id, { name: 'u_vec3', type: 'vec3', value: [1, 2, 3] });
      editor.addUniform(shader.id, { name: 'u_vec4', type: 'vec4', value: [1, 2, 3, 4] });
      editor.addUniform(shader.id, { name: 'u_color', type: 'color', value: { r: 255, g: 128, b: 64 } });
      
      const retrieved = editor.getShader(shader.id);
      expect(retrieved?.uniforms.size).toBe(7);
    });

    it('should generate vec uniforms correctly in Three.js', () => {
      editor.addUniform(shader.id, { name: 'u_vec2', type: 'vec2', value: [1, 2] });
      editor.addUniform(shader.id, { name: 'u_vec3', type: 'vec3', value: [1, 2, 3] });
      editor.addUniform(shader.id, { name: 'u_vec4', type: 'vec4', value: [1, 2, 3, 4] });
      
      const code = editor.generateThreeJsCode(shader.id);
      
      expect(code).toContain('new THREE.Vector2');
      expect(code).toContain('new THREE.Vector3');
      expect(code).toContain('new THREE.Vector4');
    });

    it('should generate color uniforms correctly', () => {
      editor.addUniform(shader.id, { 
        name: 'u_color', 
        type: 'color', 
        value: { r: 255, g: 128, b: 0 } 
      });
      
      const code = editor.generateThreeJsCode(shader.id);
      
      expect(code).toContain('new THREE.Color');
    });
  });
});
