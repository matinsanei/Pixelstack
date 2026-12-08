/**
 * @file WebGLCanvas.ts
 * @description Infinite canvas with chunked WebGL rendering
 * @requirements
 * - Three.js for WebGL
 * - Chunked rendering (1000x1000 tiles)
 * - OffscreenCanvas + Web Workers
 * - Shader support (GLSL nodes)
 * - Export to <canvas> + getContext('webgl')
 * - Fallback to Konva if WebGL not supported
 */

// @ts-expect-error - three.js types not available
import * as THREE from 'three';
import { ChunkManager } from './utils/ChunkManager';
import { WorkerPool } from './utils/WorkerPool';
import { useStore } from 'artemis-core/src/store';
import { eventBus, EventType } from 'artemis-core/src/events';
import type {
  WebGLCanvasConfig,
  ViewportBounds,
  Chunk,
  GLSLShader,
} from './types/webgl';

/**
 * Default WebGL canvas configuration
 */
const DEFAULT_CONFIG: WebGLCanvasConfig = {
  chunkSize: 1000,
  maxLoadedChunks: 100,
  workerPoolSize: 4,
  enableShaders: true,
  antialias: true,
  backgroundColor: '#1a1a1a',
  gridColor: 'rgba(255, 255, 255, 0.1)',
  gridSize: 50,
};

/**
 * WebGL Infinite Canvas
 */
export class WebGLCanvas {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private config: WebGLCanvasConfig;
  
  // Chunk management
  private chunkManager: ChunkManager;
  private workerPool: WorkerPool | null = null;
  
  // Viewport state
  private viewport: ViewportBounds = {
    minX: -1000,
    maxX: 1000,
    minY: -1000,
    maxY: 1000,
  };
  
  // Interaction state
  private isPanning = false;
  private lastMousePos = { x: 0, y: 0 };
  private zoom = 1;
  
  // Grid
  private gridMesh: THREE.LineSegments | null = null;
  
  // Shaders
  private shaders: Map<string, GLSLShader> = new Map();
  
  // Animation
  private animationFrameId: number | null = null;
  
  /**
   * Constructor
   */
  constructor(container: HTMLElement, config: Partial<WebGLCanvasConfig> = {}) {
    this.container = container;
    this.config = { ...DEFAULT_CONFIG, ...config };
    
    // Check WebGL support
    if (!this.isWebGLSupported()) {
      throw new Error('WebGL not supported. Please use KonvaCanvas as fallback.');
    }
    
    // Create canvas
    this.canvas = document.createElement('canvas');
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.container.appendChild(this.canvas);
    
    // Initialize Three.js
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.config.antialias,
      alpha: true,
    });
    this.renderer.setClearColor(this.config.backgroundColor);
    
    this.scene = new THREE.Scene();
    
    this.camera = new THREE.OrthographicCamera(
      -1000, 1000,  // left, right
      1000, -1000,  // top, bottom
      0.1, 10000    // near, far
    );
    this.camera.position.z = 1000;
    
    // Initialize chunk manager
    this.chunkManager = new ChunkManager(
      this.config.chunkSize,
      this.config.maxLoadedChunks
    );
    
    // Initialize worker pool if OffscreenCanvas is supported
    if (this.isOffscreenCanvasSupported()) {
      this.initializeWorkerPool();
    }
    
    // Setup event listeners
    this.setupEventListeners();
    
    // Create grid
    this.createGrid();
    
    // Start render loop
    this.startRenderLoop();
    
    // Initial resize
    this.handleResize();
  }
  
  /**
   * Check WebGL support
   */
  private isWebGLSupported(): boolean {
    try {
      const canvas = document.createElement('canvas');
      return !!(
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl')
      );
    } catch (e) {
      return false;
    }
  }
  
  /**
   * Check OffscreenCanvas support
   */
  private isOffscreenCanvasSupported(): boolean {
    return typeof OffscreenCanvas !== 'undefined';
  }
  
  /**
   * Initialize worker pool
   */
  private initializeWorkerPool(): void {
    try {
      // In production, this should be a bundled worker URL
      const workerUrl = new URL('./workers/shader-worker.ts', import.meta.url);
      this.workerPool = new WorkerPool(workerUrl.toString(), this.config.workerPoolSize);
    } catch (error) {
      console.warn('Failed to initialize worker pool:', error);
    }
  }
  
  /**
   * Setup event listeners
   */
  private setupEventListeners(): void {
    // Mouse events
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('wheel', this.handleWheel);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    
    // Resize
    window.addEventListener('resize', this.handleResize);
    
    // Store events
    eventBus.on(EventType.ELEMENT_ADDED, this.handleElementsChanged);
    eventBus.on(EventType.ELEMENT_UPDATED, this.handleElementsChanged);
    eventBus.on(EventType.ELEMENT_DELETED, this.handleElementsChanged);
  }
  
  /**
   * Handle mouse down
   */
  private handleMouseDown = (e: MouseEvent): void => {
    if (e.button === 2 || (e.button === 0 && e.ctrlKey)) {
      this.isPanning = true;
      this.lastMousePos = { x: e.clientX, y: e.clientY };
    }
  };
  
  /**
   * Handle mouse move
   */
  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.isPanning) return;
    
    const dx = e.clientX - this.lastMousePos.x;
    const dy = e.clientY - this.lastMousePos.y;
    
    this.camera.position.x -= dx / this.zoom;
    this.camera.position.y += dy / this.zoom;
    
    this.lastMousePos = { x: e.clientX, y: e.clientY };
    this.updateViewport();
  };
  
  /**
   * Handle mouse up
   */
  private handleMouseUp = (): void => {
    this.isPanning = false;
  };
  
  /**
   * Handle wheel for zoom
   */
  private handleWheel = (e: WheelEvent): void => {
    if (!e.ctrlKey && !e.metaKey) return;
    
    e.preventDefault();
    
    const zoomSpeed = 0.1;
    const delta = e.deltaY > 0 ? -zoomSpeed : zoomSpeed;
    const newZoom = Math.max(0.1, Math.min(5, this.zoom + delta));
    
    // Zoom towards mouse position
    const rect = this.canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    const worldBefore = this.screenToWorld(mouseX, mouseY);
    this.zoom = newZoom;
    this.camera.zoom = this.zoom;
    this.camera.updateProjectionMatrix();
    const worldAfter = this.screenToWorld(mouseX, mouseY);
    
    this.camera.position.x += worldBefore.x - worldAfter.x;
    this.camera.position.y += worldBefore.y - worldAfter.y;
    
    this.updateViewport();
    
    eventBus.emit(EventType.CANVAS_ZOOM, { zoom: this.zoom, deltaZoom: delta });
  };
  
  /**
   * Handle resize
   */
  private handleResize = (): void => {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    
    this.renderer.setSize(width, height);
    
    const aspect = width / height;
    const frustumSize = 2000;
    
    this.camera.left = -frustumSize * aspect / 2;
    this.camera.right = frustumSize * aspect / 2;
    this.camera.top = frustumSize / 2;
    this.camera.bottom = -frustumSize / 2;
    this.camera.updateProjectionMatrix();
    
    this.updateViewport();
  };
  
  /**
   * Screen to world coordinates
   */
  private screenToWorld(x: number, y: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const ndcX = ((x / rect.width) * 2) - 1;
    const ndcY = -((y / rect.height) * 2) + 1;
    
    const vector = new THREE.Vector3(ndcX, ndcY, 0);
    vector.unproject(this.camera);
    
    return { x: vector.x, y: vector.y };
  }
  
  /**
   * Update viewport bounds
   */
  private updateViewport(): void {
    const topLeft = this.screenToWorld(0, 0);
    const bottomRight = this.screenToWorld(
      this.canvas.width,
      this.canvas.height
    );
    
    this.viewport = {
      minX: topLeft.x,
      maxX: bottomRight.x,
      minY: topLeft.y,
      maxY: bottomRight.y,
    };
    
    // Update visible chunks
    this.updateChunks();
  }
  
  /**
   * Update chunks
   */
  private updateChunks(): void {
    const elements = useStore.getState().elements;
    this.chunkManager.assignElements(elements);
    
    const visibleChunks = this.chunkManager.getVisibleChunks(this.viewport);
    
    // Render dirty chunks
    for (const chunk of visibleChunks) {
      if (chunk.isDirty && !chunk.isLoaded) {
        this.renderChunk(chunk);
      }
    }
    
    // Unload distant chunks
    this.chunkManager.unloadDistantChunks(this.viewport);
  }
  
  /**
   * Render chunk
   */
  private async renderChunk(chunk: Chunk): Promise<void> {
    const bounds = this.chunkManager.getChunkBounds(chunk.coordinate);
    
    // Use worker if available
    if (this.workerPool) {
      try {
        const result = await this.workerPool.execute({
          type: 'RENDER_CHUNK' as any,
          id: chunk.id,
          timestamp: Date.now(),
          payload: {
            chunkId: chunk.id,
            coordinate: chunk.coordinate,
            viewportBounds: bounds,
            elements: chunk.elements,
            chunkSize: this.config.chunkSize,
            offsetX: bounds.minX,
            offsetY: bounds.minY,
          },
        });
        
        // Create texture from ImageBitmap
        const texture = new THREE.CanvasTexture(result.imageBitmap);
        this.createChunkMesh(chunk, texture, bounds);
      } catch (error) {
        console.error('Worker rendering failed:', error);
        this.renderChunkFallback(chunk, bounds);
      }
    } else {
      this.renderChunkFallback(chunk, bounds);
    }
    
    chunk.isLoaded = true;
    chunk.isDirty = false;
  }
  
  /**
   * Fallback chunk rendering (main thread)
   */
  private renderChunkFallback(chunk: Chunk, bounds: ViewportBounds): void {
    const canvas = document.createElement('canvas');
    canvas.width = this.config.chunkSize;
    canvas.height = this.config.chunkSize;
    const ctx = canvas.getContext('2d');
    
    if (!ctx) return;
    
    // Render elements
    for (const element of chunk.elements) {
      const x = element.transform.x - bounds.minX;
      const y = element.transform.y - bounds.minY;
      
      const width = parseInt(element.styles.layout?.width?.toString() || '100');
      const height = parseInt(element.styles.layout?.height?.toString() || '100');
      
      ctx.fillStyle = element.styles.background?.color || '#e0e0e0';
      ctx.fillRect(x, y, width, height);
      
      ctx.strokeStyle = '#666';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, width, height);
    }
    
    const texture = new THREE.CanvasTexture(canvas);
    this.createChunkMesh(chunk, texture, bounds);
  }
  
  /**
   * Create chunk mesh
   */
  private createChunkMesh(
    chunk: Chunk,
    texture: THREE.Texture,
    bounds: ViewportBounds
  ): void {
    // Remove old mesh
    if (chunk.mesh) {
      this.scene.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
      chunk.mesh.material.dispose();
    }
    
    // Create new mesh
    const geometry = new THREE.PlaneGeometry(
      this.config.chunkSize,
      this.config.chunkSize
    );
    
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
    });
    
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(
      bounds.minX + this.config.chunkSize / 2,
      bounds.minY + this.config.chunkSize / 2,
      0
    );
    
    this.scene.add(mesh);
    chunk.mesh = mesh;
    chunk.texture = texture;
  }
  
  /**
   * Create grid
   */
  private createGrid(): void {
    const gridSize = this.config.gridSize;
    const gridExtent = 10000;
    const geometry = new THREE.BufferGeometry();
    const vertices: number[] = [];
    
    // Vertical lines
    for (let x = -gridExtent; x <= gridExtent; x += gridSize) {
      vertices.push(x, -gridExtent, 0);
      vertices.push(x, gridExtent, 0);
    }
    
    // Horizontal lines
    for (let y = -gridExtent; y <= gridExtent; y += gridSize) {
      vertices.push(-gridExtent, y, 0);
      vertices.push(gridExtent, y, 0);
    }
    
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(vertices, 3)
    );
    
    const material = new THREE.LineBasicMaterial({
      color: this.config.gridColor,
      transparent: true,
    });
    
    this.gridMesh = new THREE.LineSegments(geometry, material);
    this.gridMesh.position.z = -10;
    this.scene.add(this.gridMesh);
  }
  
  /**
   * Handle elements changed
   */
  private handleElementsChanged = (): void => {
    this.updateChunks();
  };
  
  /**
   * Start render loop
   */
  private startRenderLoop(): void {
    const render = () => {
      this.renderer.render(this.scene, this.camera);
      this.animationFrameId = requestAnimationFrame(render);
    };
    render();
  }
  
  /**
   * Stop render loop
   */
  private stopRenderLoop(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }
  
  /**
   * Export to data URL
   */
  exportToDataURL(type: string = 'image/png', quality: number = 1.0): string {
    return this.canvas.toDataURL(type, quality);
  }
  
  /**
   * Export to blob
   */
  async exportToBlob(
    type: string = 'image/png',
    quality: number = 1.0
  ): Promise<Blob | null> {
    return new Promise((resolve) => {
      this.canvas.toBlob((blob) => resolve(blob), type, quality);
    });
  }
  
  /**
   * Get WebGL context
   */
  getWebGLContext(): WebGLRenderingContext | null {
    return this.renderer.getContext() as WebGLRenderingContext;
  }
  
  /**
   * Add custom shader
   */
  addShader(shader: GLSLShader): void {
    this.shaders.set(shader.id, shader);
    
    // Compile shader via worker if available
    if (this.workerPool && this.config.enableShaders) {
      this.workerPool.execute({
        type: 'COMPILE_SHADER' as any,
        id: `shader_${shader.id}`,
        timestamp: Date.now(),
        payload: {
          shaderId: shader.id,
          vertexShader: shader.vertexShader,
          fragmentShader: shader.fragmentShader,
          uniforms: shader.uniforms,
        },
      });
    }
  }
  
  /**
   * Dispose resources
   */
  dispose(): void {
    this.stopRenderLoop();
    
    // Remove event listeners
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('resize', this.handleResize);
    
    eventBus.off(EventType.ELEMENT_ADDED, this.handleElementsChanged);
    eventBus.off(EventType.ELEMENT_UPDATED, this.handleElementsChanged);
    eventBus.off(EventType.ELEMENT_DELETED, this.handleElementsChanged);
    
    // Dispose chunks
    this.chunkManager.clear();
    
    // Dispose grid
    if (this.gridMesh) {
      this.gridMesh.geometry.dispose();
      (this.gridMesh.material as THREE.Material).dispose();
    }
    
    // Dispose renderer
    this.renderer.dispose();
    
    // Terminate workers
    if (this.workerPool) {
      this.workerPool.terminate();
    }
    
    // Remove canvas
    this.container.removeChild(this.canvas);
  }
}

export default WebGLCanvas;
