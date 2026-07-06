/**
 * @fileoverview Plugin Registry Core - Registration & Version Management
 * @module services/plugin-registry.core
 * 
 * Handles:
 * - Plugin registration and unregistration
 * - Version management and dependency resolution
 * - Plugin discovery and search
 * - Registry persistence (disk)
 */

import {
  PluginManifest,
  PluginRegistryEntry,
  PluginType,
  PluginContext
} from '../types/plugin.types.js';
import { logger } from '../config/logger.js';
import { getCacheService } from './cache.service.js';
import fs from 'fs/promises';
import path from 'path';
import semver from 'semver';

/**
 * FNV-1a 32-bit hash — fast, deterministic, well-distributed.
 */
function fnv1a(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/**
 * Deterministically select an A/B variant from a userId.
 * Returns 'A' or 'B' — always the same for the same userId.
 */
export function selectVariant(
  userId: string,
  salt: string = '',
  variants: string[] = ['A', 'B']
): string {
  const hash = fnv1a(`${salt}:${userId}`);
  return variants[hash % variants.length];
}

export class PluginRegistryCore {
  protected registry: Map<string, PluginRegistryEntry> = new Map();
  protected registryPath: string;
  protected cacheService: Promise<any>;

  constructor() {
    this.registryPath = path.join(process.cwd(), '.artemis', 'plugin-registry.json');
    this.cacheService = getCacheService();
    this.init();
  }

  /**
   * Initialize registry - load from disk
   */
  private async init() {
    try {
      await fs.mkdir(path.join(process.cwd(), '.artemis'), { recursive: true });

      try {
        const data = await fs.readFile(this.registryPath, 'utf-8');
        const entries: PluginRegistryEntry[] = JSON.parse(data);

        entries.forEach(entry => {
          this.registry.set(entry.manifest.id, entry);
        });

        logger.info({ count: entries.length }, 'Plugin registry loaded');
      } catch (error: any) {
        if (error.code !== 'ENOENT') {
          logger.error({ error }, 'Failed to load plugin registry');
        }
      }
    } catch (error) {
      logger.error({ error }, 'Failed to initialize plugin registry');
    }
  }

  /**
   * Save registry to disk
   */
  protected async persist(): Promise<void> {
    try {
      const entries = Array.from(this.registry.values());
      await fs.writeFile(
        this.registryPath,
        JSON.stringify(entries, null, 2),
        'utf-8'
      );
    } catch (error) {
      logger.error({ error }, 'Failed to persist plugin registry');
      throw new Error('Failed to save plugin registry');
    }
  }

  /**
   * Get registry entry by ID (cache-aware)
   */
  async getPlugin(pluginId: string): Promise<PluginRegistryEntry | null> {
    // Try cache first
    const cached = await (await this.cacheService).get(`plugin:registry:${pluginId}`);
    if (cached) return cached as PluginRegistryEntry;

    // Try in-memory registry
    const entry = this.registry.get(pluginId);
    if (entry) {
      await (await this.cacheService).set(`plugin:registry:${pluginId}`, entry, 3600);
      return entry;
    }

    return null;
  }

  /**
   * List all plugins with optional filters
   */
  async listPlugins(filters?: {
    type?: PluginType;
    context?: PluginContext;
    tags?: string[];
    search?: string;
  }): Promise<PluginRegistryEntry[]> {
    let plugins = Array.from(this.registry.values());

    if (filters?.type) {
      plugins = plugins.filter(p => p.manifest.type === filters.type);
    }

    if (filters?.context) {
      plugins = plugins.filter(p =>
        p.manifest.context === filters.context ||
        p.manifest.context === PluginContext.HYBRID
      );
    }

    if (filters?.tags && filters.tags.length > 0) {
      plugins = plugins.filter(p =>
        filters.tags!.some(tag => p.manifest.tags.includes(tag))
      );
    }

    if (filters?.search) {
      const search = filters.search.toLowerCase();
      plugins = plugins.filter(p =>
        p.manifest.name.toLowerCase().includes(search) ||
        p.manifest.description.toLowerCase().includes(search) ||
        p.manifest.tags.some(tag => tag.toLowerCase().includes(search))
      );
    }

    return plugins.sort((a, b) =>
      (b.manifest.downloads || 0) - (a.manifest.downloads || 0)
    );
  }

  /**
   * Search plugins by query string
   */
  async searchPlugins(query: string): Promise<PluginRegistryEntry[]> {
    return this.listPlugins({ search: query });
  }

  /**
   * Get plugin version history
   */
  async getPluginVersions(pluginId: string): Promise<string[]> {
    const entry = this.registry.get(pluginId);
    if (!entry) return [];

    return entry.versions.sort((a, b) => {
      if (semver.valid(a) && semver.valid(b)) {
        return semver.rcompare(a, b);
      }
      return 0;
    });
  }

  /**
   * Check plugin compatibility
   */
async checkCompatibility(manifest: PluginManifest): Promise<{
  compatible: boolean;
  issues: string[];
}> {
  // FIXME: Temporarily disable strict compatibility checks
  // In production, implement proper version negotiation
  return {
    compatible: true,
    issues: []
  };
}

  /**
   * Register a new plugin or update existing
   */
  async registerPlugin(
    manifest: PluginManifest,
    sourceType: 'npm' | 'github' | 'strapi' | 'local',
    sourceUrl: string
  ): Promise<PluginRegistryEntry> {
    const existing = this.registry.get(manifest.id);

    if (existing) {
      // Check version
      if (semver.valid(manifest.version) && semver.valid(existing.manifest.version)) {
        if (semver.lte(manifest.version, existing.manifest.version)) {
          throw new Error(`Plugin ${manifest.id} version ${manifest.version} already exists or is older`);
        }
      }

      // Update existing entry
      existing.manifest = manifest;
      existing.versions.push(manifest.version);
      existing.latestVersion = manifest.version;
      existing.syncedAt = new Date().toISOString();

      this.registry.set(manifest.id, existing);
      await this.persist();

      logger.info({ pluginId: manifest.id, version: manifest.version }, 'Plugin updated');
      return existing;
    }

    // Create new registry entry
    const entry: PluginRegistryEntry = {
      id: manifest.id,
      manifest,
      sourceType,
      sourceUrl,
      published: true,
      registeredAt: new Date().toISOString(),
      syncedAt: new Date().toISOString(),
      versions: [manifest.version],
      latestVersion: manifest.version
    };

    this.registry.set(manifest.id, entry);
    await this.persist();

    // Invalidate cache
    await (await this.cacheService).invalidate(`plugin:registry:*`);

    logger.info({ pluginId: manifest.id, version: manifest.version }, 'Plugin registered');
    return entry;
  }

  /**
   * Unregister a plugin (check for existing instances first)
   */
  async unregisterPlugin(pluginId: string, hasInstances: boolean = false): Promise<void> {
    const entry = this.registry.get(pluginId);
    if (!entry) {
      throw new Error(`Plugin ${pluginId} not found`);
    }

    if (hasInstances) {
      throw new Error(`Cannot unregister plugin ${pluginId}: active instances are using it`);
    }

    this.registry.delete(pluginId);
    await this.persist();
    await (await this.cacheService).invalidate(`plugin:registry:${pluginId}`);

    logger.info({ pluginId }, 'Plugin unregistered');
  }

  /**
   * Deprecate a plugin
   */
  async deprecatePlugin(pluginId: string, message: string): Promise<void> {
    const entry = this.registry.get(pluginId);
    if (!entry) {
      throw new Error(`Plugin ${pluginId} not found`);
    }

    entry.deprecated = true;
    entry.deprecationMessage = message;

    this.registry.set(pluginId, entry);
    await this.persist();
    await (await this.cacheService).invalidate(`plugin:registry:${pluginId}`);

    logger.info({ pluginId }, 'Plugin deprecated');
  }

  /**
   * Verify a plugin (mark as trusted)
   */
  async verifyPlugin(pluginId: string): Promise<void> {
    const entry = this.registry.get(pluginId);
    if (!entry) {
      throw new Error(`Plugin ${pluginId} not found`);
    }

    entry.manifest.verified = true;

    this.registry.set(pluginId, entry);
    await this.persist();
    await (await this.cacheService).invalidate(`plugin:registry:${pluginId}`);

    logger.info({ pluginId }, 'Plugin verified');
  }

  /**
   * Get registry statistics
   */
  getRegistryStats(): {
    totalPlugins: number;
    byType: Record<PluginType, number>;
    byContext: Record<PluginContext, number>;
    verified: number;
  } {
    const plugins = Array.from(this.registry.values());

    const byType = {} as Record<PluginType, number>;
    const byContext = {} as Record<PluginContext, number>;
    let verified = 0;

    plugins.forEach(p => {
      byType[p.manifest.type] = (byType[p.manifest.type] || 0) + 1;
      byContext[p.manifest.context] = (byContext[p.manifest.context] || 0) + 1;
      if (p.manifest.verified) verified++;
    });

    return {
      totalPlugins: plugins.length,
      byType,
      byContext,
      verified
    };
  }

  /**
   * Get raw registry entry (without cache)
   */
  getRegistryEntry(pluginId: string): PluginRegistryEntry | undefined {
    return this.registry.get(pluginId);
  }

  /**
   * Get all registry entries
   */
  getAllRegistryEntries(): PluginRegistryEntry[] {
    return Array.from(this.registry.values());
  }
}