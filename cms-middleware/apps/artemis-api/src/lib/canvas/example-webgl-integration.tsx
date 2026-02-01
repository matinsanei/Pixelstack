/**
 * @file example-webgl-integration.tsx
 * @description Example of integrating WebGL infinite canvas
 */

import React from 'react';
import { WebGLCanvasReact } from './WebGLCanvasReact';
import { useStore } from 'artemis-core/src/store';

/**
 * Example WebGL infinite canvas integration
 */
export const InfiniteCanvasEditor: React.FC = () => {
  const deleteElement = useStore((state) => state.deleteElement);
  const selectedElementIds = useStore((state) => state.selectedElementIds);
  
  /**
   * Handle keyboard shortcuts
   */
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Delete selected elements
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementIds.length > 0) {
        e.preventDefault();
        selectedElementIds.forEach((id) => deleteElement(id));
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedElementIds, deleteElement]);
  
  return (
    <div className="flex-1 h-full bg-gray-900">
      <WebGLCanvasReact
        config={{
          chunkSize: 1000,
          maxLoadedChunks: 100,
          workerPoolSize: 4,
          enableShaders: true,
          antialias: true,
          backgroundColor: '#1a1a1a',
          gridColor: 'rgba(255, 255, 255, 0.1)',
          gridSize: 50,
        }}
        className="w-full h-full"
        fallbackToKonva={true}
        konvaFallbackProps={{
          config: {
            width: 1920,
            height: 1080,
            backgroundColor: '#ffffff',
            gridSize: 10,
            majorGridSize: 100,
          },
        }}
      />
    </div>
  );
};

/**
 * Example of using WebGL canvas directly (non-React)
 */
export function createWebGLCanvasExample() {
  const container = document.getElementById('canvas-container');
  if (!container) {
    throw new Error('Container not found');
  }
  
  // Import WebGLCanvas class
  import('./WebGLCanvas').then(({ WebGLCanvas }) => {
    const canvas = new WebGLCanvas(container, {
      chunkSize: 1000,
      maxLoadedChunks: 100,
      workerPoolSize: 4,
      enableShaders: true,
      antialias: true,
      backgroundColor: '#1a1a1a',
      gridColor: 'rgba(255, 255, 255, 0.1)',
      gridSize: 50,
    });
    
    // Export to image
    const exportButton = document.getElementById('export-btn');
    exportButton?.addEventListener('click', async () => {
      const blob = await canvas.exportToBlob('image/png', 1.0);
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'canvas.png';
        a.click();
        URL.revokeObjectURL(url);
      }
    });
    
    // Add custom shader
    const addShaderButton = document.getElementById('shader-btn');
    addShaderButton?.addEventListener('click', () => {
      canvas.addShader({
        id: 'custom_shader_1',
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float time;
          varying vec2 vUv;
          void main() {
            vec3 color = vec3(vUv.x, vUv.y, abs(sin(time)));
            gl_FragColor = vec4(color, 1.0);
          }
        `,
        uniforms: [
          { name: 'time', type: 'float', value: 0.0 },
        ],
      });
    });
    
    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
      canvas.dispose();
    });
  });
}

export default InfiniteCanvasEditor;
