/**
 * @file WebGLCanvas.test.ts
 * @description Unit tests for WebGLCanvas (Infinite Canvas)
 */

import { describe, it, expect } from 'vitest';
import { WebGLCanvas } from './WebGLCanvas';

describe('WebGLCanvas', () => {
  it('should export WebGLCanvas class', () => {
    expect(WebGLCanvas).toBeDefined();
    expect(typeof WebGLCanvas).toBe('function');
  });

  it('should be a constructor function', () => {
    expect(WebGLCanvas.prototype).toBeDefined();
    expect(WebGLCanvas.prototype.constructor).toBe(WebGLCanvas);
  });

  it('should have dispose method', () => {
    expect(WebGLCanvas.prototype.dispose).toBeDefined();
    expect(typeof WebGLCanvas.prototype.dispose).toBe('function');
  });
});
