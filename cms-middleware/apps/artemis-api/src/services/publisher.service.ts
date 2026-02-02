/**
 * @fileoverview Component Publisher Service
 * @module services/publisher
 * 
 * Orchestrates complete publish flow:
 * 1. Generate code
 * 2. Write to disk (with backup)
 * 3. Store in database
 * 4. Update registry
 * 5. Notify WebSocket clients
 */

import { logger } from '../config/logger.js';
import { CodeGenerator } from '../codegen/generator.js';
import { diskManager, type RollbackEntry } from './disk-manager.service.js';
import { registryGenerator } from './registry-generator.service.js';
import { componentVault } from './component-vault.service.js';
import { websocketService } from './websocket.service.js';
import { saleorHydrator, type HydrationMapping } from './saleor-hydrator.service.js';
import { metricsService } from './metrics.service.js';
import type { CanvasState } from '../schemas/canvas.js';

export interface PublishOptions {
  componentName: string;
  canvasState: CanvasState;
  metadata?: {
    author?: string;
    version?: string;
  };
  enableBackup?: boolean;
  skipDatabase?: boolean;
}

export interface PublishResult {
  success: boolean;
  componentName: string;
  filePath: string;
  versionHash: string;
  backup?: RollbackEntry;
  registryUpdated: boolean;
  databaseStored: boolean;
  error?: string;
}

export class PublisherService {
  private generator: CodeGenerator;

  constructor() {
    this.generator = new CodeGenerator();
  }

  /**
   * Initialize publisher (ensures directories exist)
   */
  async initialize(): Promise<void> {
    await diskManager.initialize();
    logger.info('Publisher service initialized');
  }

  /**
   * Publish component (full flow)
   */
  async publish(options: PublishOptions): Promise<PublishResult> {
    const {
      componentName,
      canvasState,
      metadata = {},
      enableBackup = true,
      skipDatabase = false
    } = options;

    let backup: RollbackEntry | undefined;
    let filePath = '';
    let registryUpdated = false;
    let databaseStored = false;
    let versionHash = '';
    const startTime = Date.now();

    try {
      // Step 1: Auto-Hydrate Product Data (if ProductSource elements exist)
      let hydratedCanvasState = canvasState;
      const productMappings = this.extractProductMappings(canvasState);
      
      if (productMappings.length > 0) {
        logger.info({ 
          component: componentName, 
          mappingsCount: productMappings.length 
        }, 'Hydrating component with Saleor product data');
        
        hydratedCanvasState = await saleorHydrator.hydrateCanvasState(canvasState, productMappings);
      }

      // Step 2: Generate code
      logger.info({ component: componentName }, 'Starting publish flow');
      const codeGenStartTime = Date.now();
      const generatedCode = await this.generator.generate(hydratedCanvasState);
      const codeGenDuration = Date.now() - codeGenStartTime;

      // Performance Guard: Check component size
      const componentSizeKB = Buffer.byteLength(generatedCode, 'utf-8') / 1024;
      const SIZE_WARNING_THRESHOLD = 50; // KB
      const SIZE_ERROR_THRESHOLD = 100; // KB

      if (componentSizeKB > SIZE_ERROR_THRESHOLD) {
        logger.error({ 
          component: componentName, 
          sizeKB: componentSizeKB.toFixed(2),
          threshold: SIZE_ERROR_THRESHOLD
        }, '🚨 Component size exceeds critical threshold');
      } else if (componentSizeKB > SIZE_WARNING_THRESHOLD) {
        logger.warn({ 
          component: componentName, 
          sizeKB: componentSizeKB.toFixed(2),
          threshold: SIZE_WARNING_THRESHOLD
        }, '⚠️  Component size exceeds warning threshold');
      }

      logger.info({ 
        component: componentName,
        renderTimeMs: codeGenDuration,
        sizeKB: componentSizeKB.toFixed(2)
      }, 'Code generation metrics');

      // Record metrics
      metricsService.recordRenderTime(componentName, codeGenDuration, 'success');
      metricsService.recordComponentSize(componentName, Buffer.byteLength(generatedCode, 'utf-8'));

      // Step 2: Write to disk (atomic + backup)
      const writeResult = await diskManager.writeComponent({
        componentName,
        code: generatedCode,
        metadata,
        enableBackup
      });
      filePath = writeResult.filePath;
      backup = writeResult.backup || undefined;

      // Step 3: Store in database
      if (!skipDatabase) {
        try {
          const vaultEntry = await componentVault.store({
            componentName,
            rawJson: JSON.stringify(canvasState),
            tsxCode: generatedCode,
            metadata: {
              ...metadata,
              fileSize: Buffer.byteLength(generatedCode, 'utf-8')
            }
          });

          if (vaultEntry) {
            databaseStored = true;
            versionHash = vaultEntry.version_hash;
          }
        } catch (error) {
          logger.error({ error, component: componentName }, 'Database storage failed (non-fatal)');
        }
      }

      // Step 4: Update registry
      try {
        await registryGenerator.writeRegistry();
        registryUpdated = true;
      } catch (error) {
        logger.error({ error }, 'Registry update failed (non-fatal)');
      }

      // Step 5: Notify WebSocket clients (HMR)
      try {
        websocketService.notifyComponentUpdate(componentName, {
          code: generatedCode
        });
      } catch (error) {
        logger.error({ error }, 'WebSocket notification failed (non-fatal)');
      }

      logger.info({
        component: componentName,
        filePath,
        registryUpdated,
        databaseStored,
        hasBackup: !!backup
      }, 'Component published successfully');

      // Record successful publish
      metricsService.incrementPublish(componentName, 'success');

      return {
        success: true,
        componentName,
        filePath,
        versionHash,
        backup,
        registryUpdated,
        databaseStored
      };
    } catch (error: any) {
      // Record error metrics
      metricsService.incrementPublish(componentName, 'error');
      metricsService.incrementPublishError(componentName, error.name || 'UnknownError');

      logger.error({
        error,
        component: componentName
      }, 'Publish failed');

      // Attempt rollback if we have a backup
      if (backup) {
        try {
          await diskManager.rollback(backup);
          logger.info({ component: componentName }, 'Rollback completed after publish failure');
        } catch (rollbackError) {
          logger.error({ error: rollbackError }, 'Rollback failed');
        }
      }

      return {
        success: false,
        componentName,
        filePath,
        versionHash,
        backup,
        registryUpdated,
        databaseStored,
        error: error.message || 'Unknown error'
      };
    }
  }

  /**
   * Batch publish multiple components
   */
  async publishBatch(components: PublishOptions[]): Promise<PublishResult[]> {
    const results: PublishResult[] = [];

    for (const options of components) {
      const result = await this.publish(options);
      results.push(result);

      // Stop on first failure
      if (!result.success) {
        logger.error({
          component: options.componentName,
          error: result.error
        }, 'Batch publish halted due to failure');
        break;
      }
    }

    // Notify WebSocket clients
    websocketService.notifyBatchUpdate(results.map(r => r.componentName));

    return results;
  }

  /**
   * Rollback component to previous version
   */
  async rollbackComponent(backup: RollbackEntry): Promise<boolean> {
    try {
      await diskManager.rollback(backup);

      // Regenerate registry after rollback
      await registryGenerator.writeRegistry();

      logger.info({
        component: backup.componentName
      }, 'Component rolled back successfully');
      
      // Notify clients
      websocketService.notifyComponentUpdate(backup.componentName);
      return true;
    } catch (error) {
      logger.error({
        error,
        component: backup.componentName
      }, 'Rollback failed');
      return false;
    }
  }

  /**
   * Unpublish (soft delete) component
   */
  async unpublish(componentName: string): Promise<boolean> {
    try {
      // Delete from disk (moves to backup)
      const backup = await diskManager.deleteComponent(componentName);

      // Update registry
      await registryGenerator.writeRegistry();

      // Archive in database
      await componentVault.archiveToHistory(componentName);
      await componentVault.delete(componentName);

      logger.info({
        component: componentName,
        backup: backup.backupPath
      }, 'Component unpublished');

      // Notify clients
      websocketService.notifyComponentDeleted(componentName);

      return true;
    } catch (error) {
      logger.error({
        error,
        component: componentName
      }, 'Unpublish failed');
      return false;
    }
  }

  /**
   * Get publish status for component
   */
  async getStatus(componentName: string): Promise<{
    isPublished: boolean;
    onDisk: boolean;
    inDatabase: boolean;
    inRegistry: boolean;
    lastUpdated?: Date;
  }> {
    try {
      // Check disk
      let onDisk = false;
      try {
        await diskManager.readComponent(componentName);
        onDisk = true;
      } catch (error) {
        // Not found
      }

      // Check database
      const vaultEntry = await componentVault.retrieve(componentName);
      const inDatabase = vaultEntry !== null;

      // Check registry
      const validation = await registryGenerator.validateRegistry();
      const inRegistry = !validation.missingComponents.includes(componentName);

      const isPublished = onDisk && inRegistry;

      return {
        isPublished,
        onDisk,
        inDatabase,
        inRegistry,
        lastUpdated: vaultEntry?.updated_at
      };
    } catch (error) {
      logger.error({
        error,
        component: componentName
      }, 'Failed to get publish status');

      return {
        isPublished: false,
        onDisk: false,
        inDatabase: false,
        inRegistry: false
      };
    }
  }

  /**
   * Extract product mappings from canvas state
   * Finds all elements with ProductSource metadata and extracts variable placeholders
   */
  private extractProductMappings(canvasState: CanvasState): HydrationMapping[] {
    const mappings: HydrationMapping[] = [];

    const processElement = (element: any) => {
      // Check if element has ProductSource metadata
      if (element.metadata?.dataSource === 'product' || element.metadata?.productSource) {
        const mapping: HydrationMapping = {
          elementId: element.id,
          productId: element.metadata?.productId,
          productSlug: element.metadata?.productSlug,
          categorySlug: element.metadata?.categorySlug,
          variables: this.extractVariables(element)
        };

        if (mapping.productId || mapping.productSlug || mapping.categorySlug) {
          mappings.push(mapping);
          logger.debug({ mapping }, 'Found product mapping');
        }
      }

      // Recursively process children
      if (element.children && Array.isArray(element.children)) {
        for (const child of element.children) {
          processElement(child);
        }
      }
    };

    for (const element of canvasState.elements || []) {
      processElement(element);
    }

    return mappings;
  }

  /**
   * Extract {{product.X}} variables from element and its children
   */
  private extractVariables(element: any): string[] {
    const variables = new Set<string>();
    const regex = /\{\{product\.(\w+(?:\.\w+)*)\}\}/g;

    const extractFromValue = (value: any) => {
      if (typeof value === 'string') {
        let match;
        while ((match = regex.exec(value)) !== null) {
          variables.add(match[1]);
        }
      } else if (Array.isArray(value)) {
        for (const item of value) {
          extractFromValue(item);
        }
      } else if (value && typeof value === 'object') {
        for (const v of Object.values(value)) {
          extractFromValue(v);
        }
      }
    };

    extractFromValue(element);

    return Array.from(variables);
  }
}

export const publisherService = new PublisherService();
        isPublished: false,
        onDisk: false,
        inDatabase: false,
        inRegistry: false
      };
    }
  }
}

/**
 * Singleton instance
 */
export const publisher = new PublisherService();
