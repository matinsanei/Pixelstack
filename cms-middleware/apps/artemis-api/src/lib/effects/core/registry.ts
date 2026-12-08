/**
 * Effect Plugin Registry
 * Central registry for all effect plugins
 */

import type { EffectPlugin } from './types';
import { TransformPlugin } from '../plugins/transform';
import { FilterPlugin } from '../plugins/filter';

/**
 * Plugin Registry Class
 */
class PluginRegistry {
  private plugins: Map<string, EffectPlugin> = new Map();
  private static instance: PluginRegistry;

  private constructor() {
    // Register built-in plugins
    this.registerBuiltInPlugins();
  }

  public static getInstance(): PluginRegistry {
    if (!PluginRegistry.instance) {
      PluginRegistry.instance = new PluginRegistry();
    }
    return PluginRegistry.instance;
  }

  /**
   * Register built-in plugins
   */
  private registerBuiltInPlugins(): void {
    this.register(TransformPlugin);
    this.register(FilterPlugin);
  }

  /**
   * Register a plugin
   */
  public register(plugin: EffectPlugin): void {
    if (this.plugins.has(plugin.id)) {
      console.warn(`Plugin ${plugin.id} is already registered. Overwriting...`);
    }
    this.plugins.set(plugin.id, plugin);
  }

  /**
   * Unregister a plugin
   */
  public unregister(pluginId: string): void {
    this.plugins.delete(pluginId);
  }

  /**
   * Get a plugin by ID
   */
  public get(pluginId: string): EffectPlugin | undefined {
    return this.plugins.get(pluginId);
  }

  /**
   * Get all plugins
   */
  public getAll(): EffectPlugin[] {
    return Array.from(this.plugins.values());
  }

  /**
   * Get plugins by category
   */
  public getByCategory(category: string): EffectPlugin[] {
    return this.getAll().filter((p) => p.category === category);
  }

  /**
   * Search plugins by name
   */
  public search(query: string): EffectPlugin[] {
    const lowerQuery = query.toLowerCase();
    return this.getAll().filter(
      (p) =>
        p.name.toLowerCase().includes(lowerQuery) ||
        p.description.toLowerCase().includes(lowerQuery)
    );
  }

  /**
   * Get plugin categories
   */
  public getCategories(): string[] {
    const categories = new Set<string>();
    this.getAll().forEach((p) => categories.add(p.category));
    return Array.from(categories);
  }

  /**
   * Clear all plugins
   */
  public clear(): void {
    this.plugins.clear();
    this.registerBuiltInPlugins();
  }
}

/**
 * Export singleton instance
 */
export const EffectPluginRegistry = PluginRegistry.getInstance();
