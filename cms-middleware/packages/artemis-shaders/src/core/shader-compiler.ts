/**
 * Shader Compiler
 * Compiles shader node graphs to GLSL code
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type {
  ShaderGraph,
  ShaderNode,
  CompilationResult,
  CompilationError,
  ShaderUniform,
  NodeTemplate,
} from './types';

export class ShaderCompiler {
  private nodeTemplates: Map<string, NodeTemplate> = new Map();

  /**
   * Register a node template
   */
  registerNodeTemplate(template: NodeTemplate): void {
    this.nodeTemplates.set(template.type, template);
  }

  /**
   * Compile a shader graph to GLSL
   */
  compile(graph: ShaderGraph): CompilationResult {
    // 1. Validate graph
    const validationErrors = this.validateGraph(graph);
    if (validationErrors.length > 0) {
      return {
        success: false,
        errors: validationErrors,
      };
    }

    // 2. Topological sort (execution order)
    const sortedNodes = this.topologicalSort(graph);
    if (!sortedNodes) {
      return {
        success: false,
        errors: [{
          type: 'error',
          message: 'Cyclic dependency detected in node graph',
        }],
      };
    }

    // 3. Generate GLSL code
    try {
      const fragmentShader = this.generateFragmentShader(graph, sortedNodes);
      const vertexShader = this.generateVertexShader();
      const uniforms = this.extractUniforms(graph);

      return {
        success: true,
        vertexShader,
        fragmentShader,
        uniforms,
      };
    } catch (error) {
      return {
        success: false,
        errors: [{
          type: 'error',
          message: error instanceof Error ? error.message : 'Unknown compilation error',
        }],
      };
    }
  }

  /**
   * Validate shader graph
   */
  private validateGraph(graph: ShaderGraph): CompilationError[] {
    const errors: CompilationError[] = [];

    // Check if output node exists
    const outputNode = graph.nodes.find(n => n.category === 'output');
    if (!outputNode) {
      errors.push({
        type: 'error',
        message: 'No output node found in graph',
      });
    }

    // Check for disconnected required inputs
    graph.nodes.forEach(node => {
      const template = this.nodeTemplates.get(node.type);
      if (!template) {
        errors.push({
          type: 'error',
          message: `Unknown node type: ${node.type}`,
          nodeId: node.id,
        });
        return;
      }

      // Check if all required inputs are connected
      node.inputs.forEach(input => {
        const isConnected = graph.connections.some(
          conn => conn.to.nodeId === node.id && conn.to.socketId === input.id
        );

        if (!isConnected && input.value === undefined) {
          errors.push({
            type: 'warning',
            message: `Input "${input.name}" on node "${node.name}" is not connected and has no default value`,
            nodeId: node.id,
          });
        }
      });
    });

    return errors;
  }

  /**
   * Topological sort of nodes (dependency resolution)
   */
  private topologicalSort(graph: ShaderGraph): ShaderNode[] | null {
    const sorted: ShaderNode[] = [];
    const visited = new Set<string>();
    const visiting = new Set<string>();

    const visit = (nodeId: string): boolean => {
      if (visited.has(nodeId)) return true;
      if (visiting.has(nodeId)) return false; // Cycle detected

      visiting.add(nodeId);

      // Find all nodes that this node depends on
      const dependencies = graph.connections
        .filter(conn => conn.to.nodeId === nodeId)
        .map(conn => conn.from.nodeId);

      // Visit dependencies first
      for (const depId of dependencies) {
        if (!visit(depId)) return false;
      }

      visiting.delete(nodeId);
      visited.add(nodeId);

      const node = graph.nodes.find(n => n.id === nodeId);
      if (node) {
        sorted.push(node);
      }

      return true;
    };

    // Start from output node
    const outputNode = graph.nodes.find(n => n.category === 'output');
    if (!outputNode) return null;

    if (!visit(outputNode.id)) {
      return null; // Cycle detected
    }

    return sorted;
  }

  /**
   * Generate fragment shader GLSL code
   */
  private generateFragmentShader(graph: ShaderGraph, sortedNodes: ShaderNode[]): string {
    const lines: string[] = [];

    // Header
    lines.push('precision mediump float;');
    lines.push('');

    // Uniforms
    const uniforms = this.extractUniforms(graph);
    uniforms.forEach(uniform => {
      lines.push(`uniform ${this.glslType(uniform.type)} ${uniform.name};`);
    });
    lines.push('');

    // Varyings (from vertex shader)
    lines.push('varying vec2 vUv;');
    lines.push('');

    // Main function
    lines.push('void main() {');

    // Generate code for each node
    const nodeOutputs = new Map<string, Map<string, string>>(); // nodeId -> socketId -> variable name

    sortedNodes.forEach((node, index) => {
      const template = this.nodeTemplates.get(node.type);
      if (!template) return;

      // Get input values
      const inputs: Record<string, string> = {};
      node.inputs.forEach(input => {
        // Find connection to this input
        const connection = graph.connections.find(
          conn => conn.to.nodeId === node.id && conn.to.socketId === input.id
        );

        if (connection) {
          // Get variable name from source node output
          const sourceOutputs = nodeOutputs.get(connection.from.nodeId);
          if (sourceOutputs) {
            const varName = sourceOutputs.get(connection.from.socketId);
            if (varName) {
              inputs[input.name] = varName;
            }
          }
        } else if (input.value !== undefined) {
          // Use default value
          inputs[input.name] = this.formatValue(input.value, input.type);
        }
      });

      // Generate GLSL for this node
      const glsl = template.generateGLSL(node, inputs);
      lines.push(`  // Node: ${node.name}`);
      lines.push(`  ${glsl}`);

      // Store output variable names
      const outputs = new Map<string, string>();
      node.outputs.forEach((output, outIndex) => {
        const varName = `node${index}_out${outIndex}`;
        outputs.set(output.id, varName);
      });
      nodeOutputs.set(node.id, outputs);
    });

    lines.push('}');

    return lines.join('\n');
  }

  /**
   * Generate vertex shader (simple passthrough)
   */
  private generateVertexShader(): string {
    return `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`.trim();
  }

  /**
   * Extract uniforms from graph
   */
  private extractUniforms(graph: ShaderGraph): ShaderUniform[] {
    const uniforms: ShaderUniform[] = [];

    // Find all input nodes
    graph.nodes.forEach(node => {
      if (node.category === 'input') {
        node.outputs.forEach(output => {
          uniforms.push({
            name: `u_${node.id}_${output.name}`,
            type: output.type,
            value: output.value || this.defaultValue(output.type),
            displayName: `${node.name} - ${output.name}`,
          });
        });
      }
    });

    return uniforms;
  }

  /**
   * Convert socket type to GLSL type
   */
  private glslType(type: string): string {
    const typeMap: Record<string, string> = {
      float: 'float',
      vec2: 'vec2',
      vec3: 'vec3',
      vec4: 'vec4',
      sampler2D: 'sampler2D',
      mat3: 'mat3',
      mat4: 'mat4',
    };
    return typeMap[type] || 'float';
  }

  /**
   * Format value for GLSL
   */
  private formatValue(value: any, type: string): string {
    if (type === 'float') {
      return `${value}.0`;
    } else if (type === 'vec2') {
      return `vec2(${value.x || 0}.0, ${value.y || 0}.0)`;
    } else if (type === 'vec3') {
      return `vec3(${value.x || 0}.0, ${value.y || 0}.0, ${value.z || 0}.0)`;
    } else if (type === 'vec4') {
      return `vec4(${value.x || 0}.0, ${value.y || 0}.0, ${value.z || 0}.0, ${value.w || 1}.0)`;
    }
    return String(value);
  }

  /**
   * Get default value for type
   */
  private defaultValue(type: string): any {
    const defaults: Record<string, any> = {
      float: 0.0,
      vec2: { x: 0, y: 0 },
      vec3: { x: 0, y: 0, z: 0 },
      vec4: { x: 0, y: 0, z: 0, w: 1 },
    };
    return defaults[type] || 0;
  }
}

import { AllNodeTemplates } from '../nodes';

// Singleton instance
let compiler: ShaderCompiler | null = null;

export function getShaderCompiler(): ShaderCompiler {
  if (!compiler) {
    compiler = new ShaderCompiler();
    
    // Register all default node templates
    AllNodeTemplates.forEach(template => {
      compiler!.registerNodeTemplate(template);
    });
  }
  return compiler;
}
