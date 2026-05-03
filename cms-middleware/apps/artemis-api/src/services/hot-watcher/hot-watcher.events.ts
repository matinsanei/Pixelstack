/**
 * Hot-Watcher WebSocket Events
 * @module services/hot-watcher/events
 */

import { websocketService } from '../websocket.service.js';
import { logger } from '../../config/logger.js';
import type { PluginRegistryEntry, PluginEventType, PluginEventPayload } from './hot-watcher.types.js';

export class HotWatcherEvents {
  /**
   * Emit WebSocket event for plugin changes
   */
  async emitPluginEvent(eventType: PluginEventType, entry: PluginRegistryEntry): Promise<void> {
    try {
      const pluginData: PluginEventPayload = {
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
}

export const hotWatcherEvents = new HotWatcherEvents();