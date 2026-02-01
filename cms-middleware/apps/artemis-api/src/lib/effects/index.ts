/**
 * Artemis Effect System
 * Main entry point for Effect Infinity Engine
 */

// Core
export * from './core/types';
export * from './core/engine';

// Plugins
export * from './plugins/transform';
export * from './plugins/filter';
export * from './plugins/clippath';

// Plugin Registry
export { EffectPluginRegistry } from './core/registry';
