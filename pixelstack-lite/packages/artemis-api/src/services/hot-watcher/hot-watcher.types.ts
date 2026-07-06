/**
 * Hot-Watcher Type Definitions
 * @module services/hot-watcher/types
 */

import type { PluginManifest } from '../../types/plugin.types.js';

// Export PluginManifest برای استفاده در فایل‌های دیگر
export type { PluginManifest };

/**
 * Plugin Registry Entry (Redis Cache Format)
 */
export interface PluginRegistryEntry {
  id: string;
  manifest: PluginManifest;
  path: string;
  addedAt: string;
  lastModified: string;
  status: 'active' | 'error' | 'loading';
  error?: string;
}

/**
 * WebSocket event types for plugin changes
 */
export type PluginEventType = 'PLUGIN_ADDED' | 'PLUGIN_REMOVED' | 'PLUGIN_UPDATED';

/**
 * WebSocket event payload
 */
export interface PluginEventPayload {
  id: string;
  name?: string;
  description?: string;
  category?: string;
  version?: string;
  path?: string;
  status?: string;
  manifest?: PluginManifest;
  timestamp: string;
}

/**
 * Watcher status response
 */
export interface WatcherStatus {
  isRunning: boolean;
  pluginCount: number;
  pluginsDir: string;
}