/**
 * Shader System Types
 * Core type definitions for Artemis Shader System
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

// ============================================================================
// Socket Types (Data flow between nodes)
// ============================================================================

export type SocketType = 
  | 'float'      // Single float value
  | 'vec2'       // 2D vector
  | 'vec3'       // 3D vector (RGB color or XYZ position)
  | 'vec4'       // 4D vector (RGBA color)
  | 'sampler2D'  // Texture
  | 'mat3'       // 3x3 matrix
  | 'mat4';      // 4x4 matrix

export interface Socket {
  id: string;
  name: string;
  type: SocketType;
  value?: any; // Default value
  connected?: boolean;
}

// ============================================================================
// Shader Node System
// ============================================================================

export type NodeCategory =
  | 'input'      // Input nodes (Texture, Color, Float, etc.)
  | 'math'       // Math operations (Add, Multiply, Sin, etc.)
  | 'vector'     // Vector operations (Combine, Split, Dot, etc.)
  | 'texture'    // Texture operations (Sample, UV, Noise)
  | 'color'      // Color operations (HSV, Hue Shift, etc.)
  | 'output';    // Output node (Fragment Color)

export interface ShaderNode {
  id: string;
  type: string; // Node type identifier (e.g., 'math-add', 'texture-sample')
  name: string;
  category: NodeCategory;
  
  // Visual position in editor
  position: {
    x: number;
    y: number;
  };
  
  // Sockets
  inputs: Socket[];
  outputs: Socket[];
  
  // Node-specific properties
  properties: Record<string, any>;
  
  // GLSL code generation
  glslFunction?: string; // Custom GLSL function if needed
}

// ============================================================================
// Connection System
// ============================================================================

export interface Connection {
  id: string;
  
  // Source (output socket)
  from: {
    nodeId: string;
    socketId: string;
  };
  
  // Target (input socket)
  to: {
    nodeId: string;
    socketId: string;
  };
}

// ============================================================================
// Shader Graph
// ============================================================================

export interface ShaderGraph {
  id: string;
  name: string;
  description?: string;
  
  // Nodes and connections
  nodes: ShaderNode[];
  connections: Connection[];
  
  // Metadata
  createdAt: number;
  updatedAt: number;
  
  // Compiled output
  compiledGLSL?: {
    vertex: string;
    fragment: string;
    uniforms: ShaderUniform[];
  };
}

// ============================================================================
// Shader Uniforms (External inputs to shader)
// ============================================================================

export interface ShaderUniform {
  name: string;
  type: SocketType;
  value: any;
  
  // UI generation hints
  min?: number;
  max?: number;
  step?: number;
  displayName?: string;
  description?: string;
}

// ============================================================================
// Node Templates (Predefined node types)
// ============================================================================

export interface NodeTemplate {
  type: string;
  name: string;
  category: NodeCategory;
  description: string;
  icon?: string;
  color?: string;
  
  // Socket definitions
  inputs: Omit<Socket, 'id' | 'connected'>[];
  outputs: Omit<Socket, 'id' | 'connected'>[];
  
  // Default properties
  defaultProperties?: Record<string, any>;
  
  // GLSL code generation function
  generateGLSL: (node: ShaderNode, inputs: Record<string, string>) => string;
}

// ============================================================================
// Shader Library (Pre-built shaders)
// ============================================================================

export type ShaderCategory =
  | 'distortion'
  | 'color'
  | 'blur'
  | '3d'
  | 'post-processing'
  | 'noise'
  | 'pattern'
  | 'transition'
  | 'effect';

export interface ShaderPreset {
  id: string;
  name: string;
  category: ShaderCategory;
  description: string;
  thumbnail?: string; // Base64 or URL
  
  // Shader code
  vertexShader: string;
  fragmentShader: string;
  
  // Uniforms
  uniforms: ShaderUniform[];
  
  // Tags for search
  tags: string[];
  
  // Metadata
  author?: string;
  createdAt: number;
}

// ============================================================================
// WebGL Context
// ============================================================================

export interface WebGLContextConfig {
  canvas: HTMLCanvasElement;
  contextAttributes?: WebGLContextAttributes;
  extensions?: string[]; // Extensions to enable
}

export interface WebGLResources {
  gl: WebGLRenderingContext | WebGL2RenderingContext;
  programs: Map<string, WebGLProgram>;
  textures: Map<string, WebGLTexture>;
  framebuffers: Map<string, WebGLFramebuffer>;
}

// ============================================================================
// Shader Compilation
// ============================================================================

export interface CompilationResult {
  success: boolean;
  vertexShader?: string;
  fragmentShader?: string;
  uniforms?: ShaderUniform[];
  errors?: CompilationError[];
}

export interface CompilationError {
  type: 'error' | 'warning';
  message: string;
  nodeId?: string;
  line?: number;
}

// ============================================================================
// Shader Engine State
// ============================================================================

export interface ShaderEngineState {
  // Graphs
  graphs: Map<string, ShaderGraph>;
  activeGraph: string | null;
  
  // Node templates
  nodeTemplates: Map<string, NodeTemplate>;
  
  // Shader library
  shaderPresets: Map<string, ShaderPreset>;
  
  // WebGL resources
  webglContext: WebGLResources | null;
  
  // Performance
  performance: {
    fps: number;
    compileTime: number;
    drawCalls: number;
  };
}

// ============================================================================
// Editor State
// ============================================================================

export interface EditorState {
  // Selection
  selectedNodes: string[];
  selectedConnections: string[];
  
  // Viewport
  zoom: number;
  pan: { x: number; y: number };
  
  // UI state
  showGrid: boolean;
  showMinimap: boolean;
  snapToGrid: boolean;
  gridSize: number;
}

// ============================================================================
// Export Types
// ============================================================================

export type ExportFormat = 'glsl' | 'json' | 'preset';

export interface ExportOptions {
  format: ExportFormat;
  includeComments?: boolean;
  minify?: boolean;
}
