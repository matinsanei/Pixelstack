/**
 * Hot-Watcher Cache Operations (Redis)
 * @module services/hot-watcher/cache
 */

import { getCacheService } from '../cache.service.js';
import { logger } from '../../config/logger.js';
import type { PluginRegistryEntry } from './hot-watcher.types.js';

export class HotWatcherCache {
  private readonly REGISTRY_KEY = 'artemis:plugins:registry';
  private readonly PLUGIN_PREFIX = 'artemis:plugin:';

  /**
   * Push plugin entry to Redis cache
   */
  async pushToRedis(entry: PluginRegistryEntry): Promise<void> {
    try {
      const cacheService = await getCacheService();
      const pluginKey = `${this.PLUGIN_PREFIX}${entry.id}`;
      await cacheService.set(pluginKey, entry, 0);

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
  async removeFromRedis(pluginId: string): Promise<void> {
    try {
      const cacheService = await getCacheService();
      const pluginKey = `${this.PLUGIN_PREFIX}${pluginId}`;
      await cacheService.delete(pluginKey);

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
  async getRegistryIds(): Promise<string[]> {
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
   * Falls back to in-memory registry if cache is empty
   */
  async getAllPluginsFromCache(inMemoryRegistry: Map<string, PluginRegistryEntry>): Promise<PluginRegistryEntry[]> {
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

      if (plugins.length === 0 && inMemoryRegistry.size > 0) {
        logger.warn(
          { inMemoryCount: inMemoryRegistry.size },
          '⚠️ Cache miss for plugin registry, using in-memory fallback'
        );
        return Array.from(inMemoryRegistry.values());
      }

      return plugins;
    } catch (error: any) {
      logger.error({ error }, '❌ Failed to get plugins from cache');
      return Array.from(inMemoryRegistry.values());
    }
  }

  /**
   * Invalidate cache for a specific plugin
   */
  async invalidate(pluginId: string): Promise<void> {
    try {
      const cacheService = await getCacheService();
      if (cacheService && typeof cacheService.delete === 'function') {
        const pluginKey = `${this.PLUGIN_PREFIX}${pluginId}`;
        await cacheService.delete(pluginKey);
        logger.debug({ pluginId }, '✅ Plugin cache invalidated');
      } else {
        logger.warn({ pluginId }, '⚠️ Cache service not available, skipping invalidation');
      }
    } catch (error) {
      logger.error({ error, pluginId }, '❌ Failed to invalidate plugin cache');
    }
  }
}

export const hotWatcherCache = new HotWatcherCache();