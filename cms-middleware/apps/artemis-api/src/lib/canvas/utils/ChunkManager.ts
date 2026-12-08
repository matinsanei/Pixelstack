/**
 * @file utils/ChunkManager.ts
 * @description Manages chunk loading/unloading for infinite canvas
 */

import type { Chunk, ChunkCoordinate, ViewportBounds } from '../types/webgl';
import type { AnyElement } from 'artemis-core/src/types';

/**
 * Chunk manager for infinite canvas
 */
export class ChunkManager {
  private chunks: Map<string, Chunk> = new Map();
  private chunkSize: number;
  private maxLoadedChunks: number;
  
  constructor(chunkSize: number = 1000, maxLoadedChunks: number = 100) {
    this.chunkSize = chunkSize;
    this.maxLoadedChunks = maxLoadedChunks;
  }
  
  /**
   * Get chunk ID from coordinate
   */
  static getChunkId(coord: ChunkCoordinate): string {
    return `${coord.x}_${coord.y}`;
  }
  
  /**
   * Get chunk coordinate from world position
   */
  getChunkCoordinate(x: number, y: number): ChunkCoordinate {
    return {
      x: Math.floor(x / this.chunkSize),
      y: Math.floor(y / this.chunkSize),
    };
  }
  
  /**
   * Get chunk by coordinate
   */
  getChunk(coord: ChunkCoordinate): Chunk | undefined {
    const id = ChunkManager.getChunkId(coord);
    return this.chunks.get(id);
  }
  
  /**
   * Create new chunk
   */
  createChunk(coord: ChunkCoordinate): Chunk {
    const id = ChunkManager.getChunkId(coord);
    const chunk: Chunk = {
      id,
      coordinate: coord,
      elements: [],
      isDirty: true,
      isLoaded: false,
      lastAccessed: Date.now(),
    };
    
    this.chunks.set(id, chunk);
    return chunk;
  }
  
  /**
   * Get or create chunk
   */
  getOrCreateChunk(coord: ChunkCoordinate): Chunk {
    let chunk = this.getChunk(coord);
    if (!chunk) {
      chunk = this.createChunk(coord);
    }
    chunk.lastAccessed = Date.now();
    return chunk;
  }
  
  /**
   * Get visible chunks in viewport
   */
  getVisibleChunks(viewport: ViewportBounds): Chunk[] {
    const minChunk = this.getChunkCoordinate(viewport.minX, viewport.minY);
    const maxChunk = this.getChunkCoordinate(viewport.maxX, viewport.maxY);
    
    const visibleChunks: Chunk[] = [];
    
    for (let x = minChunk.x; x <= maxChunk.x; x++) {
      for (let y = minChunk.y; y <= maxChunk.y; y++) {
        const chunk = this.getOrCreateChunk({ x, y });
        visibleChunks.push(chunk);
      }
    }
    
    return visibleChunks;
  }
  
  /**
   * Assign elements to chunks
   */
  assignElements(elements: Record<string, AnyElement>): void {
    // Clear all chunk elements
    for (const chunk of this.chunks.values()) {
      chunk.elements = [];
      chunk.isDirty = true;
    }
    
    // Assign each element to its chunk(s)
    for (const element of Object.values(elements)) {
      const minChunk = this.getChunkCoordinate(
        element.transform.x,
        element.transform.y
      );
      
      const width = parseInt(element.styles.layout?.width?.toString() || '100');
      const height = parseInt(element.styles.layout?.height?.toString() || '100');
      
      const maxChunk = this.getChunkCoordinate(
        element.transform.x + width,
        element.transform.y + height
      );
      
      // Add element to all chunks it intersects
      for (let x = minChunk.x; x <= maxChunk.x; x++) {
        for (let y = minChunk.y; y <= maxChunk.y; y++) {
          const chunk = this.getOrCreateChunk({ x, y });
          chunk.elements.push(element);
          chunk.isDirty = true;
        }
      }
    }
  }
  
  /**
   * Unload chunks outside viewport
   */
  unloadDistantChunks(viewport: ViewportBounds): void {
    if (this.chunks.size <= this.maxLoadedChunks) {
      return;
    }
    
    const visibleChunks = this.getVisibleChunks(viewport);
    const visibleIds = new Set(visibleChunks.map(c => c.id));
    
    // Sort chunks by last accessed time
    const sortedChunks = Array.from(this.chunks.values())
      .filter(chunk => !visibleIds.has(chunk.id))
      .sort((a, b) => a.lastAccessed - b.lastAccessed);
    
    // Unload oldest chunks
    const chunksToUnload = sortedChunks.slice(
      0,
      this.chunks.size - this.maxLoadedChunks
    );
    
    for (const chunk of chunksToUnload) {
      // Dispose Three.js resources
      if (chunk.mesh) {
        chunk.mesh.geometry?.dispose();
        chunk.mesh.material?.dispose();
      }
      if (chunk.texture) {
        chunk.texture.dispose();
      }
      
      this.chunks.delete(chunk.id);
    }
  }
  
  /**
   * Mark chunk as dirty
   */
  markDirty(coord: ChunkCoordinate): void {
    const chunk = this.getChunk(coord);
    if (chunk) {
      chunk.isDirty = true;
    }
  }
  
  /**
   * Get all chunks
   */
  getAllChunks(): Chunk[] {
    return Array.from(this.chunks.values());
  }
  
  /**
   * Clear all chunks
   */
  clear(): void {
    for (const chunk of this.chunks.values()) {
      if (chunk.mesh) {
        chunk.mesh.geometry?.dispose();
        chunk.mesh.material?.dispose();
      }
      if (chunk.texture) {
        chunk.texture.dispose();
      }
    }
    this.chunks.clear();
  }
  
  /**
   * Get chunk bounds in world coordinates
   */
  getChunkBounds(coord: ChunkCoordinate): ViewportBounds {
    return {
      minX: coord.x * this.chunkSize,
      maxX: (coord.x + 1) * this.chunkSize,
      minY: coord.y * this.chunkSize,
      maxY: (coord.y + 1) * this.chunkSize,
    };
  }
}
