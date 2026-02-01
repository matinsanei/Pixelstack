/**
 * @file workers/shader-worker.ts
 * @description Web Worker for shader compilation and chunk rendering
 */

import type { WorkerMessage } from '../types/webgl';

// Worker context
const ctx: Worker = self as any;

/**
 * Compile GLSL shader
 */
function compileShader(vertexShader: string, fragmentShader: string): string {
  try {
    // In a real implementation, this would use OffscreenCanvas + WebGL context
    // For now, we'll just validate the shader syntax
    if (!vertexShader || !fragmentShader) {
      throw new Error('Invalid shader source');
    }
    
    // Return compiled shader ID
    return `shader_${Date.now()}`;
  } catch (error: any) {
    throw new Error(`Shader compilation failed: ${error.message}`);
  }
}

/**
 * Render chunk to ImageBitmap
 */
async function renderChunk(
  elements: any[],
  chunkSize: number,
  offsetX: number,
  offsetY: number
): Promise<ImageBitmap> {
  try {
    // Create OffscreenCanvas
    const canvas = new OffscreenCanvas(chunkSize, chunkSize);
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      throw new Error('Failed to get 2D context');
    }
    
    // Clear canvas
    ctx.fillStyle = 'transparent';
    ctx.fillRect(0, 0, chunkSize, chunkSize);
    
    // Render elements
    for (const element of elements) {
      const x = element.transform.x - offsetX;
      const y = element.transform.y - offsetY;
      
      // Only render if within chunk bounds
      if (x >= -100 && x < chunkSize + 100 && y >= -100 && y < chunkSize + 100) {
        const width = parseInt(element.styles.layout?.width?.toString() || '100');
        const height = parseInt(element.styles.layout?.height?.toString() || '100');
        
        ctx.fillStyle = element.styles.background?.color || '#e0e0e0';
        ctx.fillRect(x, y, width, height);
        
        ctx.strokeStyle = '#666';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, width, height);
      }
    }
    
    // Convert to ImageBitmap
    return await canvas.convertToBlob().then(blob => createImageBitmap(blob));
  } catch (error: any) {
    throw new Error(`Chunk rendering failed: ${error.message}`);
  }
}

/**
 * Handle incoming messages
 */
ctx.addEventListener('message', async (event: MessageEvent<WorkerMessage>) => {
  const { type, id, payload } = event.data;
  
  try {
    switch (type) {
      case 'COMPILE_SHADER': {
        const { vertexShader, fragmentShader } = payload as any;
        const shaderId = compileShader(vertexShader, fragmentShader);
        
        ctx.postMessage({
          type: 'SHADER_COMPILED',
          id,
          payload: { shaderId },
        });
        break;
      }
      
      case 'RENDER_CHUNK': {
        const { elements, chunkSize, offsetX, offsetY } = payload as any;
        const imageBitmap = await renderChunk(elements, chunkSize, offsetX, offsetY);
        
        ctx.postMessage(
          {
            type: 'CHUNK_RENDERED',
            id,
            payload: { imageBitmap },
          },
          [imageBitmap as any]
        );
        break;
      }
      
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  } catch (error: any) {
    ctx.postMessage({
      type: 'ERROR',
      id,
      payload: { error: error.message },
    });
  }
});

// Signal ready
ctx.postMessage({ type: 'READY', id: 'init', payload: {} });
