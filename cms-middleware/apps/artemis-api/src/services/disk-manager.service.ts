/**
 * @fileoverview Secure Disk Manager Service
 * @module services/disk-manager
 * 
 * Production-grade filesystem operations with:
 * - Path traversal prevention
 * - Automatic rollback archives
 * - Atomic write operations
 * - 700k-user fail-safe guarantees
 */

import { promises as fs } from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { logger } from '../config/logger.js';

export interface WriteOptions {
  componentName: string;
  code: string;
  metadata?: {
    version?: string;
    author?: string;
    timestamp?: Date;
  };
  enableBackup?: boolean;
}

export interface RollbackEntry {
  componentName: string;
  backupPath: string;
  timestamp: Date;
  hash: string;
}

export class DiskManagerService {
  private readonly DYNAMIC_COMPONENTS_DIR: string;
  private readonly BACKUPS_DIR: string;
  private readonly MAX_BACKUP_AGE_DAYS = 30;
  private readonly ALLOWED_EXTENSIONS = new Set(['.tsx', '.ts', '.jsx', '.js']);

  constructor() {
    // Absolute path to Next.js dynamic components directory
    const projectRoot = process.env.NEXTJS_PROJECT_ROOT || path.resolve(process.cwd(), '../../ghaem-plastic-project');
    this.DYNAMIC_COMPONENTS_DIR = path.join(projectRoot, 'apps', 'web', 'src', 'components', 'dynamic');
    this.BACKUPS_DIR = path.join(this.DYNAMIC_COMPONENTS_DIR, '.backups');

    logger.info({
      dynamicDir: this.DYNAMIC_COMPONENTS_DIR,
      backupsDir: this.BACKUPS_DIR
    }, 'DiskManager initialized');
  }

  /**
   * Initialize directories (called on service startup)
   */
  async initialize(): Promise<void> {
    try {
      await fs.mkdir(this.DYNAMIC_COMPONENTS_DIR, { recursive: true });
      await fs.mkdir(this.BACKUPS_DIR, { recursive: true });
      
      logger.info('Disk manager directories initialized');
    } catch (error) {
      logger.error({ error }, 'Failed to initialize disk manager directories');
      throw error;
    }
  }

  /**
   * Validate component name to prevent path traversal
   * 
   * Security: Blocks ../../../etc/passwd attacks
   */
  private validateComponentName(componentName: string): void {
    // Block path traversal patterns
    if (componentName.includes('..') || componentName.includes('/') || componentName.includes('\\')) {
      throw new Error(`Invalid component name: ${componentName}. Path traversal detected.`);
    }

    // Block null bytes (filesystem attacks)
    if (componentName.includes('\0')) {
      throw new Error('Null byte detected in component name');
    }

    // Must be alphanumeric with optional hyphens/underscores
    if (!/^[a-zA-Z0-9_-]+$/.test(componentName)) {
      throw new Error(`Invalid component name format: ${componentName}`);
    }

    // Reasonable length limit
    if (componentName.length > 64) {
      throw new Error('Component name too long (max 64 characters)');
    }
  }

  /**
   * Validate file extension
   */
  private validateExtension(fileName: string): void {
    const ext = path.extname(fileName);
    if (!this.ALLOWED_EXTENSIONS.has(ext)) {
      throw new Error(`Invalid file extension: ${ext}. Allowed: ${Array.from(this.ALLOWED_EXTENSIONS).join(', ')}`);
    }
  }

  /**
   * Generate safe file path (prevents directory traversal)
   */
  private getSafeFilePath(componentName: string, extension: string = '.tsx'): string {
    this.validateComponentName(componentName);
    
    const fileName = `${componentName}${extension}`;
    this.validateExtension(fileName);
    
    // Use path.join to normalize and prevent traversal
    const filePath = path.join(this.DYNAMIC_COMPONENTS_DIR, fileName);
    
    // Final security check: Ensure resolved path is still within allowed directory
    const resolvedPath = path.resolve(filePath);
    const resolvedBaseDir = path.resolve(this.DYNAMIC_COMPONENTS_DIR);
    
    if (!resolvedPath.startsWith(resolvedBaseDir)) {
      throw new Error('Path traversal detected in resolved path');
    }

    return resolvedPath;
  }

  /**
   * Create backup of existing file before overwriting
   */
  private async createBackup(filePath: string, componentName: string): Promise<RollbackEntry | null> {
    try {
      // Check if file exists
      await fs.access(filePath);
      
      // Read existing content
      const existingContent = await fs.readFile(filePath, 'utf-8');
      const contentHash = createHash('sha256').update(existingContent).digest('hex');
      
      // Generate backup filename with timestamp
      const timestamp = new Date();
      const backupFileName = `${componentName}_${timestamp.getTime()}_${contentHash.slice(0, 8)}.tsx`;
      const backupPath = path.join(this.BACKUPS_DIR, backupFileName);
      
      // Write backup
      await fs.writeFile(backupPath, existingContent, 'utf-8');
      
      logger.info({
        component: componentName,
        backupPath,
        hash: contentHash.slice(0, 8)
      }, 'Backup created successfully');

      return {
        componentName,
        backupPath,
        timestamp,
        hash: contentHash
      };
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        // File doesn't exist, no backup needed
        return null;
      }
      throw error;
    }
  }

  /**
   * Write component code to disk (atomic operation with backup)
   * 
   * Fail-safe: Old version archived before overwrite
   */
  async writeComponent(options: WriteOptions): Promise<{ filePath: string; backup: RollbackEntry | null }> {
    const { componentName, code, enableBackup = true } = options;

    try {
      const filePath = this.getSafeFilePath(componentName);
      
      // Create backup if enabled
      let backup: RollbackEntry | null = null;
      if (enableBackup) {
        backup = await this.createBackup(filePath, componentName);
      }

      // Write to temporary file first (atomic operation)
      const tempPath = `${filePath}.tmp`;
      await fs.writeFile(tempPath, code, 'utf-8');
      
      // Atomic rename (POSIX guarantee)
      await fs.rename(tempPath, filePath);

      logger.info({
        component: componentName,
        filePath,
        size: code.length,
        hasBackup: backup !== null
      }, 'Component written successfully');

      return { filePath, backup };
    } catch (error) {
      logger.error({
        error,
        component: componentName
      }, 'Failed to write component');
      throw error;
    }
  }

  /**
   * Read component from disk
   */
  async readComponent(componentName: string): Promise<string> {
    try {
      const filePath = this.getSafeFilePath(componentName);
      return await fs.readFile(filePath, 'utf-8');
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        throw new Error(`Component not found: ${componentName}`);
      }
      throw error;
    }
  }

  /**
   * Delete component (moves to backups instead of hard delete)
   */
  async deleteComponent(componentName: string): Promise<RollbackEntry> {
    const filePath = this.getSafeFilePath(componentName);
    
    // Create backup before "deletion"
    const backup = await this.createBackup(filePath, componentName);
    if (!backup) {
      throw new Error(`Component not found: ${componentName}`);
    }

    // Remove from dynamic folder
    await fs.unlink(filePath);

    logger.info({
      component: componentName,
      backup: backup.backupPath
    }, 'Component deleted (backed up)');

    return backup;
  }

  /**
   * Rollback to previous version from backup
   */
  async rollback(backup: RollbackEntry): Promise<void> {
    try {
      const { componentName, backupPath } = backup;
      const targetPath = this.getSafeFilePath(componentName);

      // Read backup content
      const backupContent = await fs.readFile(backupPath, 'utf-8');
      
      // Write back to original location
      await fs.writeFile(targetPath, backupContent, 'utf-8');

      logger.info({
        component: componentName,
        backup: backupPath
      }, 'Rollback completed successfully');
    } catch (error) {
      logger.error({ error, backup }, 'Rollback failed');
      throw new Error('Failed to rollback component');
    }
  }

  /**
   * List all dynamic components
   */
  async listComponents(): Promise<string[]> {
    try {
      const files = await fs.readdir(this.DYNAMIC_COMPONENTS_DIR);
      return files
        .filter(file => this.ALLOWED_EXTENSIONS.has(path.extname(file)))
        .filter(file => !file.startsWith('.')) // Exclude hidden files
        .map(file => path.basename(file, path.extname(file)));
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        return [];
      }
      throw error;
    }
  }

  /**
   * Clean old backups (run periodically)
   */
  async cleanOldBackups(): Promise<number> {
    try {
      const files = await fs.readdir(this.BACKUPS_DIR);
      const now = Date.now();
      const maxAge = this.MAX_BACKUP_AGE_DAYS * 24 * 60 * 60 * 1000;
      
      let deletedCount = 0;
      
      for (const file of files) {
        const filePath = path.join(this.BACKUPS_DIR, file);
        const stats = await fs.stat(filePath);
        const age = now - stats.mtime.getTime();
        
        if (age > maxAge) {
          await fs.unlink(filePath);
          deletedCount++;
        }
      }

      if (deletedCount > 0) {
        logger.info({ deletedCount }, 'Old backups cleaned');
      }

      return deletedCount;
    } catch (error) {
      logger.error({ error }, 'Failed to clean old backups');
      return 0;
    }
  }

  /**
   * Get filesystem statistics
   */
  async getStats(): Promise<{
    componentsCount: number;
    backupsCount: number;
    totalSize: number;
  }> {
    try {
      const components = await this.listComponents();
      const backups = await fs.readdir(this.BACKUPS_DIR);
      
      // Calculate total size
      let totalSize = 0;
      for (const component of components) {
        try {
          const filePath = this.getSafeFilePath(component);
          const stats = await fs.stat(filePath);
          totalSize += stats.size;
        } catch (error) {
          // Skip if file can't be accessed
        }
      }

      return {
        componentsCount: components.length,
        backupsCount: backups.length,
        totalSize
      };
    } catch (error) {
      logger.error({ error }, 'Failed to get stats');
      return {
        componentsCount: 0,
        backupsCount: 0,
        totalSize: 0
      };
    }
  }
}

/**
 * Singleton instance
 */
export const diskManager = new DiskManagerService();
