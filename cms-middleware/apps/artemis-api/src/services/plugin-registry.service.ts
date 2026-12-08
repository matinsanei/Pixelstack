/**
 * @fileoverview Plugin Registry Service - FACADE
 * @module services/plugin-registry
 * 
 * This file is a facade that re-exports all functionality from:
 * - plugin-registry.core.ts (registration, versioning, stats)
 * - plugin-instance.manager.ts (installation, instances, config)
 * 
 * Maintains backward compatibility with existing imports.
 */

// Core exports
export { 
  PluginRegistryCore,
  selectVariant 
} from './plugin-registry.core.js';

// Instance manager exports
export { 
  PluginInstanceManager 
} from './plugin-instance.manager.js';

// Type re-exports
export type {
  PluginManifest,
  PluginInstance,
  PluginRegistryEntry,
  PluginType,
  PluginContext
} from '../types/plugin.types.js';

// Singleton facade
import { PluginInstanceManager } from './plugin-instance.manager.js';

class PluginRegistryFacade extends PluginInstanceManager {
  private static instance: PluginRegistryFacade;

  private constructor() {
    super();
  }

  public static getInstance(): PluginRegistryFacade {
    if (!PluginRegistryFacade.instance) {
      PluginRegistryFacade.instance = new PluginRegistryFacade();
    }
    return PluginRegistryFacade.instance;
  }
}

// Export singleton instance exactly as before
export const pluginRegistry = PluginRegistryFacade.getInstance();