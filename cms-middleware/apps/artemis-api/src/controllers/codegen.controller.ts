/**
 * @fileoverview Code Generation Controller
 * @module controllers/codegen
 * 
 * Handles code generation requests with caching and metrics tracking.
 */

import type { Request, Response, NextFunction } from 'express';
import { createCodeGenerator } from '../codegen/generator.js';
import { componentRepository } from '../repositories/component.repository.js';
import { cacheService } from '../services/cache.service.js';
import { sendSuccess } from '../utils/response.js';
import { logger } from '../config/logger.js';
import type { GenerateCodeRequest } from '../schemas/canvas.js';
import { db } from '../db/connection.js';
import { generationHistory } from '../db/schema.js';

export class CodegenController {
  /**
   * Generate code from canvas state
   */
  async generateCode(req: Request, res: Response, next: NextFunction): Promise<void> {
    const startTime = Date.now();
    const requestData = req.body as GenerateCodeRequest;

    try {
      const { canvasState, options } = requestData;

      // Generate cache key
      const cacheKey = cacheService.generateCodeCacheKey(
        canvasState.id,
        options
      );

      // Check cache first
      const cached = await (cacheService as any).get(cacheKey);
      
      if (cached) {
        const duration = Date.now() - startTime;
        
        logger.info(
          { cacheKey, duration, cacheHit: true },
          'Code generation - cache hit'
        );

        // Track in history (async)
        this.trackGeneration({
          canvasStateId: canvasState.id,
          requestPayload: requestData,
          success: true,
          generatedCode: cached,
          durationMs: duration,
          cacheHit: true,
          cacheKey,
          req,
        });

        sendSuccess(res, {
          code: cached,
          cached: true,
          framework: options?.framework || 'next',
        }, 200, {
          duration,
          cacheHit: true,
        });
        return;
      }

      // Generate code using AST generator
      const generator = createCodeGenerator(options);
      const generatedCode = await generator.generate(canvasState);

      const duration = Date.now() - startTime;
      const codeSize = Buffer.byteLength(generatedCode, 'utf8');

      // Cache the result (1 hour TTL)
      await cacheService.set(cacheKey, generatedCode, 3600);

      // Track in history (async, non-blocking, ignore errors)
      try {
        this.trackGeneration({
          canvasStateId: canvasState.id,
          requestPayload: requestData,
          success: true,
          generatedCode,
          durationMs: duration,
          codeSize,
          cacheHit: false,
          cacheKey,
          req,
        });
      } catch (trackError) {
        logger.debug('Failed to track generation - database unavailable');
      }

      logger.info(
        {
          canvasStateId: canvasState.id,
          duration,
          codeSize,
          cacheHit: false,
        },
        'Code generation completed'
      );

      // Track generation (non-blocking, ignore errors)
      try {
        this.trackGeneration({
          canvasStateId: requestData.canvasState.id,
          requestPayload: requestData,
          success: true,
          generatedCode,
          durationMs: duration,
          codeSize,
          cacheHit: false,
          req,
        });
      } catch (trackError) {
        logger.debug('Failed to track generation - database unavailable');
      }

      sendSuccess(res, {
        code: generatedCode,
        cached: false,
        framework: options?.framework || 'next',
        meta: {
          codeSize,
          duration,
        },
      }, 200, {
        duration,
        cacheHit: false,
      });
    } catch (error) {
      const duration = Date.now() - startTime;

      // Track failure (non-blocking, ignore errors)
      try {
        this.trackGeneration({
          canvasStateId: requestData.canvasState.id,
          requestPayload: requestData,
          success: false,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
          durationMs: duration,
          cacheHit: false,
          req,
        });
      } catch (trackError) {
        logger.debug('Failed to track generation - database unavailable');
      }

      next(error);
    }
  }

  /**
   * Save component to vault
   */
  async saveComponent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { name, canvasState, generatedCode, tags, isPublic } = req.body;

      // Save to database
      const component = await componentRepository.create({
        name,
        canvasState,
        generatedCode,
        framework: canvasState.framework || 'next',
        tags,
        isPublic,
        createdBy: req.apiKey?.createdBy || req.user?.id,
      });

      // Cache the component
      const cacheKey = cacheService.generateComponentCacheKey(component.id);
      await cacheService.set(cacheKey, component, 3600);

      logger.info({ componentId: component.id, name }, 'Component saved to vault');

      sendSuccess(res, {
        id: component.id,
        name: component.name,
        version: component.version,
        createdAt: component.createdAt,
      }, 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get component by ID
   */
  async getComponent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      // Check cache first
      const cacheKey = cacheService.generateComponentCacheKey(id);
      const cached = await cacheService.get(cacheKey);

      if (cached) {
        sendSuccess(res, cached, 200, { cacheHit: true });
        return;
      }

      // Get from database
      const component = await componentRepository.findById(id!);

      if (!component) {
        throw new Error('Component not found');
      }

      // Cache for future requests
      await cacheService.set(cacheKey, component, 3600);

      sendSuccess(res, component, 200, { cacheHit: false });
    } catch (error) {
      next(error);
    }
  }

  /**
   * List components
   */
  async listComponents(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { page = 1, limit = 20, framework, tags, isPublic } = req.query;

      const result = await componentRepository.list({
        page: Number(page),
        limit: Number(limit),
        framework: framework as string,
        tags: tags ? (tags as string).split(',') : undefined,
        isPublic: isPublic === 'true',
        createdBy: req.apiKey?.createdBy || req.user?.id,
      });

      sendSuccess(res, result.items, 200, {
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total: result.total,
          totalPages: Math.ceil(result.total / Number(limit)),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create new version of component
   */
  async createVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { parentId } = req.params;
      const { canvasState, generatedCode, description, tags } = req.body;

      const newVersion = await componentRepository.createVersion(parentId!, {
        canvasState,
        generatedCode,
        description,
        tags,
        createdBy: req.apiKey?.createdBy || req.user?.id,
      });

      // Invalidate cache
      const cacheKey = cacheService.generateComponentCacheKey(parentId);
      await cacheService.delete(cacheKey);

      logger.info(
        { componentId: newVersion.id, version: newVersion.version, parentId },
        'Component version created'
      );

      sendSuccess(res, {
        id: newVersion.id,
        version: newVersion.version,
        createdAt: newVersion.createdAt,
      }, 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Rollback to specific version
   */
  async rollback(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { name } = req.params;
      const { targetVersion } = req.body;

      const rolledBack = await componentRepository.rollbackToVersion(
        name!,
        Number(targetVersion)
      );

      // Invalidate related caches
      await cacheService.deletePattern(`component:${name}:*`);

      logger.info(
        { name, targetVersion, newVersion: rolledBack.version },
        'Component rolled back'
      );

      sendSuccess(res, {
        id: rolledBack.id,
        version: rolledBack.version,
        message: `Rolled back to version ${targetVersion}`,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Track generation in history (async, non-blocking)
   */
  private trackGeneration(data: {
    canvasStateId: string;
    requestPayload: any;
    success: boolean;
    generatedCode?: string;
    errorMessage?: string;
    durationMs: number;
    codeSize?: number;
    cacheHit: boolean;
    cacheKey?: string;
    req: Request;
  }): void {
    // Skip tracking if database is unavailable (DEV_MODE)
    if (!db || typeof db.insert !== 'function') {
      logger.debug('Skipping generation tracking - database unavailable');
      return;
    }

    db.insert(generationHistory)
      .values({
        requestPayload: data.requestPayload,
        options: data.requestPayload.options || {},
        success: data.success,
        generatedCode: data.generatedCode,
        errorMessage: data.errorMessage,
        durationMs: data.durationMs,
        codeSize: data.codeSize,
        cacheHit: data.cacheHit,
        cacheKey: data.cacheKey,
        ipAddress: data.req.ip,
        userAgent: data.req.get('user-agent'),
        apiKey: (data.req as any).apiKey?.id,
      })
      .execute()
      .catch((error) => {
        logger.error({ error }, 'Failed to track generation history');
      });
  }
}

// Export singleton instance
export const codegenController = new CodegenController();
