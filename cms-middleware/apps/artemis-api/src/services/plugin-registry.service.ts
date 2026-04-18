/**
 * @fileoverview Plugin Registry Service
 * @module services/plugin-registry
 * 
 * AWS-GRADE ORCHESTRATOR: Central Plugin Registration & Management
 * 
 * This service handles:
 * - Plugin registration and validation
 * - Version management and dependency resolution
 * - Plugin discovery and search
 * - Plugin lifecycle management
 * 
 * Think of this as the "NPM for Artemis Plugins"
 * 
 * @version 0.7.0
 */

import {
  PluginManifest,
  PluginInstance,
  PluginRegistryEntry,
  PluginManifestSchema,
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
 * Used for consistent A/B variant bucketing: same userId always → same variant.
 */
function fnv1a(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0; // 32-bit integer multiply
  }
  return hash;
}

/**
 * Deterministically select an A/B variant from a userId.
 * Returns 'A' or 'B' — always the same for the same userId.
 *
 * @param userId   - User/session identifier
 * @param salt     - Project ID salt to prevent cross-project correlation
 * @param variants - Available variants (default: ['A', 'B'])
 */
export function selectVariant(
  userId: string,
  salt: string = '',
  variants: string[] = ['A', 'B']
): string {
  const hash = fnv1a(`${salt}:${userId}`);
  return variants[hash % variants.length];
}

export class PluginRegistryService {
  private static instance: PluginRegistryService;
  private registry: Map<string, PluginRegistryEntry> = new Map();
  private instances: Map<string, PluginInstance> = new Map();
  private registryPath: string;
  private cacheService: Promise<any>;

  private constructor() {
    this.registryPath = path.join(process.cwd(), '.artemis', 'plugin-registry.json');
    this.cacheService = getCacheService();
    this.init();
  }

  public static getInstance(): PluginRegistryService {
    if (!PluginRegistryService.instance) {
      PluginRegistryService.instance = new PluginRegistryService();
    }
    return PluginRegistryService.instance;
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
  private async persist() {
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
   * Register a new plugin
   */
  async registerPlugin(
    manifest: PluginManifest,
    sourceType: 'npm' | 'github' | 'strapi' | 'local',
    sourceUrl: string
  ): Promise<PluginRegistryEntry> {
    // Validate manifest
    const validation = PluginManifestSchema.safeParse(manifest);
    if (!validation.success) {
      logger.error({ errors: validation.error.issues }, 'Invalid plugin manifest');
      throw new Error(`Invalid plugin manifest: ${validation.error.issues[0].message}`);
    }

    // Check if plugin already exists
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
      id: manifest.id, // Use manifest.id directly for consistency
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
   * Unregister a plugin
   */
  async unregisterPlugin(pluginId: string): Promise<void> {
    const entry = this.registry.get(pluginId);
    if (!entry) {
      throw new Error(`Plugin ${pluginId} not found`);
    }

    // Check if any instances are using this plugin
    const instances = Array.from(this.instances.values()).filter(
      i => i.pluginId === pluginId
    );

    if (instances.length > 0) {
      throw new Error(`Cannot unregister plugin ${pluginId}: ${instances.length} instances are using it`);
    }

    this.registry.delete(pluginId);
    await this.persist();
    await (await this.cacheService).invalidate(`plugin:registry:${pluginId}`);

    logger.info({ pluginId }, 'Plugin unregistered');
  }

  /**
   * Get plugin by ID (with hot-watcher fallback)
   */
  async getPlugin(pluginId: string, tryHotWatcher: boolean = true): Promise<PluginRegistryEntry | null> {
    // Try cache first
    const cached = await (await this.cacheService).get(`plugin:registry:${pluginId}`);
    if (cached) return cached;

    // Try in-memory registry
    let entry = this.registry.get(pluginId);
    
    if (entry) {
      await (await this.cacheService).set(`plugin:registry:${pluginId}`, entry, 3600);
      return entry;
    }

    // If not found and hot-watcher fallback is enabled, return null
    // The caller should handle hot-watcher lookup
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
   * Search plugins
   */
  async searchPlugins(query: string): Promise<PluginRegistryEntry[]> {
    return this.listPlugins({ search: query });
  }

  /**
   * Get plugin versions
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
    const issues: string[] = [];

    // Check Artemis version
    const artemisVersion = process.env.ARTEMIS_VERSION || '0.7.0';
    if (semver.valid(manifest.artemisVersion) && semver.valid(artemisVersion)) {
      if (!semver.satisfies(artemisVersion, manifest.artemisVersion)) {
        issues.push(`Artemis version ${artemisVersion} does not satisfy ${manifest.artemisVersion}`);
      }
    }

    // Check dependency conflicts
    for (const dep of manifest.dependencies) {
      const installedPlugins = Array.from(this.instances.values());
      for (const installed of installedPlugins) {
        const conflict = installed.manifest.dependencies.find(
          d => d.package === dep.package && d.version !== dep.version
        );

        if (conflict) {
          issues.push(`Dependency conflict: ${dep.package} (requires ${dep.version}, ${installed.manifest.name} requires ${conflict.version})`);
        }
      }
    }

    return {
      compatible: issues.length === 0,
      issues
    };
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
   * Install plugin instance
   */
  async installPlugin(
    pluginId: string,
    projectId: string,
    config: Record<string, any>,
    env: Record<string, string>,
    variant?: string
  ): Promise<PluginInstance> {
    const entry = await this.getPlugin(pluginId);
    if (!entry) {
      throw new Error(`Plugin ${pluginId} not found in registry`);
    }

    // Check compatibility
    const compatibility = await this.checkCompatibility(entry.manifest);
    if (!compatibility.compatible) {
      throw new Error(`Plugin incompatible: ${compatibility.issues.join(', ')}`);
    }

    // Validate config
    for (const configField of entry.manifest.configSchema) {
      if (configField.required && !(configField.name in config)) {
        throw new Error(`Missing required config field: ${configField.name}`);
      }
    }

    // Validate env variables
    for (const envVar of entry.manifest.envVariables) {
      if (envVar.required && !(envVar.name in env)) {
        throw new Error(`Missing required environment variable: ${envVar.name}`);
      }
    }

    const instance: PluginInstance = {
      id: `plugin-instance-${Date.now()}`,
      pluginId,
      manifest: entry.manifest,
      config,
      env,
      enabled: true,
      status: 'installing',
      installedVersion: entry.manifest.version,
      installedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      projectId,
      variant
    };

    this.instances.set(instance.id, instance);

    // Simulate installation
    setTimeout(async () => {
      instance.status = 'installed';
      this.instances.set(instance.id, instance);
      logger.info({ instanceId: instance.id, pluginId }, 'Plugin installed');
    }, 1000);

    return instance;
  }

  /**
   * Uninstall plugin instance
   */
  async uninstallPlugin(instanceId: string): Promise<void> {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Plugin instance ${instanceId} not found`);
    }

    instance.status = 'uninstalling';
    this.instances.set(instanceId, instance);

    // Simulate uninstallation
    setTimeout(() => {
      this.instances.delete(instanceId);
      logger.info({ instanceId }, 'Plugin uninstalled');
    }, 1000);
  }

  /**
   * Get plugin instance
   */
  getPluginInstance(instanceId: string): PluginInstance | null {
    return this.instances.get(instanceId) || null;
  }

  /**
   * List plugin instances for a project.
   *
   * If `userId` is provided, Artemis automatically selects an A/B variant
   * using FNV-1a hashing — deterministic and consistent per user.
   *
   * Precedence:
   *   1. If `variant` is explicitly passed → use it directly (for admin previews)
   *   2. If `userId` is passed → hash to A or B automatically
   *   3. If neither → return all instances (fallback / legacy mode)
   *
   * Instance inclusion logic:
   *   - Instances with NO variant  → included in all variant responses ("default" layer)
   *   - Instances WITH variant 'A' → only included when resolved variant is 'A'
   *   - Instances WITH variant 'B' → only included when resolved variant is 'B'
   */
  listPluginInstances(
    projectId: string,
    variant?: string,
    userId?: string
  ): PluginInstance[] {
    // Resolve variant: explicit > userId hash > undefined
    const resolvedVariant =
      variant ??
      (userId ? selectVariant(userId, projectId) : undefined);

    return Array.from(this.instances.values()).filter((i) => {
      if (i.projectId !== projectId || !i.enabled) return false;

      if (resolvedVariant) {
        // Include if: no variant (default layer) OR matches the resolved variant
        if (i.variant) {
          return i.variant.toUpperCase() === resolvedVariant.toUpperCase();
        }
        return true; // instance has no variant → always include (default layer)
      }

      // No variant context → return everything (legacy / admin list mode)
      return true;
    });
  }

  /**
   * Update plugin instance config
   */
  async updatePluginConfig(
    instanceId: string,
    config: Record<string, any>
  ): Promise<PluginInstance> {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Plugin instance ${instanceId} not found`);
    }

    instance.config = { ...instance.config, ...config };
    instance.updatedAt = new Date().toISOString();

    this.instances.set(instanceId, instance);

    logger.info({ instanceId }, 'Plugin config updated');
    return instance;
  }

  /**
   * Get plugin stats
   */
  getRegistryStats(): {
    totalPlugins: number;
    totalInstances: number;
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
      totalInstances: this.instances.size,
      byType,
      byContext,
      verified
    };
  }
}

export const pluginRegistry = PluginRegistryService.getInstance();
