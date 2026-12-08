/**
 * @fileoverview Plugin Instance Manager - Installation, Instances, Configuration (Enterprise)
 * @module services/plugin-instance.manager
 * 
 * This class extends PluginRegistryCore and adds:
 * - Instance lifecycle management (install, uninstall, toggle)
 * - Instance persistence to disk (instances.json)
 * - Automatic restoration of instances on server startup
 * - Background component code generation (non-blocking)
 * - Full error handling with auto-recovery from hot-watcher
 */

import {
  PluginManifest,
  PluginInstance,
  PluginRegistryEntry,
} from '../types/plugin.types.js';
import { logger } from '../config/logger.js';
import { componentVaultService } from '../features/installation/component-vault.service.js';
import { pluginLoader } from './plugin-loader.service.js';
import { PluginRegistryCore, selectVariant } from './plugin-registry.core.js';
import { db } from '../db/connection.js';
import { artemisPluginInstances } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import fs from 'fs/promises';
import path from 'path';

export class PluginInstanceManager extends PluginRegistryCore {
  protected instances: Map<string, PluginInstance> = new Map();
  private instancesFilePath: string;
  private isRestoring: boolean = false;

  constructor() {
    super();
    this.instancesFilePath = path.join(process.cwd(), '.artemis', 'instances.json');
    this.loadInstancesFromDisk().catch(err => {
      logger.error({ err }, 'Failed to load instances from disk on startup');
    });
  }

  /**
   * Load saved instances from disk (if exists)
   */
  private async loadInstancesFromDisk(): Promise<void> {
    try {
      await fs.mkdir(path.dirname(this.instancesFilePath), { recursive: true });
      const data = await fs.readFile(this.instancesFilePath, 'utf-8');
      const parsed: PluginInstance[] = JSON.parse(data);
      for (const inst of parsed) {
        // ensure timestamps are Date objects (they are strings in JSON)
        if (typeof inst.installedAt === 'string') inst.installedAt = inst.installedAt;
        if (typeof inst.updatedAt === 'string') inst.updatedAt = inst.updatedAt;
        this.instances.set(inst.id, inst);
      }
      logger.info({ count: parsed.length }, 'Plugin instances loaded from disk');
    } catch (err: any) {
      if (err.code !== 'ENOENT') {
        logger.error({ err }, 'Failed to load instances from disk');
      } else {
        logger.debug('No existing instances file, starting fresh');
      }
    }
  }

  /**
   * Persist all instances to disk + mirror to PostgreSQL (async, fire-and-forget)
   * DB mirror is best-effort and never throws.
   */
  private async persistInstances(): Promise<void> {
    try {
      const allInstances = Array.from(this.instances.values());
      await fs.writeFile(
        this.instancesFilePath,
        JSON.stringify(allInstances, null, 2),
        'utf-8'
      );
      logger.debug({ count: allInstances.length }, 'Instances persisted');
    } catch (err) {
      logger.error({ err }, 'Failed to persist instances');
    }
    await this.syncInstancesToDb();
  }

  /**
   * Map an instance to its DB row shape
   */
  private instanceToRow(instance: PluginInstance) {
    return {
      id: instance.id,
      pluginId: instance.pluginId,
      projectId: instance.projectId,
      owner: instance.owner ?? 'admin',
      manifest: instance.manifest as unknown as Record<string, unknown>,
      config: (instance.config ?? {}) as Record<string, unknown>,
      env: (instance.env ?? {}) as Record<string, unknown>,
      enabled: instance.enabled ?? true,
      status: instance.status,
      installedVersion: instance.installedVersion,
      installedAt: instance.installedAt,
      updatedAt: instance.updatedAt,
      variant: instance.variant ?? null,
    };
  }

  /**
   * Mirror all in-memory instances into PostgreSQL (upsert-only).
   * Deletes happen explicitly by id (uninstall) so multiple writers
   * (local dev + container) can share tables without wiping each other.
   * Best-effort, never throws.
   */
  private async syncInstancesToDb(): Promise<void> {
    if (!this.isDbReady()) return;
    try {
      for (const instance of this.instances.values()) {
        const row = this.instanceToRow(instance);
        const { id, ...rest } = row;
        await db
          .insert(artemisPluginInstances)
          .values(row)
          .onConflictDoUpdate({ target: artemisPluginInstances.id, set: rest });
      }
    } catch (error) {
      logger.warn({ error }, 'Instances → DB mirror failed (disk copy intact)');
    }
  }

  /**
   * Restore instances from PostgreSQL into memory.
   * Called on boot AFTER the DB connection is ready (see app.ts).
   * Merge rule: DB row wins when missing in memory or newer (updatedAt).
   */
  async restoreInstancesFromDatabase(): Promise<number> {
    if (!this.isDbReady()) {
      logger.warn('DB unavailable — instance restore skipped (disk copy in use)');
      return 0;
    }
    try {
      const rows = await db.select().from(artemisPluginInstances);
      let restored = 0;
      for (const row of rows) {
        const instance: PluginInstance = {
          id: row.id,
          pluginId: row.pluginId,
          manifest: row.manifest as unknown as PluginInstance['manifest'],
          config: (row.config as Record<string, any>) ?? {},
          env: (row.env as Record<string, string>) ?? {},
          enabled: row.enabled ?? true,
          status: (row.status as PluginInstance['status']) ?? 'installed',
          installedVersion: row.installedVersion,
          installedAt: row.installedAt,
          updatedAt: row.updatedAt,
          projectId: row.projectId,
          owner: (row as any).owner ?? 'admin',
          variant: row.variant ?? undefined,
        };
        const current = this.instances.get(instance.id);
        if (!current || (instance.updatedAt || '') >= (current.updatedAt || '')) {
          this.instances.set(instance.id, instance);
          restored++;
        }
      }
      // Backfill disk-only entries, then flush disk copy
      await this.syncInstancesToDb();
      try {
        await fs.writeFile(
          this.instancesFilePath,
          JSON.stringify(Array.from(this.instances.values()), null, 2),
          'utf-8'
        );
      } catch (error) {
        logger.error({ error }, 'Failed to flush instances to disk');
      }
      logger.info({ restored, total: this.instances.size }, 'Plugin instances restored from database');
      return restored;
    } catch (error) {
      logger.error({ error }, 'Failed to restore plugin instances from database');
      return 0;
    }
  }

  /**
   * Helper to ensure plugin entry has a valid manifest
   * Attempts to recover from hot-watcher if manifest is missing
   */
  private async ensureValidPluginEntry(pluginId: string): Promise<PluginRegistryEntry> {
    let entry = await this.getPlugin(pluginId);
    if (!entry) {
      throw new Error(`Plugin ${pluginId} not found in registry`);
    }
    if (!entry.manifest || !entry.manifest.version) {
      logger.warn({ pluginId }, 'Plugin entry has incomplete manifest, attempting recovery from hot-watcher');
      const { hotWatcherService } = await import('./hot-watcher/index.js');
      const hotPlugins = await hotWatcherService.getAllPluginsFromCache();
      const hotPlugin = hotPlugins.find(p => p.id === pluginId);
      if (hotPlugin && hotPlugin.manifest && hotPlugin.manifest.version) {
        // re-register with correct manifest
        entry = await this.registerPlugin(hotPlugin.manifest, entry.sourceType, entry.sourceUrl);
        logger.info({ pluginId }, 'Plugin entry recovered from hot-watcher');
      } else {
        throw new Error(`Plugin ${pluginId} has invalid registry entry and cannot be recovered`);
      }
    }
    return entry;
  }

  /**
   * Generate and store bundled code for a plugin in the vault (non-blocking)
   */
  private async ensureComponentCodeInVault(pluginId: string, sourceType: string, sourceUrl: string): Promise<void> {
    try {
      const existingCode = await componentVaultService.retrieve(pluginId);
      if (existingCode) {
        logger.debug({ pluginId }, 'Component code already exists in vault');
        return;
      }
      logger.info({ pluginId, sourceType, sourceUrl }, 'Generating bundled code for plugin');
      const bundledCode = await pluginLoader.getBundledCode?.(pluginId, sourceType, sourceUrl);
      if (bundledCode) {
        await componentVaultService.store(pluginId, bundledCode);
        logger.info({ pluginId }, 'Component code stored in vault successfully');
      } else {
        logger.warn({ pluginId }, 'No bundled code generated for plugin');
      }
    } catch (error) {
      logger.error({ error, pluginId }, 'Failed to generate bundled code for plugin (non-critical)');
    }
  }

  /**
   * Install a new plugin instance
   */
  async installPlugin(
    pluginId: string,
    projectId: string,
    config: Record<string, any> = {},
    env: Record<string, string> = {},
    variant?: string,
    owner = 'admin'
  ): Promise<PluginInstance> {
    const entry = await this.ensureValidPluginEntry(pluginId);
    const manifest = entry.manifest;

    // Optional compatibility check – disabled for MVP
    // const compatibility = await this.checkCompatibility(manifest);
    // if (!compatibility.compatible) {
    //   throw new Error(`Plugin incompatible: ${compatibility.issues.join(', ')}`);
    // }

    const instance: PluginInstance = {
      id: `plugin-instance-${Date.now()}`,
      pluginId,
      manifest,
      config,
      env,
      enabled: true,
      status: 'installed',           // set directly to installed, no async delay
      installedVersion: manifest.version,
      installedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      projectId,
      owner,
      variant,
    };

    this.instances.set(instance.id, instance);
    await this.persistInstances();

    // Fire-and-forget component code generation (do not block installation)
    this.ensureComponentCodeInVault(pluginId, entry.sourceType, entry.sourceUrl).catch(err => {
      logger.error({ err, pluginId, instanceId: instance.id }, 'Background code generation failed');
    });

    logger.info({ instanceId: instance.id, pluginId, projectId, variant }, 'Plugin instance installed');
    return instance;
  }

  /**
   * Uninstall an existing plugin instance
   */
  async uninstallPlugin(instanceId: string): Promise<void> {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Plugin instance ${instanceId} not found`);
    }
    this.instances.delete(instanceId);
    await this.persistInstances();
    if (this.isDbReady()) {
      try {
        await db.delete(artemisPluginInstances).where(eq(artemisPluginInstances.id, instanceId));
      } catch (error) {
        logger.warn({ error, instanceId }, 'Instance row delete failed (disk copy removed)');
      }
    }
    logger.info({ instanceId, pluginId: instance.pluginId }, 'Plugin instance uninstalled');
  }

  /**
   * Toggle enabled status of an instance (persisted)
   */
  async togglePluginInstance(instanceId: string, enabled: boolean): Promise<PluginInstance> {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Plugin instance ${instanceId} not found`);
    }
    instance.enabled = enabled;
    instance.updatedAt = new Date().toISOString();
    this.instances.set(instanceId, instance);
    await this.persistInstances();
    logger.info({ instanceId, enabled }, 'Plugin instance toggled');
    return instance;
  }

  /**
   * Get a single plugin instance by ID
   */
  getPluginInstance(instanceId: string): PluginInstance | null {
    return this.instances.get(instanceId) || null;
  }

  /**
   * List plugin instances for a project, optionally filtered by A/B variant
   */
  listPluginInstances(projectId: string, variant?: string, userId?: string, includeDisabled: boolean = true, owner?: string): PluginInstance[] {
    const resolvedVariant = variant ?? (userId ? selectVariant(userId, projectId) : undefined);
    return Array.from(this.instances.values()).filter((i) => {
      if (i.projectId !== projectId) return false;
      // Multitenancy: when an owner is given, only their installs (admins pass none).
      if (owner && (i.owner ?? 'admin') !== owner) return false;
    if (!includeDisabled && !i.enabled) return false;
    if (resolvedVariant) {
      if (i.variant) {
        return i.variant.toUpperCase() === resolvedVariant.toUpperCase();
      }
      return true;
    }
    return true;
  });
}

  /**
   * Update configuration of an instance
   */
  async updatePluginConfig(instanceId: string, config: Record<string, any>): Promise<PluginInstance> {
    const instance = this.instances.get(instanceId);
    if (!instance) {
      throw new Error(`Plugin instance ${instanceId} not found`);
    }
    instance.config = { ...instance.config, ...config };
    instance.updatedAt = new Date().toISOString();
    this.instances.set(instanceId, instance);
    await this.persistInstances();
    logger.info({ instanceId }, 'Plugin config updated');
    return instance;
  }

  /**
   * Force regenerate component code for a plugin (if vault missing)
   */
  async regenerateComponentCode(pluginId: string): Promise<boolean> {
    const entry = this.getRegistryEntry(pluginId);
    if (!entry) {
      throw new Error(`Plugin ${pluginId} not found in registry`);
    }
    try {
      const bundledCode = await pluginLoader.getBundledCode?.(pluginId, entry.sourceType, entry.sourceUrl);
      if (bundledCode) {
        await componentVaultService.store(pluginId, bundledCode);
        logger.info({ pluginId }, 'Component code regenerated');
        return true;
      }
      return false;
    } catch (error) {
      logger.error({ error, pluginId }, 'Failed to regenerate component code');
      throw error;
    }
  }

  /**
   * Restore all sidecars for instances that have a backend
   * (should be called after hot-watcher is ready)
   */
  async restoreSidecarsForAllInstances(): Promise<number> {
    let restored = 0;
    for (const instance of this.instances.values()) {
      const pluginEntry = await this.getPlugin(instance.pluginId);
      if (pluginEntry?.manifest?.backend?.enabled) {
        try {
          const { sidecarManager } = await import('../features/backend-sidecar/sidecar-manager.js');
          let pluginDir: string;
          if (pluginEntry.sourceType === 'local') {
            pluginDir = path.dirname(pluginEntry.sourceUrl);
          } else {
            pluginDir = path.join(process.cwd(), '.artemis', 'plugins', pluginEntry.sourceType, instance.pluginId);
          }
          const bundledCode = await pluginLoader.getBundledBackendCode?.(pluginDir, pluginEntry.manifest);
          if (bundledCode) {
            sidecarManager.mountBackend(instance.pluginId, bundledCode);
            restored++;
          }
        } catch (err) {
          logger.error({ err, pluginId: instance.pluginId }, 'Failed to restore sidecar for instance');
        }
      }
    }
    logger.info({ restored, totalInstances: this.instances.size }, 'Sidecars restored');
    return restored;
  }

  /**
   * Get combined stats (registry + instances)
   */
  getFullStats() {
    const registryStats = this.getRegistryStats();
    const byProject: Record<string, number> = {};
    for (const instance of this.instances.values()) {
      byProject[instance.projectId] = (byProject[instance.projectId] || 0) + 1;
    }
    return {
      registry: registryStats,
      instances: {
        total: this.instances.size,
        byProject,
      },
    };
  }
}