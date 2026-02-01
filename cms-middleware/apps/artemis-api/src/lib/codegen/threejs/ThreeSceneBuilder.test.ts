/**
 * @fileoverview Tests for ThreeSceneBuilder
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  ThreeSceneBuilder,
  type Scene,
  type GeometryConfig,
  type MaterialConfig,
  type LightConfig,
  type CameraConfig,
} from './ThreeSceneBuilder';

describe('ThreeSceneBuilder', () => {
  let builder: ThreeSceneBuilder;

  beforeEach(() => {
    builder = new ThreeSceneBuilder();
  });

  describe('Scene Management', () => {
    it('باید scene جدید ایجاد کند', () => {
      const scene = builder.createScene('MyScene');
      
      expect(scene).toBeDefined();
      expect(scene.id).toBeDefined();
      expect(scene.name).toBe('MyScene');
      expect(scene.objects.size).toBe(0);
      expect(scene.background).toEqual({ r: 0, g: 0, b: 0 });
    });

    it('باید scene را دریافت کند', () => {
      const created = builder.createScene('Test');
      const retrieved = builder.getScene(created.id);
      
      expect(retrieved).toEqual(created);
    });

    it('باید undefined برگرداند برای scene ناموجود', () => {
      const retrieved = builder.getScene('non-existent');
      expect(retrieved).toBeUndefined();
    });

    it('باید scene را به‌روزرسانی کند', () => {
      const scene = builder.createScene('Test');
      const updated = builder.updateScene(scene.id, {
        background: { r: 255, g: 0, b: 0 },
      });
      
      expect(updated.background).toEqual({ r: 255, g: 0, b: 0 });
    });

    it('باید خطا برای به‌روزرسانی scene ناموجود', () => {
      expect(() => {
        builder.updateScene('non-existent', {});
      }).toThrow();
    });

    it('باید scene را حذف کند', () => {
      const scene = builder.createScene('Test');
      const deleted = builder.deleteScene(scene.id);
      
      expect(deleted).toBe(true);
      expect(builder.getScene(scene.id)).toBeUndefined();
    });
  });

  describe('Object Management', () => {
    let scene: Scene;

    beforeEach(() => {
      scene = builder.createScene('Test');
    });

    it('باید object ساده اضافه کند', () => {
      const obj = builder.addObject(scene.id, {
        name: 'TestObject',
        type: 'empty',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: null,
      });
      
      expect(obj).toBeDefined();
      expect(obj.id).toBeDefined();
      expect(obj.name).toBe('TestObject');
      expect(obj.children).toEqual([]);
      
      const updated = builder.getScene(scene.id);
      expect(updated!.objects.size).toBe(1);
    });

    it('باید parent-child relationship درست کند', () => {
      const parent = builder.addObject(scene.id, {
        name: 'Parent',
        type: 'group',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: null,
      });

      const child = builder.addObject(scene.id, {
        name: 'Child',
        type: 'empty',
        visible: true,
        transform: {
          position: { x: 1, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: parent.id,
      });

      expect(child.parent).toBe(parent.id);
      expect(parent.children).toContain(child.id);
    });

    it('باید object را به‌روزرسانی کند', () => {
      const obj = builder.addObject(scene.id, {
        name: 'Test',
        type: 'empty',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: null,
      });

      const updated = builder.updateObject(scene.id, obj.id, {
        transform: {
          ...obj.transform,
          position: { x: 5, y: 10, z: 15 },
        },
      });

      expect(updated.transform.position).toEqual({ x: 5, y: 10, z: 15 });
    });

    it('باید parent را تغییر دهد', () => {
      const parent1 = builder.addObject(scene.id, {
        name: 'Parent1',
        type: 'group',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: null,
      });

      const parent2 = builder.addObject(scene.id, {
        name: 'Parent2',
        type: 'group',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: null,
      });

      const child = builder.addObject(scene.id, {
        name: 'Child',
        type: 'empty',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: parent1.id,
      });

      builder.updateObject(scene.id, child.id, {
        parent: parent2.id,
      });

      const updated1 = builder.getScene(scene.id)!.objects.get(parent1.id);
      const updated2 = builder.getScene(scene.id)!.objects.get(parent2.id);

      expect(updated1!.children).not.toContain(child.id);
      expect(updated2!.children).toContain(child.id);
    });

    it('باید object را حذف کند', () => {
      const obj = builder.addObject(scene.id, {
        name: 'Test',
        type: 'empty',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: null,
      });

      const deleted = builder.deleteObject(scene.id, obj.id);
      
      expect(deleted).toBe(true);
      
      const updated = builder.getScene(scene.id);
      expect(updated!.objects.has(obj.id)).toBe(false);
    });

    it('باید children را به صورت بازگشتی حذف کند', () => {
      const parent = builder.addObject(scene.id, {
        name: 'Parent',
        type: 'group',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: null,
      });

      const child1 = builder.addObject(scene.id, {
        name: 'Child1',
        type: 'empty',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: parent.id,
      });

      const child2 = builder.addObject(scene.id, {
        name: 'Child2',
        type: 'empty',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: child1.id,
      });

      builder.deleteObject(scene.id, parent.id);

      const updated = builder.getScene(scene.id);
      expect(updated!.objects.has(parent.id)).toBe(false);
      expect(updated!.objects.has(child1.id)).toBe(false);
      expect(updated!.objects.has(child2.id)).toBe(false);
    });
  });

  describe('Mesh Creation', () => {
    let scene: Scene;

    beforeEach(() => {
      scene = builder.createScene('Test');
    });

    it('باید mesh با box geometry ایجاد کند', () => {
      const geometry: GeometryConfig = {
        type: 'box',
        parameters: {
          width: 2,
          height: 3,
          depth: 4,
        },
      };

      const material: MaterialConfig = {
        type: 'standard',
        properties: {
          color: { r: 255, g: 0, b: 0 },
        },
      };

      const mesh = builder.createMesh(scene.id, 'Box', geometry, material);

      expect(mesh.type).toBe('mesh');
      expect(mesh.geometry).toEqual(geometry);
      expect(mesh.material).toEqual(material);
    });

    it('باید mesh با sphere geometry ایجاد کند', () => {
      const geometry: GeometryConfig = {
        type: 'sphere',
        parameters: {
          radius: 5,
          widthSegments: 32,
          heightSegments: 16,
        },
      };

      const material: MaterialConfig = {
        type: 'physical',
        properties: {
          color: { r: 0, g: 255, b: 0 },
          metalness: 0.8,
          roughness: 0.2,
        },
      };

      const mesh = builder.createMesh(scene.id, 'Sphere', geometry, material);

      expect(mesh.geometry?.type).toBe('sphere');
      expect(mesh.material?.type).toBe('physical');
    });

    it('باید transform سفارشی را اعمال کند', () => {
      const geometry: GeometryConfig = {
        type: 'box',
        parameters: { width: 1, height: 1, depth: 1 },
      };

      const material: MaterialConfig = {
        type: 'standard',
        properties: { color: { r: 255, g: 255, b: 255 } },
      };

      const mesh = builder.createMesh(
        scene.id,
        'CustomBox',
        geometry,
        material,
        {
          position: { x: 10, y: 20, z: 30 },
          rotation: { x: Math.PI / 4, y: 0, z: 0 },
          scale: { x: 2, y: 2, z: 2 },
        }
      );

      expect(mesh.transform.position).toEqual({ x: 10, y: 20, z: 30 });
      expect(mesh.transform.scale).toEqual({ x: 2, y: 2, z: 2 });
    });
  });

  describe('Light Creation', () => {
    let scene: Scene;

    beforeEach(() => {
      scene = builder.createScene('Test');
    });

    it('باید ambient light ایجاد کند', () => {
      const lightConfig: LightConfig = {
        type: 'ambient',
        properties: {
          color: { r: 255, g: 255, b: 255 },
          intensity: 0.5,
        },
      };

      const light = builder.createLight(scene.id, 'AmbientLight', lightConfig);

      expect(light.type).toBe('light');
      expect(light.light?.type).toBe('ambient');
      expect(light.light?.properties.intensity).toBe(0.5);
    });

    it('باید directional light با shadow ایجاد کند', () => {
      const lightConfig: LightConfig = {
        type: 'directional',
        properties: {
          color: { r: 255, g: 255, b: 200 },
          intensity: 1,
          castShadow: true,
        },
      };

      const light = builder.createLight(
        scene.id,
        'DirectionalLight',
        lightConfig,
        {
          position: { x: 5, y: 10, z: 5 },
        }
      );

      expect(light.light?.type).toBe('directional');
      expect(light.light?.properties.castShadow).toBe(true);
      expect(light.transform.position).toEqual({ x: 5, y: 10, z: 5 });
    });

    it('باید point light ایجاد کند', () => {
      const lightConfig: LightConfig = {
        type: 'point',
        properties: {
          color: { r: 255, g: 100, b: 0 },
          intensity: 2,
          distance: 50,
          decay: 2,
        },
      };

      const light = builder.createLight(scene.id, 'PointLight', lightConfig);

      expect(light.light?.type).toBe('point');
      expect(light.light?.properties.distance).toBe(50);
      expect(light.light?.properties.decay).toBe(2);
    });

    it('باید spot light ایجاد کند', () => {
      const lightConfig: LightConfig = {
        type: 'spot',
        properties: {
          intensity: 1.5,
          angle: Math.PI / 6,
          penumbra: 0.5,
        },
      };

      const light = builder.createLight(scene.id, 'SpotLight', lightConfig);

      expect(light.light?.type).toBe('spot');
      expect(light.light?.properties.angle).toBe(Math.PI / 6);
      expect(light.light?.properties.penumbra).toBe(0.5);
    });

    it('باید hemisphere light ایجاد کند', () => {
      const lightConfig: LightConfig = {
        type: 'hemisphere',
        properties: {
          color: { r: 135, g: 206, b: 250 },
          groundColor: { r: 128, g: 128, b: 0 },
          intensity: 0.8,
        },
      };

      const light = builder.createLight(scene.id, 'HemisphereLight', lightConfig);

      expect(light.light?.type).toBe('hemisphere');
      expect(light.light?.properties.groundColor).toEqual({ r: 128, g: 128, b: 0 });
    });
  });

  describe('Camera Creation', () => {
    let scene: Scene;

    beforeEach(() => {
      scene = builder.createScene('Test');
    });

    it('باید perspective camera ایجاد کند', () => {
      const cameraConfig: CameraConfig = {
        type: 'perspective',
        properties: {
          fov: 75,
          aspect: 16 / 9,
          near: 0.1,
          far: 1000,
        },
      };

      const camera = builder.createCamera(scene.id, 'MainCamera', cameraConfig);

      expect(camera.type).toBe('camera');
      expect(camera.camera?.type).toBe('perspective');
      expect(camera.camera?.properties.fov).toBe(75);
    });

    it('باید active camera را تنظیم کند', () => {
      const cameraConfig: CameraConfig = {
        type: 'perspective',
        properties: { fov: 75 },
      };

      const camera = builder.createCamera(scene.id, 'Camera', cameraConfig);

      const updated = builder.getScene(scene.id);
      expect(updated!.activeCamera).toBe(camera.id);
    });

    it('باید orthographic camera ایجاد کند', () => {
      const cameraConfig: CameraConfig = {
        type: 'orthographic',
        properties: {
          left: -10,
          right: 10,
          top: 10,
          bottom: -10,
          near: 0.1,
          far: 1000,
        },
      };

      const camera = builder.createCamera(scene.id, 'OrthoCamera', cameraConfig);

      expect(camera.camera?.type).toBe('orthographic');
      expect(camera.camera?.properties.left).toBe(-10);
      expect(camera.camera?.properties.right).toBe(10);
    });
  });

  describe('Scene Hierarchy', () => {
    let scene: Scene;

    beforeEach(() => {
      scene = builder.createScene('Test');
    });

    it('باید root objects را برگرداند', () => {
      builder.addObject(scene.id, {
        name: 'Root1',
        type: 'empty',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: null,
      });

      builder.addObject(scene.id, {
        name: 'Root2',
        type: 'empty',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: null,
      });

      const hierarchy = builder.getSceneHierarchy(scene.id);
      expect(hierarchy).toHaveLength(2);
    });

    it('باید children یک object را برگرداند', () => {
      const parent = builder.addObject(scene.id, {
        name: 'Parent',
        type: 'group',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: null,
      });

      builder.addObject(scene.id, {
        name: 'Child1',
        type: 'empty',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: parent.id,
      });

      builder.addObject(scene.id, {
        name: 'Child2',
        type: 'empty',
        visible: true,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        parent: parent.id,
      });

      const children = builder.getChildren(scene.id, parent.id);
      expect(children).toHaveLength(2);
    });
  });

  describe('Code Generation - Vanilla Three.js', () => {
    it('باید کد Three.js برای scene ساده تولید کند', () => {
      const scene = builder.createScene('SimpleScene');
      
      const code = builder.generateVanillaCode(scene.id);

      expect(code).toContain('import * as THREE from \'three\'');
      expect(code).toContain('const scene = new THREE.Scene()');
      expect(code).toContain('const renderer = new THREE.WebGLRenderer');
      expect(code).toContain('function animate()');
    });

    it('باید کد برای mesh تولید کند', () => {
      const scene = builder.createScene('Test');
      
      const geometry: GeometryConfig = {
        type: 'box',
        parameters: { width: 2, height: 2, depth: 2 },
      };

      const material: MaterialConfig = {
        type: 'standard',
        properties: { color: { r: 255, g: 0, b: 0 } },
      };

      builder.createMesh(scene.id, 'RedBox', geometry, material);

      const code = builder.generateVanillaCode(scene.id);

      expect(code).toContain('BoxGeometry');
      expect(code).toContain('MeshStandardMaterial');
      expect(code).toContain('#ff0000');
    });

    it('باید کد برای lights تولید کند', () => {
      const scene = builder.createScene('Test');
      
      builder.createLight(scene.id, 'ambient', {
        type: 'ambient',
        properties: { intensity: 0.5 },
      });

      builder.createLight(scene.id, 'directional', {
        type: 'directional',
        properties: { intensity: 1, castShadow: true },
      });

      const code = builder.generateVanillaCode(scene.id);

      expect(code).toContain('AmbientLight');
      expect(code).toContain('DirectionalLight');
      expect(code).toContain('castShadow = true');
    });

    it('باید کد برای camera تولید کند', () => {
      const scene = builder.createScene('Test');
      
      builder.createCamera(scene.id, 'MainCamera', {
        type: 'perspective',
        properties: { fov: 75 },
      });

      const code = builder.generateVanillaCode(scene.id);

      expect(code).toContain('PerspectiveCamera');
      expect(code).toContain('75');
    });
  });

  describe('Code Generation - React Three Fiber', () => {
    it('باید JSX کد React Three Fiber تولید کند', () => {
      const scene = builder.createScene('R3FScene');
      
      const code = builder.generateReactThreeFiberCode(scene.id);

      expect(code).toContain('import { Canvas }');
      expect(code).toContain('<Canvas>');
      expect(code).toContain('<OrbitControls />');
    });

    it('باید JSX برای mesh تولید کند', () => {
      const scene = builder.createScene('Test');
      
      const geometry: GeometryConfig = {
        type: 'sphere',
        parameters: { radius: 1 },
      };

      const material: MaterialConfig = {
        type: 'standard',
        properties: { color: { r: 0, g: 255, b: 0 } },
      };

      builder.createMesh(scene.id, 'GreenSphere', geometry, material);

      const code = builder.generateReactThreeFiberCode(scene.id);

      expect(code).toContain('<mesh');
      expect(code).toContain('<sphereGeometry');
      expect(code).toContain('<meshStandardMaterial');
      expect(code).toContain('#00ff00');
    });

    it('باید JSX برای lights تولید کند', () => {
      const scene = builder.createScene('Test');
      
      builder.createLight(scene.id, 'point', {
        type: 'point',
        properties: { intensity: 2 },
      });

      const code = builder.generateReactThreeFiberCode(scene.id);

      expect(code).toContain('<pointLight');
      expect(code).toContain('intensity={2}');
    });
  });

  describe('Import/Export', () => {
    it('باید scene را به JSON export کند', () => {
      const scene = builder.createScene('ExportTest');
      builder.createMesh(scene.id, 'Box', {
        type: 'box',
        parameters: { width: 1, height: 1, depth: 1 },
      }, {
        type: 'standard',
        properties: { color: { r: 255, g: 255, b: 255 } },
      });

      const json = builder.exportScene(scene.id);

      expect(json).toBeDefined();
      
      const parsed = JSON.parse(json);
      expect(parsed.name).toBe('ExportTest');
      expect(parsed.objects).toBeInstanceOf(Array);
      expect(parsed.objects.length).toBeGreaterThan(0);
    });

    it('باید scene را از JSON import کند', () => {
      const original = builder.createScene('Original');
      builder.createMesh(original.id, 'TestMesh', {
        type: 'box',
        parameters: { width: 2, height: 2, depth: 2 },
      }, {
        type: 'physical',
        properties: { metalness: 0.8, roughness: 0.2 },
      });

      const json = builder.exportScene(original.id);
      const imported = builder.importScene(json);

      expect(imported.name).toBe('Original');
      expect(imported.objects.size).toBe(original.objects.size);
    });
  });

  describe('Camera Paths', () => {
    it('باید camera path ایجاد کند', () => {
      const path = builder.createCameraPath('MainPath', 10000);

      expect(path).toBeDefined();
      expect(path.name).toBe('MainPath');
      expect(path.duration).toBe(10000);
      expect(path.keyframes).toEqual([]);
      expect(path.loop).toBe(false);
    });

    it('باید keyframe به path اضافه کند', () => {
      const path = builder.createCameraPath('Path', 5000);
      
      const updated = builder.addCameraKeyframe(
        path.id,
        0,
        { x: 0, y: 0, z: 10 },
        { x: 0, y: 0, z: 0 }
      );

      expect(updated.keyframes).toHaveLength(1);
      expect(updated.keyframes[0].time).toBe(0);
      expect(updated.keyframes[0].position).toEqual({ x: 0, y: 0, z: 10 });
    });

    it('باید keyframes را مرتب کند', () => {
      const path = builder.createCameraPath('Path', 5000);
      
      builder.addCameraKeyframe(path.id, 2000, { x: 0, y: 0, z: 5 }, { x: 0, y: 0, z: 0 });
      builder.addCameraKeyframe(path.id, 0, { x: 0, y: 0, z: 10 }, { x: 0, y: 0, z: 0 });
      builder.addCameraKeyframe(path.id, 1000, { x: 0, y: 0, z: 8 }, { x: 0, y: 0, z: 0 });

      const times = path.keyframes.map(kf => kf.time);
      expect(times).toEqual([0, 1000, 2000]);
    });
  });

  describe('Complex Scenarios', () => {
    it('باید scene پیچیده با چند object ایجاد کند', () => {
      const scene = builder.createScene('ComplexScene');

      // Camera
      builder.createCamera(scene.id, 'MainCamera', {
        type: 'perspective',
        properties: { fov: 75 },
      });

      // Lights
      builder.createLight(scene.id, 'AmbientLight', {
        type: 'ambient',
        properties: { intensity: 0.5 },
      });

      builder.createLight(scene.id, 'DirectionalLight', {
        type: 'directional',
        properties: { intensity: 1, castShadow: true },
      }, {
        position: { x: 5, y: 10, z: 5 },
      });

      // Meshes
      builder.createMesh(scene.id, 'Ground', {
        type: 'plane',
        parameters: { width: 10, height: 10 },
      }, {
        type: 'standard',
        properties: { color: { r: 128, g: 128, b: 128 } },
      }, {
        rotation: { x: -Math.PI / 2, y: 0, z: 0 },
      });

      builder.createMesh(scene.id, 'Box', {
        type: 'box',
        parameters: { width: 1, height: 1, depth: 1 },
      }, {
        type: 'physical',
        properties: { 
          color: { r: 255, g: 0, b: 0 },
          metalness: 0.8,
          roughness: 0.2,
        },
      }, {
        position: { x: 0, y: 0.5, z: 0 },
      });

      const updated = builder.getScene(scene.id);
      expect(updated!.objects.size).toBe(5); // 1 camera + 2 lights + 2 meshes = 5
    });

    it('باید کد کامل تولید کند', () => {
      const scene = builder.createScene('Test');
      builder.createMesh(scene.id, 'Sphere', {
        type: 'sphere',
        parameters: { radius: 1 },
      }, {
        type: 'standard',
        properties: { color: { r: 0, g: 100, b: 255 } },
      });

      const code = builder.generateFullCode(scene.id);

      expect(code.vanilla).toBeDefined();
      expect(code.reactThreeFiber).toBeDefined();
      expect(code.imports).toContain('three');
      expect(code.imports).toContain('@react-three/fiber');
    });
  });
});
