/**
 * @fileoverview Tests for WebGLShaderManager
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { WebGLShaderManager } from './WebGLShaderManager';
// @ts-expect-error - three.js types not available
import * as THREE from 'three';

describe('WebGLShaderManager', () => {
  let manager: WebGLShaderManager;

  beforeEach(() => {
    manager = new WebGLShaderManager();
  });

  describe('Initialization', () => {
    it('should create shader editor instance', () => {
      const editor = manager.getShaderEditor();
      expect(editor).toBeDefined();
    });

    it('should start with no materials', () => {
      expect(manager.getMaterialCount()).toBe(0);
    });

    it('should have no active material', () => {
      expect(manager.getActiveMaterial()).toBeNull();
    });
  });

  describe('Shader Material Creation', () => {
    it('should create shader material from definition', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test Shader', 'custom');
      editor.addUniform(shader.id, { name: 'u_time', type: 'float', value: 0 });
      
      const material = manager.createShaderMaterial(shader.id);
      
      expect(material).toBeDefined();
      expect(material?.material).toBeInstanceOf(THREE.ShaderMaterial);
      expect(material?.uniforms.size).toBe(1);
    });

    it('should convert float uniforms correctly', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      editor.addUniform(shader.id, { name: 'u_scale', type: 'float', value: 2.5 });
      
      const material = manager.createShaderMaterial(shader.id);
      
      expect(material?.uniforms.get('u_scale')?.value).toBe(2.5);
    });

    it('should convert vec2 uniforms correctly', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      editor.addUniform(shader.id, { name: 'u_resolution', type: 'vec2', value: [1920, 1080] });
      
      const material = manager.createShaderMaterial(shader.id);
      const uniform = material?.uniforms.get('u_resolution')?.value;
      
      expect(uniform).toBeInstanceOf(THREE.Vector2);
      expect((uniform as THREE.Vector2).x).toBe(1920);
      expect((uniform as THREE.Vector2).y).toBe(1080);
    });

    it('should convert vec3 uniforms correctly', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      editor.addUniform(shader.id, { name: 'u_position', type: 'vec3', value: [1, 2, 3] });
      
      const material = manager.createShaderMaterial(shader.id);
      const uniform = material?.uniforms.get('u_position')?.value;
      
      expect(uniform).toBeInstanceOf(THREE.Vector3);
      expect((uniform as THREE.Vector3).x).toBe(1);
      expect((uniform as THREE.Vector3).y).toBe(2);
      expect((uniform as THREE.Vector3).z).toBe(3);
    });

    it('should convert color uniforms correctly', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      editor.addUniform(shader.id, { name: 'u_color', type: 'color', value: { r: 255, g: 128, b: 0 } });
      
      const material = manager.createShaderMaterial(shader.id);
      const uniform = material?.uniforms.get('u_color')?.value;
      
      expect(uniform).toBeInstanceOf(THREE.Color);
    });

    it('should return null for non-existent shader', () => {
      const material = manager.createShaderMaterial('non-existent');
      expect(material).toBeNull();
    });
  });

  describe('Uniform Updates', () => {
    it('should update uniform value', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      editor.addUniform(shader.id, { name: 'u_time', type: 'float', value: 0 });
      
      manager.createShaderMaterial(shader.id);
      const result = manager.updateUniform(shader.id, 'u_time', 5.0);
      
      expect(result).toBe(true);
      const material = manager.getShaderMaterial(shader.id);
      expect(material?.uniforms.get('u_time')?.value).toBe(5.0);
    });

    it('should update time uniform', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      editor.addUniform(shader.id, { name: 'u_time', type: 'float', value: 0 });
      
      manager.createShaderMaterial(shader.id);
      manager.updateTime(shader.id, 10.5);
      
      const material = manager.getShaderMaterial(shader.id);
      expect(material?.uniforms.get('u_time')?.value).toBe(10.5);
    });

    it('should update resolution uniform', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      editor.addUniform(shader.id, { name: 'u_resolution', type: 'vec2', value: [800, 600] });
      
      manager.createShaderMaterial(shader.id);
      manager.updateResolution(shader.id, 1920, 1080);
      
      const material = manager.getShaderMaterial(shader.id);
      const uniform = material?.uniforms.get('u_resolution')?.value as THREE.Vector2;
      expect(uniform.x).toBe(1920);
      expect(uniform.y).toBe(1080);
    });

    it('should return false for non-existent material', () => {
      const result = manager.updateUniform('non-existent', 'u_time', 1.0);
      expect(result).toBe(false);
    });

    it('should return false for non-existent uniform', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      manager.createShaderMaterial(shader.id);
      
      const result = manager.updateUniform(shader.id, 'u_nonexistent', 1.0);
      expect(result).toBe(false);
    });
  });

  describe('Preset Management', () => {
    it('should create material from preset', () => {
      const presets = manager.getAvailablePresets();
      expect(presets.length).toBeGreaterThan(0);
      
      const firstPreset = presets[0];
      const material = manager.createMaterialFromPreset(firstPreset.id);
      
      expect(material).toBeDefined();
      expect(material?.shader.category).toBe(firstPreset.category);
    });

    it('should get available presets', () => {
      const presets = manager.getAvailablePresets();
      expect(presets.length).toBeGreaterThan(0);
    });

    it('should search presets', () => {
      const results = manager.searchPresets('noise');
      expect(results.length).toBeGreaterThan(0);
    });

    it('should create material with custom name from preset', () => {
      const presets = manager.getAvailablePresets();
      const material = manager.createMaterialFromPreset(presets[0].id, 'Custom Shader');
      
      expect(material?.shader.name).toBe('Custom Shader');
    });
  });

  describe('Active Material Management', () => {
    it('should set active material', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      manager.createShaderMaterial(shader.id);
      
      const result = manager.setActiveMaterial(shader.id);
      expect(result).toBe(true);
      
      const active = manager.getActiveMaterial();
      expect(active?.id).toBe(shader.id);
    });

    it('should return false when setting non-existent material as active', () => {
      const result = manager.setActiveMaterial('non-existent');
      expect(result).toBe(false);
    });
  });

  describe('Fullscreen Pass', () => {
    it('should create fullscreen pass', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      manager.createShaderMaterial(shader.id);
      
      const mesh = manager.createFullscreenPass(shader.id);
      
      expect(mesh).toBeInstanceOf(THREE.Mesh);
      expect(mesh?.geometry).toBeInstanceOf(THREE.PlaneGeometry);
      expect(mesh?.material).toBeInstanceOf(THREE.ShaderMaterial);
    });

    it('should auto-create material if not exists', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      
      const mesh = manager.createFullscreenPass(shader.id);
      
      expect(mesh).toBeInstanceOf(THREE.Mesh);
      expect(manager.getMaterialCount()).toBe(1);
    });
  });

  describe('Material Cloning', () => {
    it('should clone shader material', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Original');
      editor.addUniform(shader.id, { name: 'u_scale', type: 'float', value: 2.0 });
      manager.createShaderMaterial(shader.id);
      
      const cloned = manager.cloneShaderMaterial(shader.id, 'Cloned');
      
      expect(cloned).toBeDefined();
      expect(cloned?.shader.name).toBe('Cloned');
      expect(cloned?.uniforms.get('u_scale')?.value).toBe(2.0);
      expect(manager.getMaterialCount()).toBe(2);
    });

    it('should return null when cloning non-existent material', () => {
      const cloned = manager.cloneShaderMaterial('non-existent', 'Clone');
      expect(cloned).toBeNull();
    });
  });

  describe('Material Removal', () => {
    it('should remove shader material', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      manager.createShaderMaterial(shader.id);
      
      expect(manager.getMaterialCount()).toBe(1);
      
      const result = manager.removeShaderMaterial(shader.id);
      
      expect(result).toBe(true);
      expect(manager.getMaterialCount()).toBe(0);
      expect(manager.getShaderMaterial(shader.id)).toBeNull();
    });

    it('should clear active material when removing active material', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      manager.createShaderMaterial(shader.id);
      manager.setActiveMaterial(shader.id);
      
      manager.removeShaderMaterial(shader.id);
      
      expect(manager.getActiveMaterial()).toBeNull();
    });

    it('should return false when removing non-existent material', () => {
      const result = manager.removeShaderMaterial('non-existent');
      expect(result).toBe(false);
    });
  });

  describe('Batch Operations', () => {
    it('should update all time uniforms', () => {
      const editor = manager.getShaderEditor();
      
      const shader1 = editor.createShader('Test1');
      editor.addUniform(shader1.id, { name: 'u_time', type: 'float', value: 0 });
      
      const shader2 = editor.createShader('Test2');
      editor.addUniform(shader2.id, { name: 'u_time', type: 'float', value: 0 });
      
      manager.createShaderMaterial(shader1.id);
      manager.createShaderMaterial(shader2.id);
      
      manager.updateAllTimes(5.0);
      
      expect(manager.getShaderMaterial(shader1.id)?.uniforms.get('u_time')?.value).toBe(5.0);
      expect(manager.getShaderMaterial(shader2.id)?.uniforms.get('u_time')?.value).toBe(5.0);
    });

    it('should update all resolution uniforms', () => {
      const editor = manager.getShaderEditor();
      
      const shader1 = editor.createShader('Test1');
      editor.addUniform(shader1.id, { name: 'u_resolution', type: 'vec2', value: [800, 600] });
      
      const shader2 = editor.createShader('Test2');
      editor.addUniform(shader2.id, { name: 'u_resolution', type: 'vec2', value: [800, 600] });
      
      manager.createShaderMaterial(shader1.id);
      manager.createShaderMaterial(shader2.id);
      
      manager.updateAllResolutions(1920, 1080);
      
      const res1 = manager.getShaderMaterial(shader1.id)?.uniforms.get('u_resolution')?.value as THREE.Vector2;
      const res2 = manager.getShaderMaterial(shader2.id)?.uniforms.get('u_resolution')?.value as THREE.Vector2;
      
      expect(res1.x).toBe(1920);
      expect(res1.y).toBe(1080);
      expect(res2.x).toBe(1920);
      expect(res2.y).toBe(1080);
    });
  });

  describe('Import/Export', () => {
    it('should export all shaders', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      manager.createShaderMaterial(shader.id);
      
      const exported = manager.exportAllShaders();
      
      expect(exported).toBeDefined();
      const parsed = JSON.parse(exported);
      expect(Object.keys(parsed).length).toBe(1);
    });

    it('should import shaders', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      editor.addUniform(shader.id, { name: 'u_time', type: 'float', value: 0 });
      manager.createShaderMaterial(shader.id);
      
      const exported = manager.exportAllShaders();
      
      // Create new manager
      const newManager = new WebGLShaderManager();
      const result = newManager.importShaders(exported);
      
      expect(result).toBe(true);
      expect(newManager.getMaterialCount()).toBe(1);
    });

    it('should return false for invalid JSON', () => {
      const result = manager.importShaders('invalid json');
      expect(result).toBe(false);
    });
  });

  describe('Shader Target Application', () => {
    it('should apply shader to mesh target', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      manager.createShaderMaterial(shader.id);
      
      const geometry = new THREE.BoxGeometry();
      const material = new THREE.MeshBasicMaterial();
      const mesh = new THREE.Mesh(geometry, material);
      
      const result = manager.applyShaderToTarget(shader.id, {
        type: 'mesh',
        mesh,
      });
      
      expect(result).toBe(true);
      expect(mesh.material).toBeInstanceOf(THREE.ShaderMaterial);
    });

    it('should create fullscreen target', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      manager.createShaderMaterial(shader.id);
      
      const target: any = { type: 'fullscreen' };
      const result = manager.applyShaderToTarget(shader.id, target);
      
      expect(result).toBe(true);
      expect(target.mesh).toBeInstanceOf(THREE.Mesh);
      expect(target.geometry).toBeInstanceOf(THREE.PlaneGeometry);
    });
  });

  describe('Utility Methods', () => {
    it('should get material count', () => {
      const editor = manager.getShaderEditor();
      
      expect(manager.getMaterialCount()).toBe(0);
      
      const shader1 = editor.createShader('Test1');
      manager.createShaderMaterial(shader1.id);
      
      expect(manager.getMaterialCount()).toBe(1);
      
      const shader2 = editor.createShader('Test2');
      manager.createShaderMaterial(shader2.id);
      
      expect(manager.getMaterialCount()).toBe(2);
    });

    it('should get all material IDs', () => {
      const editor = manager.getShaderEditor();
      const shader1 = editor.createShader('Test1');
      const shader2 = editor.createShader('Test2');
      
      manager.createShaderMaterial(shader1.id);
      manager.createShaderMaterial(shader2.id);
      
      const ids = manager.getAllMaterialIds();
      
      expect(ids.length).toBe(2);
      expect(ids).toContain(shader1.id);
      expect(ids).toContain(shader2.id);
    });
  });

  describe('Disposal', () => {
    it('should dispose all resources', () => {
      const editor = manager.getShaderEditor();
      const shader = editor.createShader('Test');
      manager.createShaderMaterial(shader.id);
      
      manager.dispose();
      
      expect(manager.getMaterialCount()).toBe(0);
      expect(manager.getActiveMaterial()).toBeNull();
    });
  });
});
