/**
 * Shader API Routes
 * Manages shader compilation and WebGL operations using @artemis/shaders package
 */

import express from 'express';
import { ShaderEngine } from '../lib/shaders/core/engine.ts';
import { ShaderCompiler } from '../lib/shaders/core/shader-compiler.ts';
import { WebGLContextManager } from '../lib/shaders/core/webgl-context.ts';
import * as ShaderNodes from '../lib/shaders/nodes/index.ts';
import * as PresetShaders from '../lib/shaders/shaders/index.ts';

/** @type {express.Router} */
const router = express.Router();

// In-memory shader programs
const shaderPrograms = new Map();
const glContexts = new Map();
const shaderEngines = new Map();

/**
 * Create WebGL context
 * POST /api/shaders/context/create
 */
router.post('/context/create', async (req, res) => {
  try {
    const { width = 800, height = 600, options = {} } = req.body;
    
    const contextId = `gl-${Date.now()}`;
    
    const glContext = new WebGLContextManager({
      width,
      height,
      ...options
    });

    glContexts.set(contextId, glContext);

    res.json({
      success: true,
      data: {
        contextId,
        width,
        height,
        webglVersion: glContext.version,
        extensions: glContext.getSupportedExtensions(),
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Compile shader program
 * POST /api/shaders/compile
 */
router.post('/compile', async (req, res) => {
  try {
    const { 
      contextId,
      vertexShader, 
      fragmentShader,
      name = 'CustomShader'
    } = req.body;

    const glContext = glContexts.get(contextId);
    if (!glContext) {
      return res.status(404).json({
        success: false,
        error: 'WebGL context not found'
      });
    }

    const compiler = new ShaderCompiler(glContext.gl);
    const program = compiler.compile({
      vertex: vertexShader,
      fragment: fragmentShader,
      name
    });

    const programId = `shader-${Date.now()}`;
    shaderPrograms.set(programId, {
      program,
      compiler,
      name,
      contextId,
      createdAt: new Date().toISOString()
    });

    res.json({
      success: true,
      data: {
        programId,
        name,
        contextId,
        uniforms: compiler.getUniformLocations(),
        attributes: compiler.getAttributeLocations(),
        compiledAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
      shaderLog: error.shaderLog || null
    });
  }
});

/**
 * Create shader from node graph
 * POST /api/shaders/nodes
 */
router.post('/nodes', async (req, res) => {
  try {
    const { contextId, nodes = [], name = 'NodeShader' } = req.body;

    const glContext = glContexts.get(contextId);
    if (!glContext) {
      return res.status(404).json({
        success: false,
        error: 'WebGL context not found'
      });
    }

    const engine = new ShaderEngine(glContext.gl);
    
    // Build shader from node graph
    const shaderCode = engine.buildFromNodes(nodes);
    
    const program = engine.compile(shaderCode);

    const programId = `node-shader-${Date.now()}`;
    shaderPrograms.set(programId, {
      program,
      engine,
      name,
      contextId,
      nodes,
      createdAt: new Date().toISOString()
    });

    shaderEngines.set(programId, engine);

    res.json({
      success: true,
      data: {
        programId,
        name,
        contextId,
        nodeCount: nodes.length,
        generatedCode: shaderCode,
        compiledAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get preset shaders
 * GET /api/shaders/presets
 */
router.get('/presets', (req, res) => {
  try {
    const presets = {
      blur: {
        id: 'blur',
        name: 'Blur',
        category: 'post-processing',
        description: 'Gaussian blur effect',
        uniforms: ['uTexture', 'uResolution', 'uRadius']
      },
      bloom: {
        id: 'bloom',
        name: 'Bloom',
        category: 'post-processing',
        description: 'HDR bloom effect',
        uniforms: ['uTexture', 'uThreshold', 'uIntensity']
      },
      chromaticAberration: {
        id: 'chromatic',
        name: 'Chromatic Aberration',
        category: 'distortion',
        description: 'Color separation effect',
        uniforms: ['uTexture', 'uOffset']
      },
      noise: {
        id: 'noise',
        name: 'Perlin Noise',
        category: '3d',
        description: 'Procedural noise generation',
        uniforms: ['uTime', 'uFrequency', 'uAmplitude']
      },
      gradient: {
        id: 'gradient',
        name: 'Gradient',
        category: 'color',
        description: 'Multi-stop gradient shader',
        uniforms: ['uColors', 'uStops', 'uAngle']
      }
    };

    res.json({
      success: true,
      data: {
        presets: Object.values(presets),
        categories: ['post-processing', 'distortion', '3d', 'color'],
        total: Object.keys(presets).length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Load preset shader
 * POST /api/shaders/presets/:presetId
 */
router.post('/presets/:presetId', async (req, res) => {
  try {
    const { presetId } = req.params;
    const { contextId, options = {} } = req.body;

    const glContext = glContexts.get(contextId);
    if (!glContext) {
      return res.status(404).json({
        success: false,
        error: 'WebGL context not found'
      });
    }

    let shaderCode;
    
    // Get preset shader code
    switch (presetId) {
      case 'blur':
        shaderCode = PresetShaders.blur;
        break;
      case 'bloom':
        shaderCode = PresetShaders.postProcessing.bloom;
        break;
      case 'chromatic':
        shaderCode = PresetShaders.distortion.chromaticAberration;
        break;
      case 'noise':
        shaderCode = PresetShaders.noise3D;
        break;
      case 'gradient':
        shaderCode = PresetShaders.color.gradient;
        break;
      default:
        return res.status(404).json({
          success: false,
          error: 'Preset not found'
        });
    }

    const compiler = new ShaderCompiler(glContext.gl);
    const program = compiler.compile(shaderCode);

    const programId = `preset-${presetId}-${Date.now()}`;
    shaderPrograms.set(programId, {
      program,
      compiler,
      name: presetId,
      contextId,
      preset: true,
      createdAt: new Date().toISOString()
    });

    res.json({
      success: true,
      data: {
        programId,
        presetId,
        contextId,
        uniforms: compiler.getUniformLocations(),
        compiledAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Set shader uniforms
 * POST /api/shaders/:programId/uniforms
 */
router.post('/:programId/uniforms', async (req, res) => {
  try {
    const { programId } = req.params;
    const { uniforms } = req.body;

    const shaderData = shaderPrograms.get(programId);
    if (!shaderData) {
      return res.status(404).json({
        success: false,
        error: 'Shader program not found'
      });
    }

    const { compiler, engine } = shaderData;
    const uniformSetter = compiler || engine;

    // Set uniforms
    for (const [name, value] of Object.entries(uniforms)) {
      uniformSetter.setUniform(name, value);
    }

    res.json({
      success: true,
      data: {
        programId,
        uniformsSet: Object.keys(uniforms),
        updatedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Render shader
 * POST /api/shaders/:programId/render
 */
router.post('/:programId/render', async (req, res) => {
  try {
    const { programId } = req.params;
    const { uniforms = {} } = req.body;

    const shaderData = shaderPrograms.get(programId);
    if (!shaderData) {
      return res.status(404).json({
        success: false,
        error: 'Shader program not found'
      });
    }

    const glContext = glContexts.get(shaderData.contextId);
    
    // Set uniforms if provided
    if (Object.keys(uniforms).length > 0) {
      const { compiler, engine } = shaderData;
      const uniformSetter = compiler || engine;
      
      for (const [name, value] of Object.entries(uniforms)) {
        uniformSetter.setUniform(name, value);
      }
    }

    // Render
    glContext.render(shaderData.program);

    res.json({
      success: true,
      data: {
        programId,
        rendered: true,
        renderedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get available shader nodes
 * GET /api/shaders/nodes/list
 */
router.get('/nodes/list', (req, res) => {
  try {
    const nodeTypes = {
      input: ['TextureInput', 'ColorInput', 'NumberInput', 'Vec2Input', 'Vec3Input'],
      math: ['Add', 'Subtract', 'Multiply', 'Divide', 'Pow', 'Sin', 'Cos', 'Clamp'],
      vector: ['Vec2', 'Vec3', 'Vec4', 'Normalize', 'Dot', 'Cross'],
      texture: ['SampleTexture', 'TextureCoords', 'UVTransform'],
      color: ['RGB', 'HSV', 'Mix', 'Gradient'],
      output: ['FragmentOutput']
    };

    const allNodes = Object.entries(nodeTypes).flatMap(([category, nodes]) =>
      nodes.map(name => ({
        name,
        category,
        type: `${category}.${name}`
      }))
    );

    res.json({
      success: true,
      data: {
        nodes: allNodes,
        categories: Object.keys(nodeTypes),
        total: allNodes.length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Validate shader code
 * POST /api/shaders/validate
 */
router.post('/validate', async (req, res) => {
  try {
    const { vertexShader, fragmentShader, contextId } = req.body;

    const glContext = glContexts.get(contextId);
    if (!glContext) {
      return res.status(404).json({
        success: false,
        error: 'WebGL context not found'
      });
    }

    const compiler = new ShaderCompiler(glContext.gl);
    const validation = compiler.validate({
      vertex: vertexShader,
      fragment: fragmentShader
    });

    res.json({
      success: true,
      data: {
        valid: validation.valid,
        errors: validation.errors || [],
        warnings: validation.warnings || []
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Delete shader program
 * DELETE /api/shaders/:programId
 */
router.delete('/:programId', (req, res) => {
  try {
    const { programId } = req.params;

    const shaderData = shaderPrograms.get(programId);
    if (!shaderData) {
      return res.status(404).json({
        success: false,
        error: 'Shader program not found'
      });
    }

    // Cleanup
    shaderData.program?.delete?.();
    shaderPrograms.delete(programId);
    shaderEngines.delete(programId);

    res.json({
      success: true,
      message: 'Shader program deleted',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * List all shader programs
 * GET /api/shaders/list
 */
router.get('/list', (req, res) => {
  try {
    const programs = Array.from(shaderPrograms.entries()).map(([id, data]) => ({
      id,
      name: data.name,
      contextId: data.contextId,
      preset: data.preset || false,
      nodeCount: data.nodes?.length || 0,
      createdAt: data.createdAt
    }));

    res.json({
      success: true,
      data: {
        programs,
        total: programs.length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
