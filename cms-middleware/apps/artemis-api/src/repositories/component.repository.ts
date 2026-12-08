/**
 * @fileoverview Component Repository
 * @module repositories/component
 * 
 * Data access layer for components_vault with versioning and rollback support.
 */

import { db } from '../db/connection.js';
import { componentsVault, type ComponentsVault } from '../db/schema.js';
import { eq, and, isNull, desc, sql } from 'drizzle-orm';
import { DatabaseError, NotFoundError } from '../errors/AppError.js';
import { logger } from '../config/logger.js';
import type { CanvasState } from '../schemas/canvas.js';

export class ComponentRepository {
  /**
   * Create a new component
   */
  async create(data: {
    name: string;
    canvasState: CanvasState;
    generatedCode?: string;
    framework?: string;
    description?: string;
    tags?: string[];
    isPublic?: boolean;
    createdBy?: string;
  }): Promise<ComponentsVault> {
    try {
      const [component] = await db
        .insert(componentsVault)
        .values({
          name: data.name,
          canvasState: data.canvasState as unknown as any,
          generatedCode: data.generatedCode,
          framework: data.framework || 'next',
          description: data.description,
          tags: data.tags,
          isPublic: data.isPublic || false,
          createdBy: data.createdBy,
          version: 1,
        })
        .returning();

      if (!component) throw new DatabaseError('Failed to create component');
      logger.info({ componentId: component.id }, 'Component created');
      return component;
    } catch (error) {
      logger.error({ error, data }, 'Failed to create component');
      throw new DatabaseError('Failed to create component', { originalError: error });
    }
  }

  /**
   * Create a new version of existing component
   */
  async createVersion(
    parentId: string,
    data: {
      canvasState: CanvasState;
      generatedCode?: string;
      description?: string;
      tags?: string[];
      createdBy?: string;
    }
  ): Promise<ComponentsVault> {
    try {
      // Get parent component
      const parent = await this.findById(parentId);
      if (!parent) {
        throw new NotFoundError('Parent component');
      }

      // Create new version
      const [newVersion] = await db
        .insert(componentsVault)
        .values({
          name: parent.name,
          canvasState: data.canvasState as unknown as any,
          generatedCode: data.generatedCode,
          framework: parent.framework,
          description: data.description || parent.description,
          tags: data.tags || parent.tags,
          isPublic: parent.isPublic,
          createdBy: data.createdBy || parent.createdBy,
          version: parent.version + 1,
          parentId: parent.id,
        })
        .returning();

      logger.info(
        { componentId: newVersion?.id, version: newVersion?.version, parentId },
        'New component version created'
      );
      if (!newVersion) throw new DatabaseError('Failed to create version');
      return newVersion;
    } catch (error) {
      logger.error({ error, parentId, data }, 'Failed to create component version');
      throw error instanceof DatabaseError || error instanceof NotFoundError
        ? error
        : new DatabaseError('Failed to create component version', { originalError: error });
    }
  }

  /**
   * Find component by ID
   */
  async findById(id: string): Promise<ComponentsVault | null> {
    try {
      const [component] = await db
        .select()
        .from(componentsVault)
        .where(and(eq(componentsVault.id, id), isNull(componentsVault.deletedAt)))
        .limit(1);

      return component || null;
    } catch (error) {
      logger.error({ error, id }, 'Failed to find component');
      throw new DatabaseError('Failed to find component', { originalError: error });
    }
  }

  /**
   * Find latest version by name
   */
  async findLatestByName(name: string): Promise<ComponentsVault | null> {
    try {
      const [component] = await db
        .select()
        .from(componentsVault)
        .where(and(eq(componentsVault.name, name), isNull(componentsVault.deletedAt)))
        .orderBy(desc(componentsVault.version))
        .limit(1);

      return component || null;
    } catch (error) {
      logger.error({ error, name }, 'Failed to find component by name');
      throw new DatabaseError('Failed to find component', { originalError: error });
    }
  }

  /**
   * Get all versions of a component
   */
  async findAllVersions(name: string): Promise<ComponentsVault[]> {
    try {
      const components = await db
        .select()
        .from(componentsVault)
        .where(and(eq(componentsVault.name, name), isNull(componentsVault.deletedAt)))
        .orderBy(desc(componentsVault.version));

      return components;
    } catch (error) {
      logger.error({ error, name }, 'Failed to find component versions');
      throw new DatabaseError('Failed to find component versions', { originalError: error });
    }
  }

  /**
   * List components with pagination
   */
  async list(options: {
    page?: number;
    limit?: number;
    framework?: string;
    tags?: string[];
    isPublic?: boolean;
    createdBy?: string;
  }): Promise<{ items: ComponentsVault[]; total: number }> {
    try {
      const page = options.page || 1;
      const limit = options.limit || 20;
      const offset = (page - 1) * limit;

      // Build conditions
      const conditions = [isNull(componentsVault.deletedAt)];

      if (options.framework) {
        conditions.push(eq(componentsVault.framework, options.framework));
      }

      if (options.isPublic !== undefined) {
        conditions.push(eq(componentsVault.isPublic, options.isPublic));
      }

      if (options.createdBy) {
        conditions.push(eq(componentsVault.createdBy, options.createdBy));
      }

      if (options.tags && options.tags.length > 0) {
        conditions.push(
          sql`${componentsVault.tags} @> ${JSON.stringify(options.tags)}`
        );
      }

      // Get items
      const items = await db
        .select()
        .from(componentsVault)
        .where(and(...conditions))
        .orderBy(desc(componentsVault.createdAt))
        .limit(limit)
        .offset(offset);

      // Get total count
      const countResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(componentsVault)
        .where(and(...conditions));
      const count = countResult[0]?.count ?? 0;

      return {
        items,
        total: Number(count),
      };
    } catch (error) {
      logger.error({ error, options }, 'Failed to list components');
      throw new DatabaseError('Failed to list components', { originalError: error });
    }
  }

  /**
   * Update component (soft update - creates new version)
   */
  async update(
    id: string,
    data: {
      canvasState?: CanvasState;
      generatedCode?: string;
      description?: string;
      tags?: string[];
      isPublic?: boolean;
    }
  ): Promise<ComponentsVault> {
    try {
      const existing = await this.findById(id);
      if (!existing) {
        throw new NotFoundError('Component');
      }

      const [updated] = await db
        .update(componentsVault)
        .set({
          ...(data.canvasState && { canvasState: data.canvasState as unknown as any }),
          ...(data.generatedCode !== undefined && { generatedCode: data.generatedCode }),
          ...(data.description !== undefined && { description: data.description }),
          ...(data.tags !== undefined && { tags: data.tags }),
          ...(data.isPublic !== undefined && { isPublic: data.isPublic }),
          updatedAt: new Date(),
        })
        .where(eq(componentsVault.id, id))
        .returning();

      logger.info({ componentId: id }, 'Component updated');
      if (!updated) throw new DatabaseError('Failed to update component');
      return updated;
    } catch (error) {
      logger.error({ error, id, data }, 'Failed to update component');
      throw error instanceof NotFoundError
        ? error
        : new DatabaseError('Failed to update component', { originalError: error });
    }
  }

  /**
   * Soft delete component
   */
  async delete(id: string): Promise<void> {
    try {
      await db
        .update(componentsVault)
        .set({ deletedAt: new Date() })
        .where(eq(componentsVault.id, id));

      logger.info({ componentId: id }, 'Component soft deleted');
    } catch (error) {
      logger.error({ error, id }, 'Failed to delete component');
      throw new DatabaseError('Failed to delete component', { originalError: error });
    }
  }

  /**
   * Rollback to specific version
   */
  async rollbackToVersion(name: string, targetVersion: number): Promise<ComponentsVault> {
    try {
      // Find target version
      const [targetComponent] = await db
        .select()
        .from(componentsVault)
        .where(
          and(
            eq(componentsVault.name, name),
            eq(componentsVault.version, targetVersion),
            isNull(componentsVault.deletedAt)
          )
        )
        .limit(1);

      if (!targetComponent) {
        throw new NotFoundError(`Component version ${targetVersion}`);
      }

      // Create new version based on target
      const [rolledBack] = await db
        .insert(componentsVault)
        .values({
          name: targetComponent.name,
          canvasState: targetComponent.canvasState,
          generatedCode: targetComponent.generatedCode,
          framework: targetComponent.framework,
          description: `Rolled back to version ${targetVersion}`,
          tags: targetComponent.tags,
          isPublic: targetComponent.isPublic,
          createdBy: targetComponent.createdBy,
          version: targetComponent.version + 1, // Increment from latest
          parentId: targetComponent.id,
        })
        .returning();

      logger.info(
        { componentId: rolledBack?.id, targetVersion, newVersion: rolledBack?.version },
        'Component rolled back'
      );
      if (!rolledBack) throw new DatabaseError('Failed to rollback component');
      return rolledBack;
    } catch (error) {
      logger.error({ error, name, targetVersion }, 'Failed to rollback component');
      throw error instanceof NotFoundError
        ? error
        : new DatabaseError('Failed to rollback component', { originalError: error });
    }
  }
}

// Singleton instance
export const componentRepository = new ComponentRepository();
