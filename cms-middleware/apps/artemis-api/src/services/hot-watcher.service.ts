/**
 * @fileoverview Hot-Watcher Registry - Real-time Plugin Discovery
 * @module services/hot-watcher
 * 
 * Watches /app/plugins folder for new plugin additions
 * Automatically parses plugin.json and pushes to Redis cache
 * Emits WebSocket events for instant frontend updates
 * 
 * Phase 26: The Reverse-Plugin Engine & Hot-Sync
 */

import chokidar, { FSWatcher } from 'chokidar';
import path from 'path';
import fs from 'fs/promises';
import { logger } from '../config/logger.js';
import { getCacheService } from './cache.service.js';
import { websocketService } from './websocket.service.js';
import type { PluginManifest } from '../types/plugin.types.js';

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
 * Hot-Watcher Service
 * 
 * Monitors plugins directory and maintains live registry
 */
export class HotWatcherService {
  private watcher: FSWatcher | null = null;
  private pluginsDir: string;
  private isRunning: boolean = false;
  private registry: Map<string, PluginRegistryEntry> = new Map();

  // Redis keys
  private readonly REGISTRY_KEY = 'artemis:plugins:registry';
  private readonly PLUGIN_PREFIX = 'artemis:plugin:';

  constructor(pluginsDir?: string) {
    if (!pluginsDir) {
      // In development (local run), use relative path to avoid /app permission issues
      // In production (Docker), use /app/plugins
      if (process.env.NODE_ENV === 'development' || process.env.DEV_MODE === 'true') {
        this.pluginsDir = path.join(process.cwd(), 'plugins');
      } else {
        this.pluginsDir = '/app/plugins';
      }
    } else {
      this.pluginsDir = pluginsDir;
    }
  }

  /**
   * Start watching the plugins directory
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('⚠️  Hot-watcher is already running');
      return;
    }

    try {
      // Ensure plugins directory exists
      await fs.mkdir(this.pluginsDir, { recursive: true });

      logger.info({ pluginsDir: this.pluginsDir }, '🔥 Starting hot-watcher...');

      // Initialize watcher
      this.watcher = chokidar.watch(this.pluginsDir, {
        ignored: /(^|[\/\\])\../, // Ignore dotfiles
        persistent: true,
        ignoreInitial: false,
        depth: 2, // Watch 2 levels deep (plugins/plugin-name/plugin.json)
        awaitWriteFinish: {
          stabilityThreshold: 1000, // Wait 1s after file stops changing
          pollInterval: 100,
        },
      });

      // Set up event handlers
      this.watcher
        .on('add', (filePath) => this.onFileAdded(filePath))
        .on('change', (filePath) => this.onFileChanged(filePath))
        .on('unlink', (filePath) => this.onFileDeleted(filePath))
        .on('addDir', (dirPath) => this.onDirectoryAdded(dirPath))
        .on('unlinkDir', (dirPath) => this.onDirectoryDeleted(dirPath))
        .on('error', (error) => this.onError(error instanceof Error ? error : new Error(String(error))))
        .on('ready', () => this.onReady());

      this.isRunning = true;

      logger.info('✅ Hot-watcher started successfully');
    } catch (error: any) {
      logger.error({ error }, '❌ Failed to start hot-watcher');
      throw error;
    }
  }

  /**
   * Stop watching
   */
  async stop(): Promise<void> {
    if (!this.isRunning || !this.watcher) {
      logger.warn('⚠️  Hot-watcher is not running');
      return;
    }

    try {
      await this.watcher.close();
      this.watcher = null;
      this.isRunning = false;

      logger.info('🛑 Hot-watcher stopped');
    } catch (error: any) {
      logger.error({ error }, '❌ Failed to stop hot-watcher');
      throw error;
    }
  }

  /**
   * Handle file added event
   */
  private async onFileAdded(filePath: string): Promise<void> {
    try {
      const fileName = path.basename(filePath);

      // Only process plugin.json files
      if (fileName === 'plugin.json') {
        logger.info({ filePath }, '📦 New plugin detected');
        await this.processPluginManifest(filePath);
      }
    } catch (error: any) {
      logger.error({ error, filePath }, '❌ Error processing added file');
    }
  }

  /**
   * Handle file changed event
   */
  private async onFileChanged(filePath: string): Promise<void> {
    try {
      const fileName = path.basename(filePath);

      // Only process plugin.json files
      if (fileName === 'plugin.json') {
        logger.info({ filePath }, '🔄 Plugin manifest updated');
        await this.processPluginManifest(filePath);
      }
    } catch (error: any) {
      logger.error({ error, filePath }, '❌ Error processing changed file');
    }
  }

  /**
   * Handle file deleted event
   */
  private async onFileDeleted(filePath: string): Promise<void> {
    try {
      const fileName = path.basename(filePath);

      if (fileName === 'plugin.json') {
        const pluginDir = path.dirname(filePath);
        const pluginId = path.basename(pluginDir);

        logger.info({ pluginId, filePath }, '🗑️  Plugin removed');
        await this.removePlugin(pluginId);
      }
    } catch (error: any) {
      logger.error({ error, filePath }, '❌ Error processing deleted file');
    }
  }

  /**
   * Handle directory added event
   */
  private async onDirectoryAdded(dirPath: string): Promise<void> {
    // Skip root directory
    if (dirPath === this.pluginsDir) return;

    logger.info({ dirPath }, '📁 New plugin directory detected');
  }

  /**
   * Handle directory deleted event
   */
  private async onDirectoryDeleted(dirPath: string): Promise<void> {
    // Skip root directory
    if (dirPath === this.pluginsDir) return;

    const pluginId = path.basename(dirPath);
    logger.info({ pluginId, dirPath }, '🗑️  Plugin directory removed');
    await this.removePlugin(pluginId);
  }

  /**
   * Handle watcher error
   */
  private onError(error: Error): void {
    logger.error({ error }, '❌ Hot-watcher error');
  }

  /**
   * Handle watcher ready event (initial scan complete)
   */
  private onReady(): void {
    logger.info(
      { pluginCount: this.registry.size },
      '✅ Hot-watcher initial scan complete'
    );
  }

  /**
   * Process plugin.json manifest file
   */
  private async processPluginManifest(manifestPath: string): Promise<void> {
    try {
      // Read and parse manifest
      const manifestContent = await fs.readFile(manifestPath, 'utf-8');
      const manifest: PluginManifest = JSON.parse(manifestContent);

      // Validate manifest
      if (!manifest.name || !manifest.version) {
        logger.error({ manifestPath }, '❌ Invalid plugin manifest (missing name or version)');
        return;
      }

      const pluginId = manifest.name;
      const pluginDir = path.dirname(manifestPath);

      // Create registry entry
      const entry: PluginRegistryEntry = {
        id: pluginId,
        manifest,
        path: pluginDir,
        addedAt: new Date().toISOString(),
        lastModified: new Date().toISOString(),
        status: 'active',
      };

      // Store in local registry
      this.registry.set(pluginId, entry);

      // Push to Redis cache
      await this.pushToRedis(entry);

      // Emit WebSocket event
      await this.emitPluginEvent('PLUGIN_ADDED', entry);

      logger.info(
        { pluginId, pluginName: manifest.displayName },
        '✅ Plugin registered and cached'
      );
    } catch (error: any) {
      logger.error({ error, manifestPath }, '❌ Failed to process plugin manifest');
    }
  }

  /**
   * Remove plugin from registry and cache
   */
  private async removePlugin(pluginId: string): Promise<void> {
    try {
      // Remove from local registry
      const entry = this.registry.get(pluginId);
      this.registry.delete(pluginId);

      // Remove from Redis
      await this.removeFromRedis(pluginId);

      // Emit WebSocket event
      if (entry) {
        await this.emitPluginEvent('PLUGIN_REMOVED', entry);
      }

      logger.info({ pluginId }, '✅ Plugin removed from registry');
    } catch (error: any) {
      logger.error({ error, pluginId }, '❌ Failed to remove plugin');
    }
  }

  /**
   * Push plugin entry to Redis cache
   */
  private async pushToRedis(entry: PluginRegistryEntry): Promise<void> {
    try {
      const cacheService = await getCacheService();

      // Store individual plugin entry
      const pluginKey = `${this.PLUGIN_PREFIX}${entry.id}`;
      await cacheService.set(pluginKey, entry, 0); // No expiration

      // Update registry index (list of all plugin IDs)
      const registryIds = await this.getRegistryIds();
      if (!registryIds.includes(entry.id)) {
        registryIds.push(entry.id);
        await cacheService.set(this.REGISTRY_KEY, registryIds, 0);
      }

      logger.debug({ pluginId: entry.id }, '💾 Plugin cached in Redis');
    } catch (error: any) {
      logger.error({ error, pluginId: entry.id }, '❌ Failed to push to Redis');
      throw error;
    }
  }

  /**
   * Remove plugin from Redis cache
   */
  private async removeFromRedis(pluginId: string): Promise<void> {
    try {
      const cacheService = await getCacheService();

      // Remove individual plugin entry
      const pluginKey = `${this.PLUGIN_PREFIX}${pluginId}`;
      await cacheService.delete(pluginKey);

      // Update registry index
      const registryIds = await this.getRegistryIds();
      const updatedIds = registryIds.filter((id) => id !== pluginId);
      await cacheService.set(this.REGISTRY_KEY, updatedIds, 0);

      logger.debug({ pluginId }, '🗑️  Plugin removed from Redis');
    } catch (error: any) {
      logger.error({ error, pluginId }, '❌ Failed to remove from Redis');
      throw error;
    }
  }

  /**
   * Get all plugin IDs from Redis
   */
  private async getRegistryIds(): Promise<string[]> {
    try {
      const cacheService: any = await getCacheService();
      const ids = await cacheService.get(this.REGISTRY_KEY);
      return (typeof ids === 'string' ? JSON.parse(ids) : ids) || [];
    } catch (error: any) {
      logger.error({ error }, '❌ Failed to get registry IDs from Redis');
      return [];
    }
  }

  /**
   * Emit WebSocket event for plugin changes
   */
  private async emitPluginEvent(
    eventType: 'PLUGIN_ADDED' | 'PLUGIN_REMOVED' | 'PLUGIN_UPDATED',
    entry: PluginRegistryEntry
  ): Promise<void> {
    try {
      const pluginData = {
        id: entry.id,
        name: entry.manifest.displayName,
        description: entry.manifest.description,
        category: entry.manifest.category,
        version: entry.manifest.version,
        path: entry.path,
        status: entry.status,
        manifest: entry.manifest,
        timestamp: new Date().toISOString(),
      };

      // Use the appropriate WebSocket service method
      switch (eventType) {
        case 'PLUGIN_ADDED':
          websocketService.emitPluginAdded(pluginData);
          break;
        case 'PLUGIN_UPDATED':
          websocketService.emitPluginChanged(pluginData);
          break;
        case 'PLUGIN_REMOVED':
          websocketService.emitPluginRemoved(entry.id);
          break;
      }

      logger.debug({ eventType, pluginId: entry.id }, '📡 WebSocket event emitted');
    } catch (error: any) {
      logger.error({ error, eventType }, '❌ Failed to emit WebSocket event');
    }
  }

  /**
   * Get all plugins from registry
   */
  async getAllPlugins(): Promise<PluginRegistryEntry[]> {
    return Array.from(this.registry.values());
  }

  /**
   * Get plugin by ID
   */
  async getPlugin(pluginId: string): Promise<PluginRegistryEntry | null> {
    return this.registry.get(pluginId) || null;
  }

  /**
   * Get plugin from Redis cache
   */
  async getPluginFromCache(pluginId: string): Promise<PluginRegistryEntry | null> {
    try {
      const cacheService = await getCacheService();
      const pluginKey = `${this.PLUGIN_PREFIX}${pluginId}`;
      const cached = await cacheService.get(pluginKey);
      return typeof cached === 'string' ? JSON.parse(cached) : cached;
    } catch (error: any) {
      logger.error({ error, pluginId }, '❌ Failed to get plugin from cache');
      return null;
    }
  }

  /**
   * Get all plugins from Redis cache
   * Falls back to in-memory registry if cache is empty/failed
   */
  async getAllPluginsFromCache(): Promise<PluginRegistryEntry[]> {
    try {
      const cacheService = await getCacheService();
      const registryIds = await this.getRegistryIds();

      const plugins: PluginRegistryEntry[] = [];
      for (const id of registryIds) {
        const plugin = await this.getPluginFromCache(id);
        if (plugin) {
          plugins.push(plugin);
        }
      }

      // Fallback to in-memory registry if cache seems empty but we know we have plugins
      if (plugins.length === 0 && this.registry.size > 0) {
        logger.warn(
          { inMemoryCount: this.registry.size }, 
          '⚠️ Cache miss for plugin registry, using in-memory fallback'
        );
        return Array.from(this.registry.values());
      }

      return plugins;
    } catch (error: any) {
      logger.error({ error }, '❌ Failed to get plugins from cache');
      // Final fallback
      return Array.from(this.registry.values());
    }
  }

  /**
   * Force refresh registry from disk
   */
  async refreshRegistry(): Promise<void> {
    try {
      logger.info('🔄 Refreshing plugin registry...');

      // Clear current registry
      this.registry.clear();

      // Scan plugins directory
      const entries = await fs.readdir(this.pluginsDir, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.isDirectory()) {
          const manifestPath = path.join(this.pluginsDir, entry.name, 'plugin.json');

          try {
            await fs.access(manifestPath);
            await this.processPluginManifest(manifestPath);
          } catch {
            // Skip directories without plugin.json
          }
        }
      }

      logger.info(
        { pluginCount: this.registry.size },
        '✅ Plugin registry refreshed'
      );
    } catch (error: any) {
      logger.error({ error }, '❌ Failed to refresh registry');
      throw error;
    }
  }

  /**
   * Get watcher status
   */
  getStatus(): {
    isRunning: boolean;
    pluginCount: number;
    pluginsDir: string;
  } {
    return {
      isRunning: this.isRunning,
      pluginCount: this.registry.size,
      pluginsDir: this.pluginsDir,
    };
  }
}

/**
 * Singleton instance
 */
export const hotWatcherService = new HotWatcherService();

