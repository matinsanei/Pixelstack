/**
 * Hot-Watcher Service - Main Orchestrator
 * @module services/hot-watcher/service
 *
 * Watches plugins directory for changes, maintains registry,
 * and orchestrates cache and WebSocket events.
 */

import { logger } from "../../config/logger.js";
import type {
  PluginRegistryEntry,
  WatcherStatus,
} from "./hot-watcher.types.js";
import { hotWatcherCache } from "./hot-watcher.cache.js";
import { HotWatcherFileWatcher } from "./hot-watcher.watcher.js";
import path from "path";

export class HotWatcherService {
  private pluginsDir: string;
  private registry: Map<string, PluginRegistryEntry> = new Map();
  private fileWatcher: HotWatcherFileWatcher | null = null;

  constructor(pluginsDir?: string) {
    if (!pluginsDir) {
      if (
        process.env.NODE_ENV === "development" ||
        process.env.DEV_MODE === "true"
      ) {
        this.pluginsDir = path.join(process.cwd(), "plugins");
      } else {
        this.pluginsDir = "/app/plugins";
      }
    } else {
      this.pluginsDir = pluginsDir;
    }
  }

  /**
   * Start the hot-watcher service
   */
  async start(): Promise<void> {
    if (this.fileWatcher) {
      logger.warn("⚠️  Hot-watcher is already running");
      return;
    }

    this.fileWatcher = new HotWatcherFileWatcher(
      this.pluginsDir,
      this.registry,
      (entry) => this.onPluginAdded(entry),
      (pluginId) => this.onPluginRemoved(pluginId),
    );

    await this.fileWatcher.start();
    logger.info(
      { pluginsDir: this.pluginsDir },
      "✅ Hot-Watcher service started",
    );
  }

  /**
   * Stop the hot-watcher service
   */
  async stop(): Promise<void> {
    if (!this.fileWatcher) {
      logger.warn("⚠️  Hot-watcher is not running");
      return;
    }

    await this.fileWatcher.stop();
    this.fileWatcher = null;
    logger.info("🛑 Hot-Watcher service stopped");
  }

  /**
   * Callback when plugin is added
   */
  private onPluginAdded(entry: PluginRegistryEntry): void {
    logger.debug({ pluginId: entry.id }, "Plugin added callback triggered");
  }

  /**
   * Callback when plugin is removed
   */
  private onPluginRemoved(pluginId: string): void {
    logger.debug({ pluginId }, "Plugin removed callback triggered");
  }

  /**
   * Get all plugins from registry
   */
  async getAllPlugins(): Promise<PluginRegistryEntry[]> {
    return Array.from(this.registry.values());
  }

  /**
   * Get plugin by ID from memory
   */
  async getPlugin(pluginId: string): Promise<PluginRegistryEntry | null> {
    return this.registry.get(pluginId) || null;
  }

  /**
   * Get plugin from Redis cache
   */
  async getPluginFromCache(
    pluginId: string,
  ): Promise<PluginRegistryEntry | null> {
    return hotWatcherCache.getPluginFromCache(pluginId);
  }

  /**
   * Get all plugins from Redis cache
   */
  async getAllPluginsFromCache(): Promise<PluginRegistryEntry[]> {
    return hotWatcherCache.getAllPluginsFromCache(this.registry);
  }

  /**
   * Force refresh registry from disk
   */
  async refreshRegistry(): Promise<void> {
    if (!this.fileWatcher) {
      throw new Error("Hot-watcher not running");
    }
    await this.fileWatcher.refreshRegistry();
  }

  /**
   * Invalidate cache for a specific plugin
   */
  async invalidate(pluginId: string): Promise<void> {
    await hotWatcherCache.invalidate(pluginId);
  }

  /**
   * Get watcher status
   */
  getStatus(): WatcherStatus {
    if (this.fileWatcher) {
      return this.fileWatcher.getStatus();
    }
    return {
      isRunning: false,
      pluginCount: 0,
      pluginsDir: this.pluginsDir,
    };
  }
}

/**
 * Singleton instance
 */
export const hotWatcherService = new HotWatcherService();
