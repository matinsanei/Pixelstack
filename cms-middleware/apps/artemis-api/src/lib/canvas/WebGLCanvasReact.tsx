/**
 * @file WebGLCanvasReact.tsx
 * @description React wrapper for WebGL infinite canvas
 */

import React, { useRef, useEffect } from 'react';
import { WebGLCanvas } from './WebGLCanvas';
import { KonvaCanvas } from './KonvaCanvas';
import type { WebGLCanvasConfig } from './types/webgl';
import type { KonvaCanvasProps } from './KonvaCanvas';

/**
 * Props for WebGLCanvasReact
 */
export interface WebGLCanvasReactProps {
  config?: Partial<WebGLCanvasConfig>;
  className?: string;
  fallbackToKonva?: boolean;
  konvaFallbackProps?: KonvaCanvasProps;
}

/**
 * React wrapper for WebGL infinite canvas with Konva fallback
 */
export const WebGLCanvasReact: React.FC<WebGLCanvasReactProps> = ({
  config = {},
  className = '',
  fallbackToKonva = true,
  konvaFallbackProps = {},
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<WebGLCanvas | null>(null);
  const [useWebGL, setUseWebGL] = React.useState(true);
  
  /**
   * Initialize WebGL canvas
   */
  useEffect(() => {
    if (!containerRef.current) return undefined;
    
    // Try to create WebGL canvas
    try {
      canvasRef.current = new WebGLCanvas(containerRef.current, config);
      setUseWebGL(true);
    } catch (error) {
      console.warn('WebGL not supported, falling back to Konva:', error);
      setUseWebGL(false);
    }
    
    // Cleanup
    return () => {
      if (canvasRef.current) {
        canvasRef.current.dispose();
        canvasRef.current = null;
      }
    };
  }, []);
  
  /**
   * Update config when changed
   */
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;
    
    // Recreate canvas with new config
    canvasRef.current.dispose();
    canvasRef.current = new WebGLCanvas(containerRef.current, config);
  }, [config]);
  
  // Render Konva fallback if WebGL not supported
  if (!useWebGL && fallbackToKonva) {
    return <KonvaCanvas {...konvaFallbackProps} className={className} />;
  }
  
  // Render WebGL container
  return (
    <div
      ref={containerRef}
      className={`webgl-canvas-container ${className}`}
      style={{ width: '100%', height: '100%', overflow: 'hidden' }}
    />
  );
};

export default WebGLCanvasReact;
