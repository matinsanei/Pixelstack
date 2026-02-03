/**
 * @fileoverview Component Vault Service
 * @module services/component-vault
 * 
 * Database persistence layer for component code
 */

import { createHash } from 'crypto';
import { logger } from '../config/logger.js';
import { db } from '../db/connection.js';
import { ComponentVault } from '../db/schema/components-vault.schema.js';

export interface VaultStoreOptions {
  componentName: string;
  rawJson: string;
  tsxCode: string;
  metadata?: {
    author?: string;
    version?: string;
    fileSize?: number;
  };
}

export class ComponentVaultService {
  /**
   * Calculate SHA-256 hash of component code
   */
  private calculateHash(code: string): string {
    return createHash('sha256').update(code).digest('hex');
  }

  /**
   * Store component in database (upsert operation)
   */
  async store(options: VaultStoreOptions): Promise<ComponentVault | null> {
    const { componentName, rawJson, tsxCode, metadata = {} } = options;

    try {
      const versionHash = this.calculateHash(tsxCode);
      const now = new Date();

      const vaultEntry = {
        component_name: componentName,
        raw_json: rawJson,
        tsx_code: tsxCode,
        version_hash: versionHash,
        metadata: {
          ...metadata,
          timestamp: now.toISOString(),
          fileSize: metadata.fileSize || Buffer.byteLength(tsxCode, 'utf-8')
        },
        created_at: now,
        updated_at: now
      };

      // Upsert operation (DEV_MODE safe)
      const result = await db.$client.unsafe(`
        INSERT INTO components_vault (component_name, raw_json, tsx_code, version_hash, metadata, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (component_name) 
        DO UPDATE SET 
          raw_json = EXCLUDED.raw_json,
          tsx_code = EXCLUDED.tsx_code,
          version_hash = EXCLUDED.version_hash,
          metadata = EXCLUDED.metadata,
          updated_at = EXCLUDED.updated_at
        RETURNING *
      `, [
        vaultEntry.component_name,
        vaultEntry.raw_json,
        vaultEntry.tsx_code,
        vaultEntry.version_hash,
        JSON.stringify(vaultEntry.metadata),
        vaultEntry.created_at,
        vaultEntry.updated_at
      ]);

      logger.info({
        component: componentName,
        hash: versionHash.slice(0, 8),
        size: vaultEntry.metadata.fileSize
      }, 'Component stored in vault');

      return (result?.[0] as any) || null;
    } catch (error) {
      logger.error({
        error,
        component: componentName
      }, 'Failed to store component in vault');

      // In DEV_MODE, return mock data
      if (process.env.DEV_MODE === 'true') {
        logger.debug('DEV_MODE: Returning mock vault entry');
        return {
          id: 'mock-uuid',
          component_name: componentName,
          raw_json: rawJson,
          tsx_code: tsxCode,
          version_hash: this.calculateHash(tsxCode),
          metadata: {
            ...metadata,
            timestamp: new Date().toISOString(),
            fileSize: Buffer.byteLength(tsxCode, 'utf-8')
          },
          created_at: new Date(),
          updated_at: new Date()
        } as ComponentVault;
      }

      return null;
    }
  }

  /**
   * Archive current version to history before update
   */
  async archiveToHistory(componentName: string): Promise<void> {
    try {
      // Get current version
      const current = await db.$client.unsafe<ComponentVault[]>(`
        SELECT * FROM components_vault WHERE component_name = $1
      `, [componentName]);

      if (!current || current.length === 0) {
        return;
      }

      // Copy to history table
      const currentItem = current[0];
      if (!currentItem) {
        throw new Error('Current component not found');
      }
      
      await db.$client.unsafe(`
        INSERT INTO components_vault_history (component_name, raw_json, tsx_code, version_hash, metadata, created_at)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [
        currentItem.component_name,
        currentItem.raw_json,
        currentItem.tsx_code,
        currentItem.version_hash,
        JSON.stringify(currentItem.metadata),
        new Date()
      ]);

      logger.debug({
        component: componentName
      }, 'Component archived to history');
    } catch (error) {
      logger.error({
        error,
        component: componentName
      }, 'Failed to archive component to history');
    }
  }

  /**
   * Retrieve component from vault
   */
  async retrieve(componentName: string): Promise<ComponentVault | null> {
    try {
      const result = await db.$client.unsafe<ComponentVault[]>(`
        SELECT * FROM components_vault WHERE component_name = $1
      `, [componentName]);

      return result?.[0] || null;
    } catch (error) {
      logger.error({
        error,
        component: componentName
      }, 'Failed to retrieve component from vault');
      return null;
    }
  }

  /**
   * List all components in vault
   */
  async listAll(): Promise<ComponentVault[]> {
    try {
      const result = await db.$client.unsafe<ComponentVault[]>(`
        SELECT * FROM components_vault ORDER BY updated_at DESC
      `);

      return result || [];
    } catch (error) {
      logger.error({ error }, 'Failed to list vault components');
      return [];
    }
  }

  /**
   * Get component version history
   */
  async getHistory(componentName: string, limit: number = 10): Promise<any[]> {
    try {
      const result = await db.$client.unsafe(`
        SELECT * FROM components_vault_history 
        WHERE component_name = $1 
        ORDER BY created_at DESC 
        LIMIT $2
      `, [componentName, limit]);

      return result || [];
    } catch (error) {
      logger.error({
        error,
        component: componentName
      }, 'Failed to get component history');
      return [];
    }
  }

  /**
   * Delete component from vault
   */
  async delete(componentName: string): Promise<boolean> {
    try {
      // Archive before deletion
      await this.archiveToHistory(componentName);

      // Delete from vault
      await db.$client.unsafe(`
        DELETE FROM components_vault WHERE component_name = $1
      `, [componentName]);

      logger.info({
        component: componentName
      }, 'Component deleted from vault');

      return true;
    } catch (error) {
      logger.error({
        error,
        component: componentName
      }, 'Failed to delete component from vault');
      return false;
    }
  }

  /**
   * Get vault statistics
   */
  async getStats(): Promise<{
    totalComponents: number;
    totalSize: number;
    historyCount: number;
  }> {
    try {
      const components = await this.listAll();
      const totalSize = components.reduce((sum, c) => {
        return sum + (c.metadata?.fileSize || 0);
      }, 0);

      // Get history count
      const historyResult = await db.$client.unsafe<[{ count: string }]>(`
        SELECT COUNT(*) as count FROM components_vault_history
      `);

      const historyCount = parseInt(historyResult?.[0]?.count || '0', 10);

      return {
        totalComponents: components.length,
        totalSize,
        historyCount
      };
    } catch (error) {
      logger.error({ error }, 'Failed to get vault stats');
      return {
        totalComponents: 0,
        totalSize: 0,
        historyCount: 0
      };
    }
  }
}

/**
 * Singleton instance
 */
export const componentVault = new ComponentVaultService();
