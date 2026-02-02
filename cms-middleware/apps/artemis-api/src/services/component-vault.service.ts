/**
 * @fileoverview Component Vault Service
 * @module services/component-vault
 * 
 * Database persistence layer for component code
 */

import { createHash } from 'crypto';
import { logger } from '../config/logger.js';
import { db, type DB } from '../db/connection.js';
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
      const result = await db
        .insert('components_vault')
        .values(vaultEntry)
        .onConflict('component_name')
        .doUpdate(vaultEntry)
        .returning('*')
        .execute();

      logger.info({
        component: componentName,
        hash: versionHash.slice(0, 8),
        size: vaultEntry.metadata.fileSize
      }, 'Component stored in vault');

      return result?.[0] || null;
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
      const current = await db
        .select()
        .from('components_vault')
        .where('component_name', componentName)
        .execute();

      if (!current || current.length === 0) {
        return;
      }

      // Copy to history table
      await db
        .insert('components_vault_history')
        .values({
          component_name: current[0].component_name,
          raw_json: current[0].raw_json,
          tsx_code: current[0].tsx_code,
          version_hash: current[0].version_hash,
          metadata: current[0].metadata,
          created_at: new Date()
        })
        .execute();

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
      const result = await db
        .select()
        .from('components_vault')
        .where('component_name', componentName)
        .execute();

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
      const result = await db
        .select()
        .from('components_vault')
        .orderBy('updated_at', 'DESC')
        .execute();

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
      const result = await db
        .select()
        .from('components_vault_history')
        .where('component_name', componentName)
        .orderBy('created_at', 'DESC')
        .limit(limit)
        .execute();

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
      await db
        .delete()
        .from('components_vault')
        .where('component_name', componentName)
        .execute();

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
      const historyResult = await db
        .select('COUNT(*) as count')
        .from('components_vault_history')
        .execute();

      const historyCount = historyResult?.[0]?.count || 0;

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
