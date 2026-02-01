/**
 * @fileoverview React Three Fiber Code Generator
 * @description Advanced R3F code generator with hooks, components, and animations
 * 
 * Features:
 * - Component generation (Scene, Model, Shader, etc.)
 * - Custom hooks (useShader, useAnimation, useControls)
 * - Animation integration (useFrame, useSpring)
 * - Post-processing effects
 * - TypeScript support
 * - Optimized rendering (instancing, LOD)
 */

import { ThreeSceneBuilder, Scene } from '../threejs/ThreeSceneBuilder';
import { ShaderEditor, ShaderDefinition } from '../shader/ShaderEditor';

export interface R3FComponentConfig {
  name: string;
  typescript?: boolean;
  includeControls?: boolean;
  includeAnimations?: boolean;
  includePostProcessing?: boolean;
  includeHelpers?: boolean;
}

export interface R3FHookConfig {
  name: string;
  dependencies: string[];
  returnType?: string;
  params?: Array<{ name: string; type: string; default?: any }>;
}

export interface R3FAnimationConfig {
  type: 'frame' | 'spring' | 'gesture' | 'scroll';
  target: string;
  properties: Record<string, any>;
  duration?: number;
  easing?: string;
}

export interface R3FPostProcessingConfig {
  effects: Array<'bloom' | 'ssao' | 'dof' | 'vignette' | 'chromaticAberration' | 'glitch'>;
  effectProps?: Record<string, any>;
}

export interface R3FModelConfig {
  path: string;
  format: 'gltf' | 'glb' | 'fbx' | 'obj';
  animations?: string[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export interface GeneratedR3FCode {
  component: string;
  hooks?: string[];
  imports: string[];
  dependencies: string[];
  typescript?: string; // Type definitions
}

export class ReactThreeFiberGenerator {
  private sceneBuilder: ThreeSceneBuilder;
  private components: Map<string, string> = new Map();
  private hooks: Map<string, string> = new Map();

  constructor(sceneBuilder?: ThreeSceneBuilder, _shaderEditor?: ShaderEditor) {
    this.sceneBuilder = sceneBuilder || new ThreeSceneBuilder();
  }

  /**
   * Generate complete R3F component from scene
   */
  generateComponent(sceneId: string, config: R3FComponentConfig): GeneratedR3FCode {
    const scene = this.sceneBuilder.getScene(sceneId);
    if (!scene) {
      throw new Error(`Scene with id ${sceneId} not found`);
    }

    const imports = this.generateImports(config);
    const hooks = config.includeAnimations ? this.generateCustomHooks(scene, config) : [];
    const component = this.generateComponentCode(scene, config);
    const dependencies = this.generateDependencies(config);
    const typescript = config.typescript ? this.generateTypeDefinitions(scene, config) : undefined;

    return {
      component,
      hooks,
      imports,
      dependencies,
      typescript,
    };
  }

  /**
   * Generate custom React hook for shader
   */
  generateShaderHook(shader: ShaderDefinition, hookName: string): string {
    const uniforms = Array.from(shader.uniforms.entries());
    
    let code = `/**\n * Custom hook for ${shader.name} shader\n */\n`;
    code += `export function ${hookName}() {\n`;
    code += `  const meshRef = useRef<THREE.Mesh>(null);\n`;
    code += `  const [time, setTime] = useState(0);\n\n`;

    // Generate uniform states
    uniforms.forEach(([name, uniform]) => {
      const defaultValue = this.getUniformDefaultValue(uniform);
      code += `  const [${name}, set${this.capitalize(name)}] = useState(${defaultValue});\n`;
    });

    code += `\n  useFrame((state, delta) => {\n`;
    code += `    if (meshRef.current) {\n`;
    code += `      setTime((t) => t + delta);\n`;
    
    // Update uniforms
    uniforms.forEach(([name]) => {
      code += `      meshRef.current.material.uniforms.${name}.value = ${name};\n`;
    });
    
    code += `      meshRef.current.material.uniforms.time.value = time;\n`;
    code += `    }\n`;
    code += `  });\n\n`;

    code += `  return {\n`;
    code += `    meshRef,\n`;
    code += `    time,\n`;
    uniforms.forEach(([name]) => {
      code += `    ${name},\n`;
      code += `    set${this.capitalize(name)},\n`;
    });
    code += `  };\n`;
    code += `}\n`;

    return code;
  }

  /**
   * Generate animation hook (useFrame-based)
   */
  generateAnimationHook(config: R3FAnimationConfig): string {
    const hookName = `use${this.capitalize(config.target)}Animation`;
    
    let code = `/**\n * Animation hook for ${config.target}\n */\n`;
    code += `export function ${hookName}() {\n`;
    code += `  const ref = useRef<THREE.Object3D>(null);\n\n`;

    if (config.type === 'frame') {
      code += `  useFrame((state, delta) => {\n`;
      code += `    if (ref.current) {\n`;
      
      Object.entries(config.properties).forEach(([prop, value]) => {
        if (prop.includes('rotation')) {
          code += `      ref.current.${prop} += ${value} * delta;\n`;
        } else if (prop.includes('position')) {
          code += `      ref.current.${prop} = ${value};\n`;
        }
      });
      
      code += `    }\n`;
      code += `  });\n\n`;
    } else if (config.type === 'spring') {
      code += `  const springs = useSpring({\n`;
      Object.entries(config.properties).forEach(([prop, value]) => {
        code += `    ${prop}: ${JSON.stringify(value)},\n`;
      });
      code += `    config: { mass: 1, tension: 170, friction: 26 },\n`;
      code += `  });\n\n`;
    }

    code += `  return { ref${config.type === 'spring' ? ', springs' : ''} };\n`;
    code += `}\n`;

    return code;
  }

  /**
   * Generate model loader component
   */
  generateModelComponent(config: R3FModelConfig): string {
    const componentName = this.sanitizeName(config.path.split('/').pop()?.split('.')[0] || 'Model');
    
    let code = `/**\n * 3D Model Component: ${componentName}\n */\n`;
    code += `export function ${componentName}(props: JSX.IntrinsicElements['group']) {\n`;
    
    if (config.format === 'gltf' || config.format === 'glb') {
      code += `  const { scene, animations } = useGLTF('${config.path}');\n`;
      
      if (config.animations && config.animations.length > 0) {
        code += `  const { actions } = useAnimations(animations, scene);\n\n`;
        code += `  useEffect(() => {\n`;
        config.animations.forEach(anim => {
          code += `    actions['${anim}']?.play();\n`;
        });
        code += `  }, [actions]);\n\n`;
      }
    }

    code += `  return (\n`;
    code += `    <group {...props}>\n`;
    code += `      <primitive object={scene} `;
    
    if (config.castShadow) code += `castShadow `;
    if (config.receiveShadow) code += `receiveShadow `;
    
    code += `/>\n`;
    code += `    </group>\n`;
    code += `  );\n`;
    code += `}\n\n`;
    
    // Add preload
    code += `useGLTF.preload('${config.path}');\n`;

    return code;
  }

  /**
   * Generate post-processing component
   */
  generatePostProcessing(config: R3FPostProcessingConfig): string {
    let code = `/**\n * Post-processing Effects\n */\n`;
    code += `export function Effects() {\n`;
    code += `  return (\n`;
    code += `    <EffectComposer>\n`;

    config.effects.forEach(effect => {
      const effectName = this.capitalize(effect);
      const props = config.effectProps?.[effect] || {};
      const propsStr = Object.entries(props)
        .map(([key, value]) => `${key}={${JSON.stringify(value)}}`)
        .join(' ');
      
      code += `      <${effectName} ${propsStr} />\n`;
    });

    code += `    </EffectComposer>\n`;
    code += `  );\n`;
    code += `}\n`;

    return code;
  }

  /**
   * Generate instanced mesh component (for optimization)
   */
  generateInstancedMesh(count: number, geometry: string, material: string): string {
    let code = `/**\n * Instanced Mesh (${count} instances)\n */\n`;
    code += `export function InstancedObjects() {\n`;
    code += `  const ref = useRef<THREE.InstancedMesh>(null);\n`;
    code += `  const dummy = useMemo(() => new THREE.Object3D(), []);\n\n`;

    code += `  useEffect(() => {\n`;
    code += `    if (ref.current) {\n`;
    code += `      for (let i = 0; i < ${count}; i++) {\n`;
    code += `        dummy.position.set(\n`;
    code += `          (Math.random() - 0.5) * 10,\n`;
    code += `          (Math.random() - 0.5) * 10,\n`;
    code += `          (Math.random() - 0.5) * 10\n`;
    code += `        );\n`;
    code += `        dummy.rotation.set(\n`;
    code += `          Math.random() * Math.PI,\n`;
    code += `          Math.random() * Math.PI,\n`;
    code += `          Math.random() * Math.PI\n`;
    code += `        );\n`;
    code += `        dummy.updateMatrix();\n`;
    code += `        ref.current.setMatrixAt(i, dummy.matrix);\n`;
    code += `      }\n`;
    code += `      ref.current.instanceMatrix.needsUpdate = true;\n`;
    code += `    }\n`;
    code += `  }, [dummy]);\n\n`;

    code += `  return (\n`;
    code += `    <instancedMesh ref={ref} args={[undefined, undefined, ${count}]}>\n`;
    code += `      <${geometry} />\n`;
    code += `      <${material} />\n`;
    code += `    </instancedMesh>\n`;
    code += `  );\n`;
    code += `}\n`;

    return code;
  }

  /**
   * Generate shader material component
   */
  generateShaderMaterial(shader: ShaderDefinition): string {
    const componentName = `${this.sanitizeName(shader.name)}Material`;
    
    let code = `/**\n * Shader Material: ${shader.name}\n */\n`;
    code += `export function ${componentName}() {\n`;
    code += `  const shaderRef = useRef<THREE.ShaderMaterial>(null);\n\n`;

    code += `  const uniforms = useMemo(() => ({\n`;
    
    shader.uniforms.forEach((uniform, name) => {
      const value = this.getUniformThreeValue(uniform);
      code += `    ${name}: { value: ${value} },\n`;
    });
    code += `    time: { value: 0 },\n`;
    code += `  }), []);\n\n`;

    code += `  useFrame((state) => {\n`;
    code += `    if (shaderRef.current) {\n`;
    code += `      shaderRef.current.uniforms.time.value = state.clock.elapsedTime;\n`;
    code += `    }\n`;
    code += `  });\n\n`;

    code += `  return (\n`;
    code += `    <shaderMaterial\n`;
    code += `      ref={shaderRef}\n`;
    code += `      uniforms={uniforms}\n`;
    code += `      vertexShader={vertexShader}\n`;
    code += `      fragmentShader={fragmentShader}\n`;
    code += `    />\n`;
    code += `  );\n`;
    code += `}\n\n`;

    // Add shader code
    code += `const vertexShader = \`\n${shader.vertexShader}\n\`;\n\n`;
    code += `const fragmentShader = \`\n${shader.fragmentShader}\n\`;\n`;

    return code;
  }

  // ==================== Private Methods ====================

  private generateImports(config: R3FComponentConfig): string[] {
    const imports = [
      "import { Canvas, useFrame, useThree } from '@react-three/fiber';",
      "import { useRef, useState, useEffect, useMemo } from 'react';",
      "import * as THREE from 'three';",
    ];

    if (config.includeControls) {
      imports.push("import { OrbitControls, PerspectiveCamera } from '@react-three/drei';");
    }

    if (config.includeAnimations) {
      imports.push("import { useSpring, animated } from '@react-spring/three';");
    }

    if (config.includePostProcessing) {
      imports.push("import { EffectComposer, Bloom, SSAO, DepthOfField } from '@react-three/postprocessing';");
    }

    if (config.includeHelpers) {
      imports.push("import { Stats, Grid, GizmoHelper } from '@react-three/drei';");
    }

    return imports;
  }

  private generateComponentCode(scene: Scene, config: R3FComponentConfig): string {
    const componentName = config.name || this.sanitizeName(scene.name);
    
    let code = config.typescript 
      ? `export function ${componentName}(): JSX.Element {\n`
      : `export function ${componentName}() {\n`;

    // Generate scene content using ThreeSceneBuilder
    const baseCode = this.sceneBuilder.generateReactThreeFiberCode(scene.id);
    
    // Extract the Canvas content
    const canvasStart = baseCode.indexOf('<Canvas>');
    const canvasEnd = baseCode.indexOf('</Canvas>') + 9;
    
    if (canvasStart !== -1 && canvasEnd !== -1) {
      let canvasContent = baseCode.substring(canvasStart, canvasEnd);
      
      // Add post-processing if enabled
      if (config.includePostProcessing) {
        canvasContent = canvasContent.replace('</Canvas>', '      <Effects />\n    </Canvas>');
      }
      
      // Add helpers if enabled
      if (config.includeHelpers) {
        canvasContent = canvasContent.replace('</Canvas>', '      <Stats />\n      <Grid />\n    </Canvas>');
      }
      
      code += `  return (\n    ${canvasContent}\n  );\n`;
    } else {
      code += `  return (\n    <Canvas>\n      {/* Scene content */}\n    </Canvas>\n  );\n`;
    }
    
    code += `}\n`;

    return code;
  }

  private generateCustomHooks(_scene: Scene, config: R3FComponentConfig): string[] {
    const hooks: string[] = [];

    // Generate animation hook
    if (config.includeAnimations) {
      hooks.push(this.generateAnimationHook({
        type: 'frame',
        target: 'rotation',
        properties: { 'rotation.y': 0.01 },
      }));
    }

    return hooks;
  }

  private generateDependencies(config: R3FComponentConfig): string[] {
    const deps = [
      '@react-three/fiber',
      '@react-three/drei',
      'three',
    ];

    if (config.includeAnimations) {
      deps.push('@react-spring/three');
    }

    if (config.includePostProcessing) {
      deps.push('@react-three/postprocessing');
    }

    return deps;
  }

  private generateTypeDefinitions(_scene: Scene, config: R3FComponentConfig): string {
    let code = `// Type definitions\n`;
    code += `export interface ${config.name}Props {\n`;
    code += `  className?: string;\n`;
    code += `  style?: React.CSSProperties;\n`;
    
    if (config.includeControls) {
      code += `  enableControls?: boolean;\n`;
    }
    
    if (config.includeAnimations) {
      code += `  animationSpeed?: number;\n`;
    }
    
    code += `}\n`;

    return code;
  }

  private getUniformDefaultValue(uniform: any): string {
    switch (uniform.type) {
      case 'float':
      case 'int':
        return String(uniform.value || 0);
      case 'bool':
        return String(uniform.value || false);
      case 'vec2':
        return `new THREE.Vector2(${uniform.value?.x || 0}, ${uniform.value?.y || 0})`;
      case 'vec3':
        return `new THREE.Vector3(${uniform.value?.x || 0}, ${uniform.value?.y || 0}, ${uniform.value?.z || 0})`;
      case 'color':
        return `new THREE.Color(${uniform.value?.r || 0}, ${uniform.value?.g || 0}, ${uniform.value?.b || 0})`;
      default:
        return 'null';
    }
  }

  private getUniformThreeValue(uniform: any): string {
    const value = this.getUniformDefaultValue(uniform);
    return value.startsWith('new THREE.') ? value : `${value}`;
  }

  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  private sanitizeName(name: string): string {
    const cleaned = name
      .replace(/[^a-zA-Z0-9]/g, '')
      .replace(/^[0-9]/, '_$&')
      || 'Component';
    
    // Capitalize first letter
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  /**
   * Get all generated components
   */
  getComponents(): Map<string, string> {
    return this.components;
  }

  /**
   * Get all generated hooks
   */
  getHooks(): Map<string, string> {
    return this.hooks;
  }

  /**
   * Clear all generated code
   */
  clear(): void {
    this.components.clear();
    this.hooks.clear();
  }
}
