/**
 * @file index.ts
 * @description Artemis Canvas package exports
 */

// Konva Canvas
export { KonvaCanvas, default } from './KonvaCanvas';
export type { KonvaCanvasProps, CanvasConfig, ViewportState } from './KonvaCanvas';

// WebGL Canvas
export { WebGLCanvas } from './WebGLCanvas';
export { WebGLCanvasReact } from './WebGLCanvasReact';
export type { WebGLCanvasReactProps } from './WebGLCanvasReact';

// Types
export type {
  WebGLCanvasConfig,
  Chunk,
  ChunkCoordinate,
  ViewportBounds,
  GLSLShader,
  ShaderUniform,
  WorkerMessage,
  WorkerMessageType,
} from './types/webgl';

// Utils
export { ChunkManager } from './utils/ChunkManager';
export { WorkerPool } from './utils/WorkerPool';
