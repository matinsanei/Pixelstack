/**
 * @file types/webgl.ts
 * @description Type definitions for WebGL canvas
 */

import type { AnyElement } from 'artemis-core/src/types';

/**
 * Chunk coordinate
 */
export interface ChunkCoordinate {
  x: number;
  y: number;
}

/**
 * Chunk data
 */
export interface Chunk {
  id: string;
  coordinate: ChunkCoordinate;
  elements: AnyElement[];
  isDirty: boolean;
  isLoaded: boolean;
  lastAccessed: number;
  mesh?: any; // Three.js Mesh
  texture?: any; // Three.js Texture
}

/**
 * Viewport bounds
 */
export interface ViewportBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * WebGL canvas configuration
 */
export interface WebGLCanvasConfig {
  chunkSize: number;
  maxLoadedChunks: number;
  workerPoolSize: number;
  enableShaders: boolean;
  antialias: boolean;
  backgroundColor: string;
  gridColor: string;
  gridSize: number;
}

/**
 * Worker message types
 */
export enum WorkerMessageType {
  COMPILE_SHADER = 'COMPILE_SHADER',
  RENDER_CHUNK = 'RENDER_CHUNK',
  SHADER_COMPILED = 'SHADER_COMPILED',
  CHUNK_RENDERED = 'CHUNK_RENDERED',
  ERROR = 'ERROR',
}

/**
 * Type-safe worker message payload map
 */
export type WorkerMessagePayload = {
  [WorkerMessageType.COMPILE_SHADER]: {
    shaderId: string;
    vertexShader: string;
    fragmentShader: string;
    uniforms: ShaderUniform[];
  };
  [WorkerMessageType.RENDER_CHUNK]: {
    chunkId: string;
    coordinate: ChunkCoordinate;
    elements: AnyElement[];
    viewportBounds: ViewportBounds;
    chunkSize: number;
    offsetX: number;
    offsetY: number;
  };
  [WorkerMessageType.SHADER_COMPILED]: {
    shaderId: string;
    success: boolean;
    compiledShader?: any;
    error?: string;
  };
  [WorkerMessageType.CHUNK_RENDERED]: {
    chunkId: string;
    imageData: ImageData | ArrayBuffer;
    renderTime: number;
  };
  [WorkerMessageType.ERROR]: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
};

/**
 * Type-safe worker message with generic payload
 */
export interface WorkerMessage<T extends WorkerMessageType = WorkerMessageType> {
  type: T;
  id: string;
  payload: WorkerMessagePayload[T];
  timestamp: number;
}

/**
 * Worker task interface
 */
export interface WorkerTask<T extends WorkerMessageType = WorkerMessageType> {
  id: string;
  message: WorkerMessage<T>;
  resolve: (result: WorkerMessage) => void;
  reject: (error: Error) => void;
  timeout?: number;
  createdAt: number;
}

/**
 * Worker pool statistics
 */
export interface WorkerPoolStats {
  totalWorkers: number;
  activeWorkers: number;
  idleWorkers: number;
  queuedTasks: number;
  completedTasks: number;
  failedTasks: number;
  averageTaskTime: number;
}

/**
 * Shader uniform
 */
export interface ShaderUniform {
  name: string;
  type: 'float' | 'vec2' | 'vec3' | 'vec4' | 'mat4' | 'sampler2D';
  value: any;
}

/**
 * GLSL shader
 */
export interface GLSLShader {
  id: string;
  vertexShader: string;
  fragmentShader: string;
  uniforms: ShaderUniform[];
}
