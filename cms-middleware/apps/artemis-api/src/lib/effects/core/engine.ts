/**
 * Effect Engine
 * Core engine for managing and executing effects
 */

import { create } from 'zustand';
import { produce, enableMapSet } from 'immer';
import type {
  EffectPlugin,
  EffectStack,
  Effect,
  EffectPreset,
  EffectEngineState,
  EffectCodeOutput,
  ExportFormat,
} from './types';

// Enable Immer MapSet plugin for Map/Set support
enableMapSet();

// ============================================================================
// Code Generation Helpers
// ============================================================================

function generateCSS(stack: EffectStack, activeEffects: Effect[], get: any): string {
  let css = `.effect-${stack.id} {\n`;
  
  const transforms: string[] = [];
  const filters: string[] = [];
  
  activeEffects.forEach((effect: Effect) => {
    const plugin = get().plugins.get(effect.pluginId);
    if (!plugin) return;
    
    if (plugin.category === 'transform') {
      const props = effect.properties as any;
      if (props.translateX || props.translateY || props.translateZ) {
        transforms.push(`translate3d(${props.translateX || 0}px, ${props.translateY || 0}px, ${props.translateZ || 0}px)`);
      }
      if (props.scaleX || props.scaleY || props.scaleZ) {
        transforms.push(`scale3d(${props.scaleX || 1}, ${props.scaleY || 1}, ${props.scaleZ || 1})`);
      }
      if (props.rotateX) transforms.push(`rotateX(${props.rotateX}deg)`);
      if (props.rotateY) transforms.push(`rotateY(${props.rotateY}deg)`);
      if (props.rotateZ) transforms.push(`rotateZ(${props.rotateZ}deg)`);
      if (props.skewX) transforms.push(`skewX(${props.skewX}deg)`);
      if (props.skewY) transforms.push(`skewY(${props.skewY}deg)`);
    }
    
    if (plugin.category === 'filter') {
      const props = effect.properties as any;
      if (props.blur > 0) filters.push(`blur(${props.blur}px)`);
      if (props.brightness !== 100) filters.push(`brightness(${props.brightness}%)`);
      if (props.contrast !== 100) filters.push(`contrast(${props.contrast}%)`);
      if (props.grayscale > 0) filters.push(`grayscale(${props.grayscale}%)`);
      if (props.hueRotate !== 0) filters.push(`hue-rotate(${props.hueRotate}deg)`);
      if (props.invert > 0) filters.push(`invert(${props.invert}%)`);
      if (props.saturate !== 100) filters.push(`saturate(${props.saturate}%)`);
      if (props.sepia > 0) filters.push(`sepia(${props.sepia}%)`);
    }
    
    if (effect.opacity < 1) {
      css += `  opacity: ${effect.opacity};\n`;
    }
  });
  
  if (transforms.length > 0) {
    css += `  transform: ${transforms.join(' ')};\n`;
  }
  if (filters.length > 0) {
    css += `  filter: ${filters.join(' ')};\n`;
  }
  
  css += `}`;
  return css;
}

function generateTailwind(_stack: EffectStack, activeEffects: Effect[], get: any): string {
  const classes: string[] = [];
  
  activeEffects.forEach((effect: Effect) => {
    const plugin = get().plugins.get(effect.pluginId);
    if (!plugin) return;
    
    if (plugin.category === 'transform') {
      const props = effect.properties as any;
      if (props.scaleX || props.scaleY) {
        const scale = Math.max(props.scaleX || 1, props.scaleY || 1);
        if (scale > 1) classes.push(`scale-${Math.round(scale * 100)}`);
      }
      if (props.rotateZ) classes.push(`rotate-${props.rotateZ}`);
    }
    
    if (plugin.category === 'filter') {
      const props = effect.properties as any;
      if (props.blur > 0) classes.push(`blur-${props.blur <= 2 ? 'sm' : props.blur <= 8 ? 'md' : 'lg'}`);
      if (props.grayscale > 0) classes.push('grayscale');
    }
    
    if (effect.opacity < 1) {
      classes.push(`opacity-${Math.round(effect.opacity * 100)}`);
    }
  });
  
  return `<div className="${classes.join(' ')}">\n  {/* Your content */}\n</div>`;
}

function generateGSAP(_stack: EffectStack, activeEffects: Effect[], get: any): string {
  let code = `// GSAP Animation\ngsap.to('.element', {\n`;
  
  activeEffects.forEach((effect: Effect) => {
    const plugin = get().plugins.get(effect.pluginId);
    if (!plugin) return;
    
    if (plugin.category === 'transform') {
      const props = effect.properties as any;
      if (props.translateX) code += `  x: ${props.translateX},\n`;
      if (props.translateY) code += `  y: ${props.translateY},\n`;
      if (props.scaleX || props.scaleY) code += `  scale: ${props.scaleX || props.scaleY || 1},\n`;
      if (props.rotateZ) code += `  rotation: ${props.rotateZ},\n`;
    }
    
    if (effect.opacity < 1) {
      code += `  opacity: ${effect.opacity},\n`;
    }
  });
  
  code += `  duration: 1,\n  ease: 'power2.out'\n});`;
  return code;
}

function generateReact(_stack: EffectStack, activeEffects: Effect[], get: any): string {
  let code = `// React Component with Inline Styles\nconst MyComponent = () => {\n  const style = {\n`;
  
  const transforms: string[] = [];
  const filters: string[] = [];
  
  activeEffects.forEach((effect: Effect) => {
    const plugin = get().plugins.get(effect.pluginId);
    if (!plugin) return;
    
    if (plugin.category === 'transform') {
      const props = effect.properties as any;
      if (props.translateX || props.translateY) {
        transforms.push(`translate3d(${props.translateX || 0}px, ${props.translateY || 0}px, 0)`);
      }
      if (props.scaleX || props.scaleY) {
        transforms.push(`scale(${props.scaleX || 1}, ${props.scaleY || 1})`);
      }
      if (props.rotateZ) transforms.push(`rotate(${props.rotateZ}deg)`);
    }
    
    if (plugin.category === 'filter') {
      const props = effect.properties as any;
      if (props.blur > 0) filters.push(`blur(${props.blur}px)`);
      if (props.brightness !== 100) filters.push(`brightness(${props.brightness}%)`);
    }
    
    if (effect.opacity < 1) {
      code += `    opacity: ${effect.opacity},\n`;
    }
  });
  
  if (transforms.length > 0) {
    code += `    transform: '${transforms.join(' ')}',\n`;
  }
  if (filters.length > 0) {
    code += `    filter: '${filters.join(' ')}',\n`;
  }
  
  code += `  };\n\n  return <div style={style}>Your Content</div>;\n};`;
  return code;
}

// ============================================================================
// Effect Engine Store
// ============================================================================

interface EffectEngineStore extends EffectEngineState {
  // Plugin Management
  registerPlugin: (plugin: EffectPlugin) => void;
  unregisterPlugin: (pluginId: string) => void;
  getPlugin: (pluginId: string) => EffectPlugin | undefined;
  getAllPlugins: () => EffectPlugin[];
  getPluginsByCategory: (category: string) => EffectPlugin[];

  // Stack Management
  createStack: (name: string) => string; // returns stack id
  deleteStack: (stackId: string) => void;
  getStack: (stackId: string) => EffectStack | undefined;
  getAllStacks: () => EffectStack[];
  setActiveStack: (stackId: string | null) => void;

  // Effect Management
  addEffect: (stackId: string, pluginId: string) => string; // returns effect id
  removeEffect: (stackId: string, effectId: string) => void;
  updateEffect: (stackId: string, effectId: string, updates: Partial<Effect>) => void;
  reorderEffect: (stackId: string, effectId: string, newOrder: number) => void;
  toggleEffect: (stackId: string, effectId: string) => void;
  setSelectedEffect: (effectId: string | null) => void;

  // Preset Management
  savePreset: (name: string, description: string, stackId: string) => string;
  loadPreset: (presetId: string) => string; // returns new stack id
  deletePreset: (presetId: string) => void;
  getPreset: (presetId: string) => EffectPreset | undefined;
  getAllPresets: () => EffectPreset[];

  // Code Generation
  generateCode: (stackId: string, format: ExportFormat) => EffectCodeOutput;

  // Performance Monitoring
  updatePerformance: (metrics: Partial<EffectEngineState['performance']>) => void;

  // Utility
  reset: () => void;
}

// ============================================================================
// Create Store
// ============================================================================

export const useEffectEngine = create<EffectEngineStore>((set: any, get: any) => ({
  // Initial State
  plugins: new Map(),
  stacks: new Map(),
  presets: new Map(),
  activeStack: null,
  selectedEffect: null,
  performance: {
    fps: 60,
    drawCalls: 0,
    particleCount: 0,
    memory: 0,
  },

  // Plugin Management
  registerPlugin: (plugin: EffectPlugin) => {
    set(
      produce((state: EffectEngineState) => {
        state.plugins.set(plugin.id, plugin);
      })
    );
  },

  unregisterPlugin: (pluginId: string) => {
    set(
      produce((state: EffectEngineState) => {
        state.plugins.delete(pluginId);
      })
    );
  },

  getPlugin: (pluginId: string) => {
    return get().plugins.get(pluginId);
  },

  getAllPlugins: () => {
    return Array.from(get().plugins.values());
  },

  getPluginsByCategory: (category: string) => {
    const plugins = Array.from(get().plugins.values()) as EffectPlugin[];
    return plugins.filter((p) => p.category === category);
  },

  // Stack Management
  createStack: (name: string) => {
    const stackId = `stack-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    set(
      produce((state: EffectEngineState) => {
        state.stacks.set(stackId, {
          id: stackId,
          name,
          effects: [],
          blendMode: 'normal',
          order: state.stacks.size,
        });
      })
    );
    return stackId;
  },

  deleteStack: (stackId: string) => {
    set(
      produce((state: EffectEngineState) => {
        state.stacks.delete(stackId);
        if (state.activeStack === stackId) {
          state.activeStack = null;
        }
      })
    );
  },

  getStack: (stackId: string) => {
    return get().stacks.get(stackId);
  },

  getAllStacks: () => {
    return Array.from(get().stacks.values());
  },

  setActiveStack: (stackId: string | null) => {
    set({ activeStack: stackId });
  },

  // Effect Management
  addEffect: (stackId: string, pluginId: string) => {
    const effectId = `effect-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const plugin = get().getPlugin(pluginId);

    if (!plugin) {
      console.error(`Plugin not found: ${pluginId}`);
      return effectId;
    }

    set(
      produce((state: EffectEngineState) => {
        const stack = state.stacks.get(stackId);
        if (stack) {
          // Create default properties from plugin
          const defaultProps: Record<string, any> = {};
          plugin.properties.forEach((prop: any) => {
            defaultProps[prop.id] = prop.value;
          });

          stack.effects.push({
            id: effectId,
            pluginId,
            enabled: true,
            properties: defaultProps,
            blendMode: 'normal',
            opacity: 1,
            order: stack.effects.length,
          });
        }
      })
    );

    return effectId;
  },

  removeEffect: (stackId: string, effectId: string) => {
    set(
      produce((state: EffectEngineState) => {
        const stack = state.stacks.get(stackId);
        if (stack) {
          stack.effects = stack.effects.filter((e) => e.id !== effectId);
          // Re-order remaining effects
          stack.effects.forEach((e, index) => {
            e.order = index;
          });
        }
        if (state.selectedEffect === effectId) {
          state.selectedEffect = null;
        }
      })
    );
  },

  updateEffect: (stackId: string, effectId: string, updates: Partial<Effect>) => {
    set(
      produce((state: EffectEngineState) => {
        const stack = state.stacks.get(stackId);
        if (stack) {
          const effect = stack.effects.find((e) => e.id === effectId);
          if (effect) {
            Object.assign(effect, updates);
          }
        }
      })
    );
  },

  reorderEffect: (stackId: string, effectId: string, newOrder: number) => {
    set(
      produce((state: EffectEngineState) => {
        const stack = state.stacks.get(stackId);
        if (stack) {
          const effect = stack.effects.find((e) => e.id === effectId);
          if (effect) {
            const oldOrder = effect.order;
            // Remove from old position
            stack.effects.splice(oldOrder, 1);
            // Insert at new position
            stack.effects.splice(newOrder, 0, effect);
            // Re-order all effects
            stack.effects.forEach((e, index) => {
              e.order = index;
            });
          }
        }
      })
    );
  },

  toggleEffect: (stackId: string, effectId: string) => {
    set(
      produce((state: EffectEngineState) => {
        const stack = state.stacks.get(stackId);
        if (stack) {
          const effect = stack.effects.find((e) => e.id === effectId);
          if (effect) {
            effect.enabled = !effect.enabled;
          }
        }
      })
    );
  },

  setSelectedEffect: (effectId: string | null) => {
    set({ selectedEffect: effectId });
  },

  // Preset Management
  savePreset: (name: string, description: string, stackId: string) => {
    const presetId = `preset-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const stack = get().getStack(stackId);

    if (!stack) {
      console.error(`Stack not found: ${stackId}`);
      return presetId;
    }

    set(
      produce((state: EffectEngineState) => {
        state.presets.set(presetId, {
          id: presetId,
          name,
          description,
          category: 'transform', // TODO: detect from effects
          stack: JSON.parse(JSON.stringify(stack)), // deep clone
          tags: [],
        });
      })
    );

    return presetId;
  },

  loadPreset: (presetId: string) => {
    const preset = get().getPreset(presetId);
    if (!preset) {
      console.error(`Preset not found: ${presetId}`);
      return '';
    }

    const newStackId = get().createStack(`${preset.name} (Copy)`);
    set(
      produce((state: EffectEngineState) => {
        const stack = state.stacks.get(newStackId);
        if (stack && preset.stack) {
          stack.effects = JSON.parse(JSON.stringify(preset.stack.effects)); // deep clone
          stack.blendMode = preset.stack.blendMode;
        }
      })
    );

    return newStackId;
  },

  deletePreset: (presetId: string) => {
    set(
      produce((state: EffectEngineState) => {
        state.presets.delete(presetId);
      })
    );
  },

  getPreset: (presetId: string) => {
    return get().presets.get(presetId);
  },

  getAllPresets: () => {
    return Array.from(get().presets.values());
  },

  // Code Generation
  generateCode: (stackId: string, format: ExportFormat = 'react') => {
    const stack = get().getStack(stackId);
    if (!stack) {
      return '// No stack found';
    }

    const activeEffects = stack.effects.filter((e: Effect) => e.enabled);
    
    if (activeEffects.length === 0) {
      return '// No active effects';
    }

    console.log('🔨 Generating code:', { format, effectCount: activeEffects.length });

    if (format === 'css') {
      return generateCSS(stack, activeEffects, get);
    } else if (format === 'tailwind') {
      return generateTailwind(stack, activeEffects, get);
    } else if (format === 'gsap') {
      return generateGSAP(stack, activeEffects, get);
    } else if (format === 'react') {
      return generateReact(stack, activeEffects, get);
    }

    return '// Format not supported yet';
  },

  // Performance Monitoring
  updatePerformance: (metrics: Partial<EffectEngineState['performance']>) => {
    set(
      produce((state: EffectEngineState) => {
        Object.assign(state.performance, metrics);
      })
    );
  },

  // Utility
  reset: () => {
    set({
      plugins: new Map(),
      stacks: new Map(),
      presets: new Map(),
      activeStack: null,
      selectedEffect: null,
      performance: {
        fps: 160,
        drawCalls: 0,
        particleCount: 0,
        memory: 0,
      },
    });
  },
}));

// ============================================================================
// Effect Engine Class (Singleton)
// ============================================================================

export class EffectEngine {
  private static instance: EffectEngine;

  private constructor() {
    // Private constructor for singleton
  }

  public static getInstance(): EffectEngine {
    if (!EffectEngine.instance) {
      EffectEngine.instance = new EffectEngine();
    }
    return EffectEngine.instance;
  }

  /**
   * Apply effects from a stack to a DOM element
   */
  public applyStack(element: HTMLElement, stackId: string): void {
    const store = useEffectEngine.getState();
    const stack = store.getStack(stackId);

    if (!stack) {
      console.error(`❌ Stack not found: ${stackId}`);
      return;
    }

    console.log('⚡ Applying stack:', {
      stackId,
      totalEffects: stack.effects.length,
      enabledEffects: stack.effects.filter(e => e.enabled).length
    });

    // Clear previous effects
    this.clearEffects(element);

    // Collect all transforms and filters
    const transforms: string[] = [];
    const filters: string[] = [];

    // Apply effects in order
    const activeEffects = stack.effects
      .filter((e: Effect) => e.enabled)
      .sort((a: Effect, b: Effect) => a.order - b.order);

    console.log('📋 Active effects:', activeEffects.map(e => ({
      id: e.id,
      pluginId: e.pluginId,
      properties: e.properties,
      opacity: e.opacity
    })));

    activeEffects.forEach((effect: Effect) => {
      const plugin = store.getPlugin(effect.pluginId);
      if (!plugin) {
        console.warn(`⚠️ Plugin not found: ${effect.pluginId}`);
        return;
      }

      console.log(`🎨 Applying ${plugin.name}:`, effect.properties);

      try {
        // Store the current transform and filter
        const beforeTransform = element.style.transform;
        const beforeFilter = element.style.filter;

        // Apply the effect
        plugin.apply(element as any, effect.properties);

        // Collect the new transform and filter values
        if (element.style.transform && element.style.transform !== beforeTransform) {
          transforms.push(element.style.transform);
        }
        if (element.style.filter && element.style.filter !== beforeFilter) {
          filters.push(element.style.filter);
        }

        // Apply opacity if less than 1
        if (effect.opacity < 1) {
          element.style.opacity = effect.opacity.toString();
        }
      } catch (error) {
        console.error(`❌ Error applying effect ${effect.id}:`, error);
      }
    });

    // Combine all transforms and filters
    if (transforms.length > 0) {
      element.style.transform = transforms.join(' ');
      console.log('✅ Final transform:', element.style.transform);
    }
    if (filters.length > 0) {
      element.style.filter = filters.join(' ');
      console.log('✅ Final filter:', element.style.filter);
    }

    console.log('✨ Stack applied successfully');
  }

  /**
   * Remove all effects from an element
   */
  public clearEffects(element: HTMLElement): void {
    console.log('🧹 Clearing all effects');
    
    // Reset all transform/filter properties
    element.style.transform = '';
    element.style.filter = '';
    element.style.clipPath = '';
    element.style.mixBlendMode = '';
    element.style.opacity = '';
    element.style.perspective = '';
    element.style.transformOrigin = '';
  }

  /**
   * Get performance metrics
   */
  public getPerformance(): EffectEngineState['performance'] {
    return useEffectEngine.getState().performance;
  }
}
