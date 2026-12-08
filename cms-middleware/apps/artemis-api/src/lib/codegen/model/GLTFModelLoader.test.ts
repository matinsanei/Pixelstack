/**
 * @fileoverview GLTF Model Loader Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { GLTFModelLoader } from './GLTFModelLoader';

describe('GLTFModelLoader', () => {
  let loader: GLTFModelLoader;

  beforeEach(() => {
    loader = new GLTFModelLoader();
  });

  describe('Initialization', () => {
    it('should create loader instance', () => {
      expect(loader).toBeDefined();
      expect(loader.getAllModels()).toEqual([]);
    });

    it('should start with empty cache', () => {
      const stats = loader.getCacheStats();
      expect(stats.size).toBe(0);
      expect(stats.hits).toBe(0);
      expect(stats.misses).toBe(0);
    });

    it('should have default cache size', () => {
      const stats = loader.getCacheStats();
      expect(stats.maxSize).toBe(50);
    });
  });

  describe('Model Loading', () => {
    it('should load GLTF model', async () => {
      const model = await loader.loadModel('/models/character.gltf');

      expect(model).toBeDefined();
      expect(model.name).toBe('character');
      expect(model.format).toBe('gltf');
      expect(model.path).toBe('/models/character.gltf');
      expect(model.id).toMatch(/^model-/);
    });

    it('should load GLB model', async () => {
      const model = await loader.loadModel('/models/scene.glb');

      expect(model).toBeDefined();
      expect(model.format).toBe('glb');
      expect(model.name).toBe('scene');
    });

    it('should track load time', async () => {
      const model = await loader.loadModel('/models/test.gltf');

      expect(model.loadTime).toBeGreaterThanOrEqual(0);
    });

    it('should call onLoad callback', async () => {
      let loadedModel = null;
      
      const model = await loader.loadModel('/models/test.gltf', {
        onLoad: (m) => { loadedModel = m; },
      });

      expect(loadedModel).toBe(model);
    });

    it('should extract model name from path', async () => {
      const model1 = await loader.loadModel('/path/to/my-model.gltf');
      const model2 = await loader.loadModel('simple.glb');

      expect(model1.name).toBe('my-model');
      expect(model2.name).toBe('simple');
    });

    it('should handle deep paths', async () => {
      const model = await loader.loadModel('/assets/models/characters/hero.gltf');

      expect(model.name).toBe('hero');
      expect(model.path).toBe('/assets/models/characters/hero.gltf');
    });
  });

  describe('Model Retrieval', () => {
    it('should get model by ID', async () => {
      const loaded = await loader.loadModel('/models/test.gltf');
      const retrieved = loader.getModel(loaded.id);

      expect(retrieved).toBe(loaded);
    });

    it('should return undefined for non-existent ID', () => {
      const model = loader.getModel('invalid-id');

      expect(model).toBeUndefined();
    });

    it('should get all models', async () => {
      await loader.loadModel('/models/model1.gltf');
      await loader.loadModel('/models/model2.gltf');
      await loader.loadModel('/models/model3.glb');

      const all = loader.getAllModels();

      expect(all).toHaveLength(3);
      expect(all.every(m => m.id)).toBe(true);
    });
  });

  describe('Caching', () => {
    it('should cache loaded models', async () => {
      await loader.loadModel('/models/cached.gltf');
      
      const stats = loader.getCacheStats();
      expect(stats.size).toBe(1);
    });

    it('should return cached model on second load', async () => {
      const first = await loader.loadModel('/models/same.gltf');
      const second = await loader.loadModel('/models/same.gltf');

      expect(second).toBe(first);
      
      const stats = loader.getCacheStats();
      expect(stats.hits).toBe(1);
      expect(stats.misses).toBe(1);
    });

    it('should track cache hits and misses', async () => {
      await loader.loadModel('/models/a.gltf'); // miss
      await loader.loadModel('/models/b.gltf'); // miss
      await loader.loadModel('/models/a.gltf'); // hit
      await loader.loadModel('/models/a.gltf'); // hit

      const stats = loader.getCacheStats();
      expect(stats.hits).toBe(2);
      expect(stats.misses).toBe(2);
      expect(stats.hitRate).toBe(50);
    });

    it('should calculate hit rate correctly', async () => {
      await loader.loadModel('/models/test.gltf'); // miss
      await loader.loadModel('/models/test.gltf'); // hit
      await loader.loadModel('/models/test.gltf'); // hit
      await loader.loadModel('/models/test.gltf'); // hit

      const stats = loader.getCacheStats();
      expect(stats.hitRate).toBe(75); // 3/4 = 75%
    });

    it('should evict LRU when cache is full', async () => {
      loader.setCacheSize(3);

      await loader.loadModel('/models/1.gltf');
      await loader.loadModel('/models/2.gltf');
      await loader.loadModel('/models/3.gltf');
      await loader.loadModel('/models/4.gltf'); // Should evict /models/1.gltf

      const stats = loader.getCacheStats();
      expect(stats.size).toBe(3);
    });

    it('should allow setting cache size', () => {
      loader.setCacheSize(100);

      const stats = loader.getCacheStats();
      expect(stats.maxSize).toBe(100);
    });
  });

  describe('Animations', () => {
    it('should return empty array for model without animations', async () => {
      const model = await loader.loadModel('/models/static.gltf');
      const animations = loader.getAnimations(model.id);

      expect(animations).toEqual([]);
    });

    it('should return undefined for non-existent model', () => {
      const animations = loader.getAnimations('invalid-id');

      expect(animations).toEqual([]);
    });

    it('should get specific animation', async () => {
      const model = await loader.loadModel('/models/animated.gltf');
      model.animations.push({
        name: 'Walk',
        duration: 2.5,
        tracks: 10,
        loop: true,
      });

      const animation = loader.getAnimation(model.id, 'Walk');

      expect(animation).toBeDefined();
      expect(animation!.name).toBe('Walk');
      expect(animation!.duration).toBe(2.5);
    });

    it('should return undefined for non-existent animation', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      const animation = loader.getAnimation(model.id, 'NonExistent');

      expect(animation).toBeUndefined();
    });
  });

  describe('Materials', () => {
    it('should get model materials', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      model.materials.push({
        name: 'Material1',
        type: 'standard',
        properties: { color: '#ff0000' },
      });

      const materials = loader.getMaterials(model.id);

      expect(materials).toHaveLength(1);
      expect(materials[0].name).toBe('Material1');
    });

    it('should override material properties', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      model.materials.push({
        name: 'Mat1',
        type: 'standard',
        properties: { color: '#ff0000', metalness: 0.5 },
      });

      const result = loader.overrideMaterial(model.id, 'Mat1', {
        metalness: 1.0,
        roughness: 0.2,
      });

      expect(result).toBe(true);
      const materials = loader.getMaterials(model.id);
      expect(materials[0].properties.metalness).toBe(1.0);
      expect(materials[0].properties.roughness).toBe(0.2);
    });

    it('should return false for non-existent material', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      
      const result = loader.overrideMaterial(model.id, 'NonExistent', {});

      expect(result).toBe(false);
    });

    it('should return false for non-existent model', () => {
      const result = loader.overrideMaterial('invalid-id', 'Material', {});

      expect(result).toBe(false);
    });
  });

  describe('Bounding Box', () => {
    it('should return bounding box', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      const bbox = loader.getBoundingBox(model.id);

      expect(bbox).toBeDefined();
      expect(bbox!.min).toBeDefined();
      expect(bbox!.max).toBeDefined();
      expect(bbox!.center).toBeDefined();
      expect(bbox!.size).toBeDefined();
    });

    it('should return undefined for non-existent model', () => {
      const bbox = loader.getBoundingBox('invalid-id');

      expect(bbox).toBeUndefined();
    });

    it('should have correct bounding box structure', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      const bbox = loader.getBoundingBox(model.id)!;

      expect(bbox.min).toHaveProperty('x');
      expect(bbox.min).toHaveProperty('y');
      expect(bbox.min).toHaveProperty('z');
      expect(bbox.center).toHaveProperty('x');
      expect(bbox.size).toHaveProperty('x');
    });
  });

  describe('Statistics', () => {
    it('should calculate model statistics', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      model.meshes.push({
        name: 'Mesh1',
        geometry: { vertices: 1000, triangles: 500, uvs: 1000 },
        material: 'Mat1',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      });

      const stats = loader.getStatistics(model.id);

      expect(stats).toBeDefined();
      expect(stats!.meshCount).toBe(1);
      expect(stats!.totalVertices).toBe(1000);
      expect(stats!.totalTriangles).toBe(500);
    });

    it('should return undefined for non-existent model', () => {
      const stats = loader.getStatistics('invalid-id');

      expect(stats).toBeUndefined();
    });

    it('should aggregate multiple meshes', async () => {
      const model = await loader.loadModel('/models/complex.gltf');
      model.meshes.push(
        {
          name: 'Mesh1',
          geometry: { vertices: 100, triangles: 50, uvs: 100 },
          material: 'Mat1',
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        {
          name: 'Mesh2',
          geometry: { vertices: 200, triangles: 100, uvs: 200 },
          material: 'Mat1',
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        }
      );

      const stats = loader.getStatistics(model.id);

      expect(stats!.meshCount).toBe(2);
      expect(stats!.totalVertices).toBe(300);
      expect(stats!.totalTriangles).toBe(150);
    });
  });

  describe('Optimization', () => {
    it('should optimize model', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      model.meshes = Array(10).fill(null).map((_, i) => ({
        name: `Mesh${i}`,
        geometry: { vertices: 1000, triangles: 500, uvs: 1000 },
        material: 'Mat1',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      }));

      const result = loader.optimizeModel(model);

      expect(result.originalMeshCount).toBe(10);
      expect(result.optimizedMeshCount).toBeLessThan(result.originalMeshCount);
      expect(result.optimizedVertexCount).toBeLessThan(result.originalVertexCount);
      expect(result.reductionPercentage).toBeGreaterThan(0);
    });

    it('should calculate reduction percentage', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      model.meshes.push({
        name: 'Mesh1',
        geometry: { vertices: 1000, triangles: 500, uvs: 1000 },
        material: 'Mat1',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      });

      const result = loader.optimizeModel(model);

      expect(result.reductionPercentage).toBeGreaterThanOrEqual(0);
      expect(result.reductionPercentage).toBeLessThanOrEqual(100);
    });
  });

  describe('Model Transformations', () => {
    it('should center model at origin', async () => {
      const model = await loader.loadModel('/models/test.gltf', {
        center: true,
      });

      expect(model.boundingBox.center.x).toBe(0);
      expect(model.boundingBox.center.y).toBe(0);
      expect(model.boundingBox.center.z).toBe(0);
    });

    it('should scale model', async () => {
      const model = await loader.loadModel('/models/test.gltf', {
        scale: 2,
      });

      expect(model.boundingBox.size.x).toBeGreaterThan(2);
    });

    it('should apply multiple transformations', async () => {
      const model = await loader.loadModel('/models/test.gltf', {
        center: true,
        scale: 0.5,
      });

      expect(model.boundingBox.center.x).toBe(0);
      expect(model.boundingBox.size.x).toBeLessThan(2);
    });
  });

  describe('Code Generation', () => {
    it('should generate React code', async () => {
      const model = await loader.loadModel('/models/character.gltf');
      
      const code = loader.generateReactCode(model.id);

      expect(code.react).toContain('export function Character');
      expect(code.react).toContain('useGLTF');
      expect(code.react).toContain('/models/character.gltf');
      expect(code.react).toContain('useGLTF.preload');
    });

    it('should generate code with custom component name', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      
      const code = loader.generateReactCode(model.id, 'MyModel');

      expect(code.react).toContain('export function MyModel');
    });

    it('should include animations in generated code', async () => {
      const model = await loader.loadModel('/models/animated.gltf');
      model.animations.push({
        name: 'Walk',
        duration: 2,
        tracks: 10,
      });

      const code = loader.generateReactCode(model.id);

      expect(code.react).toContain('useAnimations');
      expect(code.react).toContain("actions['Walk']");
      expect(code.react).toContain('.play()');
    });

    it('should generate vanilla Three.js code', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      
      const code = loader.generateReactCode(model.id);

      expect(code.vanilla).toContain('GLTFLoader');
      expect(code.vanilla).toContain('loader.load');
      expect(code.vanilla).toContain('scene.add');
    });

    it('should include correct imports', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      
      const code = loader.generateReactCode(model.id);

      expect(code.imports).toContain("import { useGLTF } from '@react-three/drei';");
      expect(code.imports).toContain("import { useRef } from 'react';");
    });

    it('should include dependencies', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      
      const code = loader.generateReactCode(model.id);

      expect(code.dependencies).toContain('@react-three/fiber');
      expect(code.dependencies).toContain('@react-three/drei');
      expect(code.dependencies).toContain('three');
    });

    it('should throw error for non-existent model', () => {
      expect(() => {
        loader.generateReactCode('invalid-id');
      }).toThrow('Model with id invalid-id not found');
    });
  });

  describe('Model Unloading', () => {
    it('should unload model', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      
      const result = loader.unloadModel(model.id);

      expect(result).toBe(true);
      expect(loader.getModel(model.id)).toBeUndefined();
    });

    it('should return false for non-existent model', () => {
      const result = loader.unloadModel('invalid-id');

      expect(result).toBe(false);
    });

    it('should remove from cache', async () => {
      const model = await loader.loadModel('/models/test.gltf');
      loader.unloadModel(model.id);

      const stats = loader.getCacheStats();
      expect(stats.size).toBe(0);
    });
  });

  describe('Clear All', () => {
    it('should clear all models', async () => {
      await loader.loadModel('/models/1.gltf');
      await loader.loadModel('/models/2.gltf');
      await loader.loadModel('/models/3.gltf');

      loader.clearAll();

      expect(loader.getAllModels()).toHaveLength(0);
    });

    it('should clear cache', async () => {
      await loader.loadModel('/models/test.gltf');
      
      loader.clearAll();

      const stats = loader.getCacheStats();
      expect(stats.size).toBe(0);
    });

    it('should reset cache statistics', async () => {
      await loader.loadModel('/models/test.gltf');
      await loader.loadModel('/models/test.gltf');

      loader.clearAll();

      const stats = loader.getCacheStats();
      expect(stats.hits).toBe(0);
      expect(stats.misses).toBe(0);
    });
  });
});
