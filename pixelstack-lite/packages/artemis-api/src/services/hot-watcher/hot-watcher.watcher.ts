/**
 * Hot-Watcher File System Watcher (chokidar)
 * @module services/hot-watcher/watcher
 */

import chokidar, { FSWatcher } from 'chokidar';
import path from 'path';
import fs from 'fs/promises';
import { logger } from '../../config/logger.js';
import type { PluginManifest, PluginRegistryEntry } from './hot-watcher.types.js';
import { hotWatcherCache } from './hot-watcher.cache.js';
import { hotWatcherEvents } from './hot-watcher.events.js';

export class HotWatcherFileWatcher {
  private watcher: FSWatcher | null = null;
  private pluginsDir: string;
  private registry: Map<string, PluginRegistryEntry>;
  private onPluginAdded: (entry: PluginRegistryEntry) => void;
  private onPluginRemoved: (pluginId: string) => void;

  constructor(
    pluginsDir: string,
    registry: Map<string, PluginRegistryEntry>,
    onPluginAdded: (entry: PluginRegistryEntry) => void,
    onPluginRemoved: (pluginId: string) => void
  ) {
    this.pluginsDir = pluginsDir;
    this.registry = registry;
    this.onPluginAdded = onPluginAdded;
    this.onPluginRemoved = onPluginRemoved;
  }

  /**
   * Start watching the plugins directory
   */
  async start(): Promise<void> {
    if (this.watcher) {
      logger.warn('⚠️  Watcher is already running');
      return;
    }

    try {
      await fs.mkdir(this.pluginsDir, { recursive: true });
      logger.info({ pluginsDir: this.pluginsDir }, '🔥 Starting file watcher...');

      this.watcher = chokidar.watch(this.pluginsDir, {
        ignored: /(^|[\/\\])\../,
        persistent: true,
        ignoreInitial: false,
        depth: 2,
        awaitWriteFinish: {
          stabilityThreshold: 1000,
          pollInterval: 100,
        },
      });

      this.watcher
        .on('add', (filePath) => this.onFileAdded(filePath))
        .on('change', (filePath) => this.onFileChanged(filePath))
        .on('unlink', (filePath) => this.onFileDeleted(filePath))
        .on('addDir', (dirPath) => this.onDirectoryAdded(dirPath))
        .on('unlinkDir', (dirPath) => this.onDirectoryDeleted(dirPath))
        .on('error', (error) => this.onError(error))
        .on('ready', () => this.onReady());

      logger.info('✅ File watcher started successfully');
    } catch (error: any) {
      logger.error({ error }, '❌ Failed to start file watcher');
      throw error;
    }
  }

  /**
   * Stop watching
   */
  async stop(): Promise<void> {
    if (!this.watcher) {
      logger.warn('⚠️  Watcher is not running');
      return;
    }

    try {
      await this.watcher.close();
      this.watcher = null;
      logger.info('🛑 File watcher stopped');
    } catch (error: any) {
      logger.error({ error }, '❌ Failed to stop file watcher');
      throw error;
    }
  }

  /**
   * Handle file added event
   */
  private async onFileAdded(filePath: string): Promise<void> {
    try {
      if (path.basename(filePath) === 'plugin.json') {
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
      if (path.basename(filePath) === 'plugin.json') {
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
      if (path.basename(filePath) === 'plugin.json') {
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
  private onDirectoryAdded(dirPath: string): void {
    if (dirPath !== this.pluginsDir) {
      logger.info({ dirPath }, '📁 New plugin directory detected');
    }
  }

  /**
   * Handle directory deleted event
   */
  private async onDirectoryDeleted(dirPath: string): Promise<void> {
    if (dirPath !== this.pluginsDir) {
      const pluginId = path.basename(dirPath);
      logger.info({ pluginId, dirPath }, '🗑️  Plugin directory removed');
      await this.removePlugin(pluginId);
    }
  }

  /**
   * Handle watcher error (convert unknown to Error safely)
   */
  private onError(error: unknown): void {
    const err = error instanceof Error ? error : new Error(String(error));
    logger.error({ error: err }, '❌ File watcher error');
  }

  /**
   * Handle watcher ready event
   */
  private onReady(): void {
    logger.info({ pluginCount: this.registry.size }, '✅ File watcher initial scan complete');
  }

  /**
   * Process plugin.json manifest file
   */
  private async processPluginManifest(manifestPath: string): Promise<void> {
    try {
      const manifestContent = await fs.readFile(manifestPath, 'utf-8');
      const manifest: PluginManifest = JSON.parse(manifestContent);

      if (!manifest.name || !manifest.version) {
        logger.error({ manifestPath }, '❌ Invalid plugin manifest (missing name or version)');
        return;
      }

      const pluginId = manifest.name;
      const pluginDir = path.dirname(manifestPath);

      const entry: PluginRegistryEntry = {
        id: pluginId,
        manifest,
        path: pluginDir,
        addedAt: new Date().toISOString(),
        lastModified: new Date().toISOString(),
        status: 'active',
      };

      this.registry.set(pluginId, entry);
      await hotWatcherCache.pushToRedis(entry);
      await hotWatcherEvents.emitPluginEvent('PLUGIN_ADDED', entry);
      this.onPluginAdded(entry);

      logger.info({ pluginId, pluginName: manifest.displayName }, '✅ Plugin registered and cached');
    } catch (error: any) {
      logger.error({ error, manifestPath }, '❌ Failed to process plugin manifest');
    }
  }

  /**
   * Remove plugin from registry
   */
  private async removePlugin(pluginId: string): Promise<void> {
    try {
      const entry = this.registry.get(pluginId);
      this.registry.delete(pluginId);
      await hotWatcherCache.removeFromRedis(pluginId);

      if (entry) {
        await hotWatcherEvents.emitPluginEvent('PLUGIN_REMOVED', entry);
        this.onPluginRemoved(pluginId);
      }

      logger.info({ pluginId }, '✅ Plugin removed from registry');
    } catch (error: any) {
      logger.error({ error, pluginId }, '❌ Failed to remove plugin');
    }
  }

  /**
   * Get current status
   */
  getStatus(): { isRunning: boolean; pluginCount: number; pluginsDir: string } {
    return {
      isRunning: this.watcher !== null,
      pluginCount: this.registry.size,
      pluginsDir: this.pluginsDir,
    };
  }

  /**
   * Force refresh registry from disk
   */
  async refreshRegistry(): Promise<void> {
    try {
      logger.info('🔄 Refreshing plugin registry...');
      this.registry.clear();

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

      logger.info({ pluginCount: this.registry.size }, '✅ Plugin registry refreshed');
    } catch (error: any) {
      logger.error({ error }, '❌ Failed to refresh registry');
      throw error;
    }
  }
}