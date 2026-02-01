/**
 * @fileoverview Three.js Scene Builder
 * @description Visual scene graph editor for Three.js with material/lighting controls
 * 
 * Features:
 * - Visual scene graph hierarchy
 * - Material editor (Standard, Physical, Basic, Lambert, Phong, Toon, etc.)
 * - Lighting controls (Ambient, Directional, Point, Spot, Hemisphere)
 * - Camera management (Perspective, Orthographic)
 * - Transform controls (position, rotation, scale)
 * - GLTF import/export
 * - Animation support
 * - Code generation (React Three Fiber, vanilla Three.js)
 */

export type SceneObjectType = 
  | 'mesh'
  | 'light'
  | 'camera'
  | 'group'
  | 'empty';

export type GeometryType =
  | 'box'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'plane'
  | 'torus'
  | 'torusKnot'
  | 'dodecahedron'
  | 'icosahedron'
  | 'octahedron'
  | 'tetrahedron'
  | 'custom';

export type MaterialType =
  | 'standard'
  | 'physical'
  | 'basic'
  | 'lambert'
  | 'phong'
  | 'toon'
  | 'normal'
  | 'depth'
  | 'shader';

export type LightType =
  | 'ambient'
  | 'directional'
  | 'point'
  | 'spot'
  | 'hemisphere'
  | 'area';

export type CameraType =
  | 'perspective'
  | 'orthographic';

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Color {
  r: number; // 0-255
  g: number; // 0-255
  b: number; // 0-255;
}

export interface Transform {
  position: Vector3;
  rotation: Vector3; // در رادیان
  scale: Vector3;
}

export interface GeometryConfig {
  type: GeometryType;
  parameters: {
    // Box
    width?: number;
    height?: number;
    depth?: number;
    // Sphere
    radius?: number;
    widthSegments?: number;
    heightSegments?: number;
    // Cylinder
    radiusTop?: number;
    radiusBottom?: number;
    // Plane
    // Torus
    tube?: number;
    radialSegments?: number;
    tubularSegments?: number;
    // TorusKnot
    p?: number;
    q?: number;
  };
}

export interface MaterialConfig {
  type: MaterialType;
  properties: {
    color?: Color;
    emissive?: Color;
    opacity?: number;
    transparent?: boolean;
    metalness?: number; // Physical/Standard
    roughness?: number; // Physical/Standard
    wireframe?: boolean;
    flatShading?: boolean;
    side?: 'front' | 'back' | 'double';
    // Texture maps
    map?: string; // texture URL
    normalMap?: string;
    roughnessMap?: string;
    metalnessMap?: string;
    aoMap?: string;
    emissiveMap?: string;
  };
}

export interface LightConfig {
  type: LightType;
  properties: {
    color?: Color;
    intensity?: number;
    // Directional, Point, Spot
    castShadow?: boolean;
    // Directional
    target?: Vector3;
    // Point, Spot
    distance?: number;
    decay?: number;
    // Spot
    angle?: number;
    penumbra?: number;
    // Hemisphere
    groundColor?: Color;
  };
}

export interface CameraConfig {
  type: CameraType;
  properties: {
    // Perspective
    fov?: number;
    aspect?: number;
    near?: number;
    far?: number;
    // Orthographic
    left?: number;
    right?: number;
    top?: number;
    bottom?: number;
  };
}

export interface SceneObject {
  id: string;
  name: string;
  type: SceneObjectType;
  visible: boolean;
  transform: Transform;
  parent: string | null; // parent ID
  children: string[]; // child IDs
  // برای mesh
  geometry?: GeometryConfig;
  material?: MaterialConfig;
  // برای light
  light?: LightConfig;
  // برای camera
  camera?: CameraConfig;
  // Custom properties
  userData?: Record<string, any>;
}

export interface Scene {
  id: string;
  name: string;
  objects: Map<string, SceneObject>;
  activeCamera: string | null;
  background: Color;
  fog?: {
    type: 'linear' | 'exponential';
    color: Color;
    near?: number;
    far?: number;
    density?: number;
  };
  environment?: string; // HDR environment map URL
}

export interface CameraPath {
  id: string;
  name: string;
  keyframes: Array<{
    time: number; // milliseconds
    position: Vector3;
    target: Vector3;
    fov?: number;
  }>;
  duration: number;
  loop: boolean;
}

export interface GeneratedThreeJsCode {
  vanilla: string; // Vanilla Three.js code
  reactThreeFiber: string; // React Three Fiber JSX
  imports: string[];
}

export class ThreeSceneBuilder {
  private scenes: Map<string, Scene> = new Map();
  private cameraPaths: Map<string, CameraPath> = new Map();

  /**
   * ایجاد scene جدید
   */
  createScene(name: string): Scene {
    const scene: Scene = {
      id: this.generateId(),
      name,
      objects: new Map(),
      activeCamera: null,
      background: { r: 0, g: 0, b: 0 },
    };

    this.scenes.set(scene.id, scene);
    return scene;
  }

  /**
   * دریافت scene
   */
  getScene(id: string): Scene | undefined {
    return this.scenes.get(id);
  }

  /**
   * به‌روزرسانی scene
   */
  updateScene(id: string, updates: Partial<Scene>): Scene {
    const scene = this.scenes.get(id);
    if (!scene) {
      throw new Error(`Scene with id ${id} not found`);
    }

    Object.assign(scene, updates);
    return scene;
  }

  /**
   * حذف scene
   */
  deleteScene(id: string): boolean {
    return this.scenes.delete(id);
  }

  /**
   * اضافه کردن object به scene
   */
  addObject(sceneId: string, object: Omit<SceneObject, 'id' | 'children'>): SceneObject {
    const scene = this.scenes.get(sceneId);
    if (!scene) {
      throw new Error(`Scene with id ${sceneId} not found`);
    }

    const newObject: SceneObject = {
      ...object,
      id: this.generateId(),
      children: [],
    };

    // اگر parent داره، به children پدر اضافه کن
    if (newObject.parent) {
      const parent = scene.objects.get(newObject.parent);
      if (parent) {
        parent.children.push(newObject.id);
      }
    }

    scene.objects.set(newObject.id, newObject);
    return newObject;
  }

  /**
   * به‌روزرسانی object
   */
  updateObject(sceneId: string, objectId: string, updates: Partial<SceneObject>): SceneObject {
    const scene = this.scenes.get(sceneId);
    if (!scene) {
      throw new Error(`Scene with id ${sceneId} not found`);
    }

    const object = scene.objects.get(objectId);
    if (!object) {
      throw new Error(`Object with id ${objectId} not found`);
    }

    // اگر parent تغییر کرده
    if (updates.parent !== undefined && updates.parent !== object.parent) {
      // از parent قبلی حذف کن
      if (object.parent) {
        const oldParent = scene.objects.get(object.parent);
        if (oldParent) {
          oldParent.children = oldParent.children.filter(id => id !== objectId);
        }
      }

      // به parent جدید اضافه کن
      if (updates.parent) {
        const newParent = scene.objects.get(updates.parent);
        if (newParent) {
          newParent.children.push(objectId);
        }
      }
    }

    Object.assign(object, updates);
    return object;
  }

  /**
   * حذف object
   */
  deleteObject(sceneId: string, objectId: string): boolean {
    const scene = this.scenes.get(sceneId);
    if (!scene) {
      throw new Error(`Scene with id ${sceneId} not found`);
    }

    const object = scene.objects.get(objectId);
    if (!object) {
      return false;
    }

    // حذف از parent
    if (object.parent) {
      const parent = scene.objects.get(object.parent);
      if (parent) {
        parent.children = parent.children.filter(id => id !== objectId);
      }
    }

    // حذف children (به صورت بازگشتی)
    object.children.forEach(childId => {
      this.deleteObject(sceneId, childId);
    });

    return scene.objects.delete(objectId);
  }

  /**
   * ایجاد mesh
   */
  createMesh(
    sceneId: string,
    name: string,
    geometry: GeometryConfig,
    material: MaterialConfig,
    transform?: Partial<Transform>
  ): SceneObject {
    return this.addObject(sceneId, {
      name,
      type: 'mesh',
      visible: true,
      transform: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        ...transform,
      },
      parent: null,
      geometry,
      material,
    });
  }

  /**
   * ایجاد light
   */
  createLight(
    sceneId: string,
    name: string,
    lightConfig: LightConfig,
    transform?: Partial<Transform>
  ): SceneObject {
    return this.addObject(sceneId, {
      name,
      type: 'light',
      visible: true,
      transform: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        ...transform,
      },
      parent: null,
      light: lightConfig,
    });
  }

  /**
   * ایجاد camera
   */
  createCamera(
    sceneId: string,
    name: string,
    cameraConfig: CameraConfig,
    transform?: Partial<Transform>
  ): SceneObject {
    const camera = this.addObject(sceneId, {
      name,
      type: 'camera',
      visible: true,
      transform: {
        position: { x: 0, y: 0, z: 5 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        ...transform,
      },
      parent: null,
      camera: cameraConfig,
    });

    // اگر active camera نداریم، این رو فعال کن
    const scene = this.scenes.get(sceneId);
    if (scene && !scene.activeCamera) {
      scene.activeCamera = camera.id;
    }

    return camera;
  }

  /**
   * دریافت scene hierarchy
   */
  getSceneHierarchy(sceneId: string): SceneObject[] {
    const scene = this.scenes.get(sceneId);
    if (!scene) {
      throw new Error(`Scene with id ${sceneId} not found`);
    }

    // پیدا کردن root objects (بدون parent)
    const roots: SceneObject[] = [];
    scene.objects.forEach(obj => {
      if (!obj.parent) {
        roots.push(obj);
      }
    });

    return roots;
  }

  /**
   * دریافت children یک object
   */
  getChildren(sceneId: string, objectId: string): SceneObject[] {
    const scene = this.scenes.get(sceneId);
    if (!scene) {
      throw new Error(`Scene with id ${sceneId} not found`);
    }

    const object = scene.objects.get(objectId);
    if (!object) {
      throw new Error(`Object with id ${objectId} not found`);
    }

    return object.children
      .map(id => scene.objects.get(id))
      .filter(obj => obj !== undefined) as SceneObject[];
  }

  /**
   * ایجاد camera path
   */
  createCameraPath(name: string, duration: number = 5000): CameraPath {
    const path: CameraPath = {
      id: this.generateId(),
      name,
      keyframes: [],
      duration,
      loop: false,
    };

    this.cameraPaths.set(path.id, path);
    return path;
  }

  /**
   * اضافه کردن keyframe به camera path
   */
  addCameraKeyframe(
    pathId: string,
    time: number,
    position: Vector3,
    target: Vector3,
    fov?: number
  ): CameraPath {
    const path = this.cameraPaths.get(pathId);
    if (!path) {
      throw new Error(`Camera path with id ${pathId} not found`);
    }

    path.keyframes.push({ time, position, target, fov });
    path.keyframes.sort((a, b) => a.time - b.time);

    return path;
  }

  /**
   * تولید کد vanilla Three.js
   */
  generateVanillaCode(sceneId: string): string {
    const scene = this.scenes.get(sceneId);
    if (!scene) {
      throw new Error(`Scene with id ${sceneId} not found`);
    }

    let code = `// Three.js Scene: ${scene.name}\n`;
    code += `import * as THREE from 'three';\n\n`;
    code += `// Create scene\n`;
    code += `const scene = new THREE.Scene();\n`;
    code += `scene.background = new THREE.Color(${this.colorToHex(scene.background)});\n\n`;

    // Fog
    if (scene.fog) {
      if (scene.fog.type === 'linear') {
        code += `scene.fog = new THREE.Fog(${this.colorToHex(scene.fog.color)}, ${scene.fog.near}, ${scene.fog.far});\n\n`;
      } else {
        code += `scene.fog = new THREE.FogExp2(${this.colorToHex(scene.fog.color)}, ${scene.fog.density});\n\n`;
      }
    }

    // Cameras
    const cameras = Array.from(scene.objects.values()).filter(obj => obj.type === 'camera');
    cameras.forEach(cam => {
      code += this.generateCameraCode(cam);
    });

    // Lights
    const lights = Array.from(scene.objects.values()).filter(obj => obj.type === 'light');
    lights.forEach(light => {
      code += this.generateLightCode(light);
    });

    // Meshes
    const meshes = Array.from(scene.objects.values()).filter(obj => obj.type === 'mesh');
    meshes.forEach(mesh => {
      code += this.generateMeshCode(mesh);
    });

    // Renderer setup
    code += `\n// Renderer\n`;
    code += `const renderer = new THREE.WebGLRenderer({ antialias: true });\n`;
    code += `renderer.setSize(window.innerWidth, window.innerHeight);\n`;
    code += `renderer.shadowMap.enabled = true;\n`;
    code += `document.body.appendChild(renderer.domElement);\n\n`;

    // Animation loop
    code += `// Animation loop\n`;
    code += `function animate() {\n`;
    code += `  requestAnimationFrame(animate);\n`;
    code += `  renderer.render(scene, camera);\n`;
    code += `}\n`;
    code += `animate();\n`;

    return code;
  }

  /**
   * تولید کد React Three Fiber
   */
  generateReactThreeFiberCode(sceneId: string): string {
    const scene = this.scenes.get(sceneId);
    if (!scene) {
      throw new Error(`Scene with id ${sceneId} not found`);
    }

    let code = `// React Three Fiber Scene: ${scene.name}\n`;
    code += `import { Canvas } from '@react-three/fiber';\n`;
    code += `import { OrbitControls } from '@react-three/drei';\n\n`;
    code += `export default function Scene() {\n`;
    code += `  return (\n`;
    code += `    <Canvas>\n`;
    
    // Background
    code += `      <color attach="background" args={[${this.colorToRGB(scene.background)}]} />\n`;

    // Fog
    if (scene.fog) {
      if (scene.fog.type === 'linear') {
        code += `      <fog attach="fog" args={[${this.colorToHex(scene.fog.color)}, ${scene.fog.near}, ${scene.fog.far}]} />\n`;
      } else {
        code += `      <fogExp2 attach="fog" args={[${this.colorToHex(scene.fog.color)}, ${scene.fog.density}]} />\n`;
      }
    }

    code += `\n`;

    // Lights
    const lights = Array.from(scene.objects.values()).filter(obj => obj.type === 'light');
    lights.forEach(light => {
      code += this.generateR3FLightCode(light);
    });

    // Meshes
    const meshes = Array.from(scene.objects.values()).filter(obj => obj.type === 'mesh');
    meshes.forEach(mesh => {
      code += this.generateR3FMeshCode(mesh);
    });

    code += `\n      <OrbitControls />\n`;
    code += `    </Canvas>\n`;
    code += `  );\n`;
    code += `}\n`;

    return code;
  }

  /**
   * تولید کد کامل
   */
  generateFullCode(sceneId: string): GeneratedThreeJsCode {
    const vanilla = this.generateVanillaCode(sceneId);
    const reactThreeFiber = this.generateReactThreeFiberCode(sceneId);

    const imports = [
      'three',
      '@react-three/fiber',
      '@react-three/drei',
    ];

    return {
      vanilla,
      reactThreeFiber,
      imports,
    };
  }

  /**
   * Export scene به JSON
   */
  exportScene(sceneId: string): string {
    const scene = this.scenes.get(sceneId);
    if (!scene) {
      throw new Error(`Scene with id ${sceneId} not found`);
    }

    // تبدیل Map به array
    const sceneData = {
      ...scene,
      objects: Array.from(scene.objects.entries()).map(([objId, obj]) => ({
        ...obj,
        id: objId,
      })),
    };

    return JSON.stringify(sceneData, null, 2);
  }

  /**
   * Import scene از JSON
   */
  importScene(json: string): Scene {
    const data = JSON.parse(json);
    
    const scene: Scene = {
      id: this.generateId(),
      name: data.name,
      objects: new Map(),
      activeCamera: data.activeCamera,
      background: data.background,
      fog: data.fog,
      environment: data.environment,
    };

    // بازگردانی objects
    data.objects.forEach((obj: any) => {
      scene.objects.set(obj.id, obj);
    });

    this.scenes.set(scene.id, scene);
    return scene;
  }

  // ==================== Private Methods ====================

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private colorToHex(color: Color): string {
    const r = color.r.toString(16).padStart(2, '0');
    const g = color.g.toString(16).padStart(2, '0');
    const b = color.b.toString(16).padStart(2, '0');
    return `'#${r}${g}${b}'`;
  }

  private colorToRGB(color: Color): string {
    return `${color.r / 255}, ${color.g / 255}, ${color.b / 255}`;
  }

  private generateCameraCode(camera: SceneObject): string {
    if (!camera.camera) return '';

    let code = `// Camera: ${camera.name}\n`;
    
    if (camera.camera.type === 'perspective') {
      const { fov = 75, aspect = 1.77, near = 0.1, far = 1000 } = camera.camera.properties;
      code += `const camera = new THREE.PerspectiveCamera(${fov}, ${aspect}, ${near}, ${far});\n`;
    } else {
      const { left = -10, right = 10, top = 10, bottom = -10, near = 0.1, far = 1000 } = camera.camera.properties;
      code += `const camera = new THREE.OrthographicCamera(${left}, ${right}, ${top}, ${bottom}, ${near}, ${far});\n`;
    }

    code += `camera.position.set(${camera.transform.position.x}, ${camera.transform.position.y}, ${camera.transform.position.z});\n\n`;
    return code;
  }

  private generateLightCode(light: SceneObject): string {
    if (!light.light) return '';

    let code = `// Light: ${light.name}\n`;
    const { type, properties } = light.light;
    const color = properties.color || { r: 255, g: 255, b: 255 };
    const intensity = properties.intensity || 1;

    switch (type) {
      case 'ambient':
        code += `const ${this.sanitizeName(light.name)} = new THREE.AmbientLight(${this.colorToHex(color)}, ${intensity});\n`;
        break;
      case 'directional':
        code += `const ${this.sanitizeName(light.name)} = new THREE.DirectionalLight(${this.colorToHex(color)}, ${intensity});\n`;
        code += `${this.sanitizeName(light.name)}.position.set(${light.transform.position.x}, ${light.transform.position.y}, ${light.transform.position.z});\n`;
        if (properties.castShadow) {
          code += `${this.sanitizeName(light.name)}.castShadow = true;\n`;
        }
        break;
      case 'point':
        code += `const ${this.sanitizeName(light.name)} = new THREE.PointLight(${this.colorToHex(color)}, ${intensity}, ${properties.distance || 0}, ${properties.decay || 2});\n`;
        code += `${this.sanitizeName(light.name)}.position.set(${light.transform.position.x}, ${light.transform.position.y}, ${light.transform.position.z});\n`;
        break;
      case 'spot':
        code += `const ${this.sanitizeName(light.name)} = new THREE.SpotLight(${this.colorToHex(color)}, ${intensity}, ${properties.distance || 0}, ${properties.angle || Math.PI / 3}, ${properties.penumbra || 0}, ${properties.decay || 2});\n`;
        code += `${this.sanitizeName(light.name)}.position.set(${light.transform.position.x}, ${light.transform.position.y}, ${light.transform.position.z});\n`;
        break;
      case 'hemisphere':
        const groundColor = properties.groundColor || { r: 68, g: 68, b: 68 };
        code += `const ${this.sanitizeName(light.name)} = new THREE.HemisphereLight(${this.colorToHex(color)}, ${this.colorToHex(groundColor)}, ${intensity});\n`;
        break;
    }

    code += `scene.add(${this.sanitizeName(light.name)});\n\n`;
    return code;
  }

  private generateMeshCode(mesh: SceneObject): string {
    if (!mesh.geometry || !mesh.material) return '';

    let code = `// Mesh: ${mesh.name}\n`;
    
    // Geometry
    code += this.generateGeometryCode(mesh.name, mesh.geometry);
    
    // Material
    code += this.generateMaterialCode(mesh.name, mesh.material);
    
    // Mesh
    code += `const ${this.sanitizeName(mesh.name)} = new THREE.Mesh(${this.sanitizeName(mesh.name)}Geometry, ${this.sanitizeName(mesh.name)}Material);\n`;
    code += `${this.sanitizeName(mesh.name)}.position.set(${mesh.transform.position.x}, ${mesh.transform.position.y}, ${mesh.transform.position.z});\n`;
    code += `${this.sanitizeName(mesh.name)}.rotation.set(${mesh.transform.rotation.x}, ${mesh.transform.rotation.y}, ${mesh.transform.rotation.z});\n`;
    code += `${this.sanitizeName(mesh.name)}.scale.set(${mesh.transform.scale.x}, ${mesh.transform.scale.y}, ${mesh.transform.scale.z});\n`;
    code += `scene.add(${this.sanitizeName(mesh.name)});\n\n`;
    
    return code;
  }

  private generateGeometryCode(name: string, geometry: GeometryConfig): string {
    let code = '';
    const p = geometry.parameters;

    switch (geometry.type) {
      case 'box':
        code = `const ${this.sanitizeName(name)}Geometry = new THREE.BoxGeometry(${p.width || 1}, ${p.height || 1}, ${p.depth || 1});\n`;
        break;
      case 'sphere':
        code = `const ${this.sanitizeName(name)}Geometry = new THREE.SphereGeometry(${p.radius || 1}, ${p.widthSegments || 32}, ${p.heightSegments || 16});\n`;
        break;
      case 'cylinder':
        code = `const ${this.sanitizeName(name)}Geometry = new THREE.CylinderGeometry(${p.radiusTop || 1}, ${p.radiusBottom || 1}, ${p.height || 1}, ${p.radialSegments || 32});\n`;
        break;
      case 'cone':
        code = `const ${this.sanitizeName(name)}Geometry = new THREE.ConeGeometry(${p.radius || 1}, ${p.height || 1}, ${p.radialSegments || 32});\n`;
        break;
      case 'plane':
        code = `const ${this.sanitizeName(name)}Geometry = new THREE.PlaneGeometry(${p.width || 1}, ${p.height || 1});\n`;
        break;
      case 'torus':
        code = `const ${this.sanitizeName(name)}Geometry = new THREE.TorusGeometry(${p.radius || 1}, ${p.tube || 0.4}, ${p.radialSegments || 16}, ${p.tubularSegments || 100});\n`;
        break;
      case 'torusKnot':
        code = `const ${this.sanitizeName(name)}Geometry = new THREE.TorusKnotGeometry(${p.radius || 1}, ${p.tube || 0.4}, ${p.tubularSegments || 64}, ${p.radialSegments || 8}, ${p.p || 2}, ${p.q || 3});\n`;
        break;
      default:
        code = `const ${this.sanitizeName(name)}Geometry = new THREE.BoxGeometry(1, 1, 1);\n`;
    }

    return code;
  }

  private generateMaterialCode(name: string, material: MaterialConfig): string {
    let code = '';
    const p = material.properties;
    const color = p.color || { r: 255, g: 255, b: 255 };

    const options: string[] = [];
    options.push(`color: ${this.colorToHex(color)}`);
    
    if (p.opacity !== undefined) options.push(`opacity: ${p.opacity}`);
    if (p.transparent) options.push(`transparent: true`);
    if (p.metalness !== undefined) options.push(`metalness: ${p.metalness}`);
    if (p.roughness !== undefined) options.push(`roughness: ${p.roughness}`);
    if (p.wireframe) options.push(`wireframe: true`);
    if (p.flatShading) options.push(`flatShading: true`);
    if (p.side) options.push(`side: THREE.${p.side === 'double' ? 'DoubleSide' : p.side === 'back' ? 'BackSide' : 'FrontSide'}`);

    switch (material.type) {
      case 'standard':
        code = `const ${this.sanitizeName(name)}Material = new THREE.MeshStandardMaterial({ ${options.join(', ')} });\n`;
        break;
      case 'physical':
        code = `const ${this.sanitizeName(name)}Material = new THREE.MeshPhysicalMaterial({ ${options.join(', ')} });\n`;
        break;
      case 'basic':
        code = `const ${this.sanitizeName(name)}Material = new THREE.MeshBasicMaterial({ ${options.join(', ')} });\n`;
        break;
      case 'lambert':
        code = `const ${this.sanitizeName(name)}Material = new THREE.MeshLambertMaterial({ ${options.join(', ')} });\n`;
        break;
      case 'phong':
        code = `const ${this.sanitizeName(name)}Material = new THREE.MeshPhongMaterial({ ${options.join(', ')} });\n`;
        break;
      case 'toon':
        code = `const ${this.sanitizeName(name)}Material = new THREE.MeshToonMaterial({ ${options.join(', ')} });\n`;
        break;
      default:
        code = `const ${this.sanitizeName(name)}Material = new THREE.MeshStandardMaterial({ ${options.join(', ')} });\n`;
    }

    return code;
  }

  private generateR3FLightCode(light: SceneObject): string {
    if (!light.light) return '';

    const { type, properties } = light.light;
    const pos = light.transform.position;
    const color = properties.color || { r: 255, g: 255, b: 255 };
    const intensity = properties.intensity || 1;

    let code = '';

    switch (type) {
      case 'ambient':
        code = `      <ambientLight intensity={${intensity}} color={${this.colorToHex(color)}} />\n`;
        break;
      case 'directional':
        code = `      <directionalLight position={[${pos.x}, ${pos.y}, ${pos.z}]} intensity={${intensity}} color={${this.colorToHex(color)}} castShadow={${properties.castShadow || false}} />\n`;
        break;
      case 'point':
        code = `      <pointLight position={[${pos.x}, ${pos.y}, ${pos.z}]} intensity={${intensity}} color={${this.colorToHex(color)}} distance={${properties.distance || 0}} decay={${properties.decay || 2}} />\n`;
        break;
      case 'spot':
        code = `      <spotLight position={[${pos.x}, ${pos.y}, ${pos.z}]} intensity={${intensity}} color={${this.colorToHex(color)}} angle={${properties.angle || Math.PI / 3}} penumbra={${properties.penumbra || 0}} />\n`;
        break;
      case 'hemisphere':
        const groundColor = properties.groundColor || { r: 68, g: 68, b: 68 };
        code = `      <hemisphereLight intensity={${intensity}} color={${this.colorToHex(color)}} groundColor={${this.colorToHex(groundColor)}} />\n`;
        break;
    }

    return code;
  }

  private generateR3FMeshCode(mesh: SceneObject): string {
    if (!mesh.geometry || !mesh.material) return '';

    const pos = mesh.transform.position;
    const rot = mesh.transform.rotation;
    const scale = mesh.transform.scale;

    let code = `      <mesh position={[${pos.x}, ${pos.y}, ${pos.z}]} rotation={[${rot.x}, ${rot.y}, ${rot.z}]} scale={[${scale.x}, ${scale.y}, ${scale.z}]}>\n`;
    code += this.generateR3FGeometryCode(mesh.geometry);
    code += this.generateR3FMaterialCode(mesh.material);
    code += `      </mesh>\n`;

    return code;
  }

  private generateR3FGeometryCode(geometry: GeometryConfig): string {
    const p = geometry.parameters;
    let args = '';

    switch (geometry.type) {
      case 'box':
        args = `[${p.width || 1}, ${p.height || 1}, ${p.depth || 1}]`;
        return `        <boxGeometry args={${args}} />\n`;
      case 'sphere':
        args = `[${p.radius || 1}, ${p.widthSegments || 32}, ${p.heightSegments || 16}]`;
        return `        <sphereGeometry args={${args}} />\n`;
      case 'cylinder':
        args = `[${p.radiusTop || 1}, ${p.radiusBottom || 1}, ${p.height || 1}, ${p.radialSegments || 32}]`;
        return `        <cylinderGeometry args={${args}} />\n`;
      case 'cone':
        args = `[${p.radius || 1}, ${p.height || 1}, ${p.radialSegments || 32}]`;
        return `        <coneGeometry args={${args}} />\n`;
      case 'plane':
        args = `[${p.width || 1}, ${p.height || 1}]`;
        return `        <planeGeometry args={${args}} />\n`;
      case 'torus':
        args = `[${p.radius || 1}, ${p.tube || 0.4}, ${p.radialSegments || 16}, ${p.tubularSegments || 100}]`;
        return `        <torusGeometry args={${args}} />\n`;
      case 'torusKnot':
        args = `[${p.radius || 1}, ${p.tube || 0.4}, ${p.tubularSegments || 64}, ${p.radialSegments || 8}, ${p.p || 2}, ${p.q || 3}]`;
        return `        <torusKnotGeometry args={${args}} />\n`;
      default:
        return `        <boxGeometry args={[1, 1, 1]} />\n`;
    }
  }

  private generateR3FMaterialCode(material: MaterialConfig): string {
    const p = material.properties;
    const color = p.color || { r: 255, g: 255, b: 255 };

    const props: string[] = [];
    props.push(`color={${this.colorToHex(color)}}`);
    
    if (p.opacity !== undefined) props.push(`opacity={${p.opacity}}`);
    if (p.transparent) props.push(`transparent`);
    if (p.metalness !== undefined) props.push(`metalness={${p.metalness}}`);
    if (p.roughness !== undefined) props.push(`roughness={${p.roughness}}`);
    if (p.wireframe) props.push(`wireframe`);
    if (p.flatShading) props.push(`flatShading`);

    const matType = material.type === 'standard' ? 'meshStandardMaterial' :
                    material.type === 'physical' ? 'meshPhysicalMaterial' :
                    material.type === 'basic' ? 'meshBasicMaterial' :
                    material.type === 'lambert' ? 'meshLambertMaterial' :
                    material.type === 'phong' ? 'meshPhongMaterial' :
                    material.type === 'toon' ? 'meshToonMaterial' :
                    'meshStandardMaterial';

    return `        <${matType} ${props.join(' ')} />\n`;
  }

  private sanitizeName(name: string): string {
    return name.replace(/[^a-zA-Z0-9]/g, '_').replace(/^[0-9]/, '_$&');
  }
}
