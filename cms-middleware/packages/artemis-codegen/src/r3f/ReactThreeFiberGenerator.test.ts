/**
 * @fileoverview React Three Fiber Generator Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ReactThreeFiberGenerator } from './ReactThreeFiberGenerator';
import { ThreeSceneBuilder } from '../threejs/ThreeSceneBuilder';
import { ShaderEditor } from '../shader/ShaderEditor';

describe('ReactThreeFiberGenerator', () => {
  let generator: ReactThreeFiberGenerator;
  let sceneBuilder: ThreeSceneBuilder;
  let shaderEditor: ShaderEditor;

  beforeEach(() => {
    sceneBuilder = new ThreeSceneBuilder();
    shaderEditor = new ShaderEditor();
    generator = new ReactThreeFiberGenerator(sceneBuilder, shaderEditor);
  });

  describe('Initialization', () => {
    it('should create generator with default builders', () => {
      const gen = new ReactThreeFiberGenerator();
      expect(gen).toBeDefined();
      expect(gen.getComponents().size).toBe(0);
      expect(gen.getHooks().size).toBe(0);
    });

    it('should create generator with custom builders', () => {
      expect(generator).toBeDefined();
    });

    it('should initialize empty collections', () => {
      expect(generator.getComponents()).toBeInstanceOf(Map);
      expect(generator.getHooks()).toBeInstanceOf(Map);
    });
  });

  describe('Component Generation', () => {
    it('should generate basic R3F component', () => {
      const scene = sceneBuilder.createScene('TestScene');
      
      const result = generator.generateComponent(scene.id, {
        name: 'TestComponent',
        typescript: false,
      });

      expect(result.component).toContain('export function TestComponent');
      expect(result.component).toContain('<Canvas>');
      expect(result.imports).toBeDefined();
      expect(result.dependencies).toBeDefined();
    });

    it('should generate TypeScript component', () => {
      const scene = sceneBuilder.createScene('TSScene');
      
      const result = generator.generateComponent(scene.id, {
        name: 'TSComponent',
        typescript: true,
      });

      expect(result.component).toContain('(): JSX.Element');
      expect(result.typescript).toBeDefined();
      expect(result.typescript).toContain('interface TSComponentProps');
    });

    it('should include OrbitControls when enabled', () => {
      const scene = sceneBuilder.createScene('ControlScene');
      
      const result = generator.generateComponent(scene.id, {
        name: 'ControlComponent',
        includeControls: true,
      });

      expect(result.imports.some(imp => imp.includes('OrbitControls'))).toBe(true);
      expect(result.component).toContain('OrbitControls');
    });

    it('should include animations when enabled', () => {
      const scene = sceneBuilder.createScene('AnimScene');
      
      const result = generator.generateComponent(scene.id, {
        name: 'AnimComponent',
        includeAnimations: true,
      });

      expect(result.imports.some(imp => imp.includes('@react-spring'))).toBe(true);
      expect(result.hooks).toBeDefined();
      expect(result.hooks!.length).toBeGreaterThan(0);
    });

    it('should include post-processing when enabled', () => {
      const scene = sceneBuilder.createScene('PostScene');
      
      const result = generator.generateComponent(scene.id, {
        name: 'PostComponent',
        includePostProcessing: true,
      });

      expect(result.imports.some(imp => imp.includes('postprocessing'))).toBe(true);
      expect(result.component).toContain('Effects');
    });

    it('should include helpers when enabled', () => {
      const scene = sceneBuilder.createScene('HelperScene');
      
      const result = generator.generateComponent(scene.id, {
        name: 'HelperComponent',
        includeHelpers: true,
      });

      expect(result.imports.some(imp => imp.includes('Stats'))).toBe(true);
      expect(result.component).toContain('Stats');
      expect(result.component).toContain('Grid');
    });

    it('should throw error for non-existent scene', () => {
      expect(() => {
        generator.generateComponent('invalid-id', {
          name: 'ErrorComponent',
        });
      }).toThrow('Scene with id invalid-id not found');
    });
  });

  describe('Shader Hook Generation', () => {
    it('should generate shader hook with uniforms', () => {
      const shader = shaderEditor.createShader('TestShader', 'noise');
      shaderEditor.addUniform(shader.id, {
        name: 'color',
        type: 'vec3',
        value: [1, 0, 0],
      });
      shaderEditor.addUniform(shader.id, {
        name: 'intensity',
        type: 'float',
        value: 1.0,
      });

      const hook = generator.generateShaderHook(shader, 'useTestShader');

      expect(hook).toContain('export function useTestShader');
      expect(hook).toContain('const [color, setColor]');
      expect(hook).toContain('const [intensity, setIntensity]');
      expect(hook).toContain('useFrame');
      expect(hook).toContain('meshRef');
    });

    it('should handle multiple uniform types', () => {
      const shader = shaderEditor.createShader('MultiShader', 'utility');
      shaderEditor.addUniform(shader.id, {
        name: 'floatVal',
        type: 'float',
        value: 1.0,
      });
      shaderEditor.addUniform(shader.id, {
        name: 'intVal',
        type: 'int',
        value: 5,
      });
      shaderEditor.addUniform(shader.id, {
        name: 'boolVal',
        type: 'bool',
        value: true,
      });
      shaderEditor.addUniform(shader.id, {
        name: 'vec2Val',
        type: 'vec2',
        value: [1, 2],
      });

      const hook = generator.generateShaderHook(shader, 'useMultiShader');

      expect(hook).toContain('floatVal');
      expect(hook).toContain('intVal');
      expect(hook).toContain('boolVal');
      expect(hook).toContain('vec2Val');
    });

    it('should update time uniform', () => {
      const shader = shaderEditor.createShader('TimeShader', 'custom');
      
      const hook = generator.generateShaderHook(shader, 'useTimeShader');

      expect(hook).toContain('setTime');
      expect(hook).toContain('time.value = time');
    });
  });

  describe('Animation Hook Generation', () => {
    it('should generate useFrame animation', () => {
      const hook = generator.generateAnimationHook({
        type: 'frame',
        target: 'cube',
        properties: { 'rotation.y': 0.01 },
      });

      expect(hook).toContain('export function useCubeAnimation');
      expect(hook).toContain('useFrame');
      expect(hook).toContain('rotation.y');
      expect(hook).toContain('0.01');
    });

    it('should generate spring animation', () => {
      const hook = generator.generateAnimationHook({
        type: 'spring',
        target: 'ball',
        properties: { position: [0, 5, 0], scale: [1, 1, 1] },
      });

      expect(hook).toContain('export function useBallAnimation');
      expect(hook).toContain('useSpring');
      expect(hook).toContain('springs');
      expect(hook).toContain('config');
    });

    it('should handle multiple properties', () => {
      const hook = generator.generateAnimationHook({
        type: 'frame',
        target: 'complex',
        properties: {
          'rotation.x': 0.01,
          'rotation.y': 0.02,
          'position.z': 1,
        },
      });

      expect(hook).toContain('rotation.x');
      expect(hook).toContain('rotation.y');
      expect(hook).toContain('position.z');
    });
  });

  describe('Model Component Generation', () => {
    it('should generate GLTF model component', () => {
      const component = generator.generateModelComponent({
        path: '/models/character.gltf',
        format: 'gltf',
        castShadow: true,
        receiveShadow: true,
      });

      expect(component).toContain('export function Character');
      expect(component).toContain('useGLTF');
      expect(component).toContain('/models/character.gltf');
      expect(component).toContain('castShadow');
      expect(component).toContain('receiveShadow');
      expect(component).toContain('useGLTF.preload');
    });

    it('should generate GLB model component', () => {
      const component = generator.generateModelComponent({
        path: '/models/scene.glb',
        format: 'glb',
      });

      expect(component).toContain('export function Scene');
      expect(component).toContain('useGLTF');
      expect(component).toContain('/models/scene.glb');
    });

    it('should include animations when specified', () => {
      const component = generator.generateModelComponent({
        path: '/models/animated.gltf',
        format: 'gltf',
        animations: ['Walk', 'Run', 'Jump'],
      });

      expect(component).toContain('useAnimations');
      expect(component).toContain("actions['Walk']");
      expect(component).toContain("actions['Run']");
      expect(component).toContain("actions['Jump']");
      expect(component).toContain('.play()');
    });

    it('should sanitize model name from path', () => {
      const component = generator.generateModelComponent({
        path: '/models/my-complex-model_v2.gltf',
        format: 'gltf',
      });

      expect(component).toContain('export function Mycomplexmodelv2');
    });
  });

  describe('Post-Processing Generation', () => {
    it('should generate basic post-processing', () => {
      const component = generator.generatePostProcessing({
        effects: ['bloom'],
      });

      expect(component).toContain('export function Effects');
      expect(component).toContain('EffectComposer');
      expect(component).toContain('<Bloom');
    });

    it('should include multiple effects', () => {
      const component = generator.generatePostProcessing({
        effects: ['bloom', 'ssao', 'dof'],
      });

      expect(component).toContain('<Bloom');
      expect(component).toContain('<Ssao');
      expect(component).toContain('<Dof');
    });

    it('should include effect properties', () => {
      const component = generator.generatePostProcessing({
        effects: ['bloom', 'vignette'],
        effectProps: {
          bloom: { intensity: 2, luminanceThreshold: 0.5 },
          vignette: { darkness: 0.8 },
        },
      });

      expect(component).toContain('intensity');
      expect(component).toContain('luminanceThreshold');
      expect(component).toContain('darkness');
    });
  });

  describe('Instanced Mesh Generation', () => {
    it('should generate instanced mesh component', () => {
      const component = generator.generateInstancedMesh(
        100,
        'boxGeometry',
        'meshStandardMaterial'
      );

      expect(component).toContain('export function InstancedObjects');
      expect(component).toContain('instancedMesh');
      expect(component).toContain('100');
      expect(component).toContain('boxGeometry');
      expect(component).toContain('meshStandardMaterial');
      expect(component).toContain('setMatrixAt');
    });

    it('should handle large instance counts', () => {
      const component = generator.generateInstancedMesh(
        10000,
        'sphereGeometry',
        'meshBasicMaterial'
      );

      expect(component).toContain('10000');
      expect(component).toContain('for (let i = 0; i < 10000; i++)');
    });

    it('should include random positioning', () => {
      const component = generator.generateInstancedMesh(
        50,
        'boxGeometry',
        'meshStandardMaterial'
      );

      expect(component).toContain('Math.random()');
      expect(component).toContain('dummy.position.set');
      expect(component).toContain('dummy.rotation.set');
      expect(component).toContain('updateMatrix');
    });
  });

  describe('Shader Material Generation', () => {
    it('should generate shader material component', () => {
      const shader = shaderEditor.createShader('CustomShader', 'custom');
      shaderEditor.addUniform(shader.id, {
        name: 'time',
        type: 'float',
        value: 0,
      });
      shaderEditor.addUniform(shader.id, {
        name: 'color',
        type: 'vec3',
        value: [1, 0, 0],
      });

      const component = generator.generateShaderMaterial(shader);

      expect(component).toContain('export function CustomShaderMaterial');
      expect(component).toContain('shaderMaterial');
      expect(component).toContain('uniforms');
      expect(component).toContain('vertexShader');
      expect(component).toContain('fragmentShader');
    });

    it('should include shader code', () => {
      const shader = shaderEditor.createShader('GLSLShader', 'utility');
      shaderEditor.updateShader(shader.id, {
        vertexShader: 'void main() { gl_Position = vec4(0.0); }',
        fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
      });

      const component = generator.generateShaderMaterial(shader);

      expect(component).toContain('const vertexShader');
      expect(component).toContain('const fragmentShader');
      expect(component).toContain('gl_Position');
      expect(component).toContain('gl_FragColor');
    });

    it('should update time uniform with useFrame', () => {
      const shader = shaderEditor.createShader('TimeShader', 'custom');
      
      const component = generator.generateShaderMaterial(shader);

      expect(component).toContain('useFrame');
      expect(component).toContain('uniforms.time.value');
      expect(component).toContain('state.clock.elapsedTime');
    });
  });

  describe('Import Generation', () => {
    it('should generate basic imports', () => {
      const scene = sceneBuilder.createScene('Test');
      
      const result = generator.generateComponent(scene.id, {
        name: 'Test',
      });

      expect(result.imports).toContain("import { Canvas, useFrame, useThree } from '@react-three/fiber';");
      expect(result.imports).toContain("import * as THREE from 'three';");
    });

    it('should include control imports', () => {
      const scene = sceneBuilder.createScene('Test');
      
      const result = generator.generateComponent(scene.id, {
        name: 'Test',
        includeControls: true,
      });

      expect(result.imports.some(imp => imp.includes('OrbitControls'))).toBe(true);
    });

    it('should include animation imports', () => {
      const scene = sceneBuilder.createScene('Test');
      
      const result = generator.generateComponent(scene.id, {
        name: 'Test',
        includeAnimations: true,
      });

      expect(result.imports.some(imp => imp.includes('@react-spring'))).toBe(true);
    });
  });

  describe('Dependency Generation', () => {
    it('should list base dependencies', () => {
      const scene = sceneBuilder.createScene('Test');
      
      const result = generator.generateComponent(scene.id, {
        name: 'Test',
      });

      expect(result.dependencies).toContain('@react-three/fiber');
      expect(result.dependencies).toContain('@react-three/drei');
      expect(result.dependencies).toContain('three');
    });

    it('should include animation dependencies', () => {
      const scene = sceneBuilder.createScene('Test');
      
      const result = generator.generateComponent(scene.id, {
        name: 'Test',
        includeAnimations: true,
      });

      expect(result.dependencies).toContain('@react-spring/three');
    });

    it('should include post-processing dependencies', () => {
      const scene = sceneBuilder.createScene('Test');
      
      const result = generator.generateComponent(scene.id, {
        name: 'Test',
        includePostProcessing: true,
      });

      expect(result.dependencies).toContain('@react-three/postprocessing');
    });
  });

  describe('TypeScript Type Generation', () => {
    it('should generate interface for component props', () => {
      const scene = sceneBuilder.createScene('Test');
      
      const result = generator.generateComponent(scene.id, {
        name: 'Test',
        typescript: true,
      });

      expect(result.typescript).toContain('export interface TestProps');
      expect(result.typescript).toContain('className?: string;');
      expect(result.typescript).toContain('style?: React.CSSProperties;');
    });

    it('should include control props', () => {
      const scene = sceneBuilder.createScene('Test');
      
      const result = generator.generateComponent(scene.id, {
        name: 'Test',
        typescript: true,
        includeControls: true,
      });

      expect(result.typescript).toContain('enableControls?: boolean;');
    });

    it('should include animation props', () => {
      const scene = sceneBuilder.createScene('Test');
      
      const result = generator.generateComponent(scene.id, {
        name: 'Test',
        typescript: true,
        includeAnimations: true,
      });

      expect(result.typescript).toContain('animationSpeed?: number;');
    });
  });

  describe('Utility Methods', () => {
    it('should clear components and hooks', () => {
      generator.getComponents().set('test', 'code');
      generator.getHooks().set('hook', 'code');

      generator.clear();

      expect(generator.getComponents().size).toBe(0);
      expect(generator.getHooks().size).toBe(0);
    });

    it('should get components map', () => {
      const components = generator.getComponents();
      expect(components).toBeInstanceOf(Map);
    });

    it('should get hooks map', () => {
      const hooks = generator.getHooks();
      expect(hooks).toBeInstanceOf(Map);
    });
  });

  describe('Integration with Scene Builder', () => {
    it('should generate component from scene with meshes', () => {
      const scene = sceneBuilder.createScene('MeshScene');
      sceneBuilder.createMesh(scene.id, 'Box', {
        type: 'box',
        parameters: { width: 2, height: 2, depth: 2 },
      }, {
        type: 'standard',
        properties: { color: { r: 255, g: 0, b: 0 } },
      });

      const result = generator.generateComponent(scene.id, {
        name: 'MeshComponent',
      });

      expect(result.component).toContain('<mesh');
      expect(result.component).toContain('boxGeometry');
      expect(result.component).toContain('meshStandardMaterial');
    });

    it('should generate component from scene with lights', () => {
      const scene = sceneBuilder.createScene('LightScene');
      sceneBuilder.createLight(scene.id, 'Sun', {
        type: 'directional',
        properties: { intensity: 1.5, castShadow: true },
      });

      const result = generator.generateComponent(scene.id, {
        name: 'LightComponent',
      });

      expect(result.component).toContain('directionalLight');
    });
  });
});
