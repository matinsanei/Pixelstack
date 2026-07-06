/**
 * WebGL Context Manager
 * Manages WebGL contexts, shader programs, textures, and framebuffers
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { WebGLContextConfig, WebGLResources } from './types';

export class WebGLContextManager {
  private gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  private programs: Map<string, WebGLProgram> = new Map();
  private textures: Map<string, WebGLTexture> = new Map();
  private framebuffers: Map<string, WebGLFramebuffer> = new Map();
  private canvas: HTMLCanvasElement | null = null;

  /**
   * Create and initialize WebGL context
   */
  createContext(config: WebGLContextConfig): boolean {
    this.canvas = config.canvas;

    // Try WebGL2 first, fallback to WebGL1
    const gl = config.canvas.getContext('webgl2', config.contextAttributes) ||
               config.canvas.getContext('webgl', config.contextAttributes) ||
               config.canvas.getContext('experimental-webgl', config.contextAttributes);

    if (!gl) {
      console.error('❌ WebGL not supported');
      return false;
    }

    this.gl = gl as WebGLRenderingContext;

    // Enable extensions
    if (config.extensions) {
      config.extensions.forEach(ext => {
        const extension = this.gl!.getExtension(ext);
        if (!extension) {
          console.warn(`⚠️ Extension ${ext} not available`);
        }
      });
    }

    console.log('✅ WebGL context created:', this.gl instanceof WebGL2RenderingContext ? 'WebGL2' : 'WebGL1');
    return true;
  }

  /**
   * Compile a shader (vertex or fragment)
   */
  private compileShader(source: string, type: number): WebGLShader | null {
    if (!this.gl) return null;

    const shader = this.gl.createShader(type);
    if (!shader) return null;

    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);

    // Check compilation status
    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      const error = this.gl.getShaderInfoLog(shader);
      console.error('❌ Shader compilation failed:', error);
      console.error('Source:', source);
      this.gl.deleteShader(shader);
      return null;
    }

    return shader;
  }

  /**
   * Create and link a shader program
   */
  createProgram(id: string, vertexSource: string, fragmentSource: string): WebGLProgram | null {
    if (!this.gl) {
      console.error('❌ WebGL context not initialized');
      return null;
    }

    // Check if program already exists
    if (this.programs.has(id)) {
      console.warn(`⚠️ Program ${id} already exists, returning cached version`);
      return this.programs.get(id)!;
    }

    // Compile shaders
    const vertexShader = this.compileShader(vertexSource, this.gl.VERTEX_SHADER);
    const fragmentShader = this.compileShader(fragmentSource, this.gl.FRAGMENT_SHADER);

    if (!vertexShader || !fragmentShader) {
      return null;
    }

    // Create program
    const program = this.gl.createProgram();
    if (!program) return null;

    this.gl.attachShader(program, vertexShader);
    this.gl.attachShader(program, fragmentShader);
    this.gl.linkProgram(program);

    // Check link status
    if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
      const error = this.gl.getProgramInfoLog(program);
      console.error('❌ Program linking failed:', error);
      this.gl.deleteProgram(program);
      this.gl.deleteShader(vertexShader);
      this.gl.deleteShader(fragmentShader);
      return null;
    }

    // Clean up shaders (no longer needed after linking)
    this.gl.deleteShader(vertexShader);
    this.gl.deleteShader(fragmentShader);

    // Cache program
    this.programs.set(id, program);
    console.log(`✅ Shader program created: ${id}`);

    return program;
  }

  /**
   * Get a cached program
   */
  getProgram(id: string): WebGLProgram | null {
    return this.programs.get(id) || null;
  }

  /**
   * Create a texture from an image
   */
  createTexture(id: string, image: HTMLImageElement | HTMLCanvasElement | ImageData): WebGLTexture | null {
    if (!this.gl) return null;

    const texture = this.gl.createTexture();
    if (!texture) return null;

    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);

    // Upload image data
    if (image instanceof ImageData) {
      this.gl.texImage2D(
        this.gl.TEXTURE_2D,
        0,
        this.gl.RGBA,
        image.width,
        image.height,
        0,
        this.gl.RGBA,
        this.gl.UNSIGNED_BYTE,
        image.data
      );
    } else {
      this.gl.texImage2D(
        this.gl.TEXTURE_2D,
        0,
        this.gl.RGBA,
        this.gl.RGBA,
        this.gl.UNSIGNED_BYTE,
        image
      );
    }

    // Set texture parameters
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);

    this.textures.set(id, texture);
    console.log(`✅ Texture created: ${id}`);

    return texture;
  }

  /**
   * Create a framebuffer for render-to-texture
   */
  createFramebuffer(id: string, width: number, height: number): WebGLFramebuffer | null {
    if (!this.gl) return null;

    const framebuffer = this.gl.createFramebuffer();
    if (!framebuffer) return null;

    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, framebuffer);

    // Create texture for framebuffer
    const texture = this.gl.createTexture();
    if (!texture) {
      this.gl.deleteFramebuffer(framebuffer);
      return null;
    }

    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
    this.gl.texImage2D(
      this.gl.TEXTURE_2D,
      0,
      this.gl.RGBA,
      width,
      height,
      0,
      this.gl.RGBA,
      this.gl.UNSIGNED_BYTE,
      null
    );

    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);

    // Attach texture to framebuffer
    this.gl.framebufferTexture2D(
      this.gl.FRAMEBUFFER,
      this.gl.COLOR_ATTACHMENT0,
      this.gl.TEXTURE_2D,
      texture,
      0
    );

    // Check framebuffer status
    if (this.gl.checkFramebufferStatus(this.gl.FRAMEBUFFER) !== this.gl.FRAMEBUFFER_COMPLETE) {
      console.error('❌ Framebuffer incomplete');
      this.gl.deleteFramebuffer(framebuffer);
      this.gl.deleteTexture(texture);
      return null;
    }

    this.framebuffers.set(id, framebuffer);
    this.textures.set(`${id}_texture`, texture);

    // Unbind
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);

    console.log(`✅ Framebuffer created: ${id} (${width}x${height})`);
    return framebuffer;
  }

  /**
   * Get WebGL context
   */
  getContext(): WebGLRenderingContext | WebGL2RenderingContext | null {
    return this.gl;
  }

  /**
   * Get all resources
   */
  getResources(): WebGLResources | null {
    if (!this.gl) return null;

    return {
      gl: this.gl,
      programs: this.programs,
      textures: this.textures,
      framebuffers: this.framebuffers,
    };
  }

  /**
   * Clean up all resources
   */
  cleanup(): void {
    if (!this.gl) return;

    // Delete programs
    this.programs.forEach((program) => {
      this.gl!.deleteProgram(program);
    });
    this.programs.clear();

    // Delete textures
    this.textures.forEach((texture) => {
      this.gl!.deleteTexture(texture);
    });
    this.textures.clear();

    // Delete framebuffers
    this.framebuffers.forEach((framebuffer) => {
      this.gl!.deleteFramebuffer(framebuffer);
    });
    this.framebuffers.clear();

    console.log('✅ WebGL resources cleaned up');
  }

  /**
   * Resize canvas and viewport
   */
  resize(width: number, height: number): void {
    if (!this.canvas || !this.gl) return;

    this.canvas.width = width;
    this.canvas.height = height;
    this.gl.viewport(0, 0, width, height);
  }
}

// Singleton instance
let contextManager: WebGLContextManager | null = null;

export function getWebGLContextManager(): WebGLContextManager {
  if (!contextManager) {
    contextManager = new WebGLContextManager();
  }
  return contextManager;
}
