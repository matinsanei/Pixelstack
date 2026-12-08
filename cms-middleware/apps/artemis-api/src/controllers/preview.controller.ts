/**
 * @fileoverview Preview Controller
 * @module controllers/preview
 * 
 * Handles component preview with hydrated data from Artemis, Saleor, and Strapi
 */

import type { Request, Response, NextFunction } from 'express';
import { componentRepository } from '../repositories/component.repository.js';
import { getCacheService } from '../services/cache.service.js';
import { createCodeGenerator } from '../codegen/generator.js';
import { NotFoundError, CodeGenerationError } from '../errors/AppError.js';
import { sendSuccess } from '../utils/response.js';
import { logger } from '../config/logger.js';
import type { HydratedComponentData, DesignTokens } from '../types/registry.js';

export class PreviewController {
  /**
   * GET /api/canvas/preview/:componentId
   * Get hydrated component preview with external data context
   */
  async getPreview(req: Request, res: Response, next: NextFunction): Promise<void> {
    const startTime = Date.now();
    const { componentId } = req.params;
    const { 
      includeSaleor = false, 
      includeStrapi = false,
      designTokens 
    } = req.query;

    try {
      // Check cache first
      const cache = await getCacheService();
      const cacheKey = `preview:${componentId}:${includeSaleor}:${includeStrapi}`;
      const cached = await (cache as any).get(cacheKey);
      
      if (cached) {
        logger.info(
          { componentId, duration: Date.now() - startTime },
          'Preview served from cache'
        );
        sendSuccess(res, { ...cached, preview: { ...cached.preview, cacheHit: true } });
        return;
      }

      // Fetch component from database
      const component = await componentRepository.findById(componentId!);
      if (!component) {
        throw new NotFoundError(`Component ${componentId} not found`);
      }

      // Parse design tokens if provided in query
      let parsedDesignTokens: DesignTokens | undefined;
      if (designTokens && typeof designTokens === 'string') {
        try {
          parsedDesignTokens = JSON.parse(designTokens);
        } catch (error) {
          logger.warn({ error, designTokens }, 'Failed to parse design tokens from query');
        }
      }

      // Merge design tokens (query > component > default)
      const finalDesignTokens = {
        ...(component.canvasState as any)?.designTokens,
        ...parsedDesignTokens,
      };

      // Generate code with design tokens
      const generator = createCodeGenerator({
        typescript: true,
        framework: component.framework as any,
        designTokens: finalDesignTokens,
        useAbsoluteImports: true,
      });

      const generatedCode = await generator.generate({
        id: component.id,
        name: component.name,
        version: component.version,
        framework: component.framework as any,
        elements: (component.canvasState as any)?.elements || [],
        designTokens: finalDesignTokens,
      });

      // Build hydrated data
      const hydratedData: HydratedComponentData = {
        component: {
          id: component.id,
          name: component.name,
          version: component.version,
          framework: component.framework,
          category: 'general',
        },
        canvas: {
          elements: (component.canvasState as any)?.elements || [],
          designTokens: finalDesignTokens,
        },
        code: {
          source: generatedCode,
          imports: [], // TODO: Extract from generator
          hasClientDirective: generatedCode.includes("'use client'"),
          cssVariables: this.extractCSSVariables(generatedCode),
        },
        context: {},
        preview: {
          generatedAt: new Date(),
          cacheHit: false,
          renderUrl: `/preview/render/${componentId}`,
        },
      };

      // Fetch Saleor data if requested
      if (includeSaleor === 'true' || includeSaleor === '1') {
        hydratedData.context!.saleor = await this.fetchSaleorData(componentId!);
      }

      // Fetch Strapi data if requested
      if (includeStrapi === 'true' || includeStrapi === '1') {
        hydratedData.context!.strapi = await this.fetchStrapiData(componentId!);
      }

      // Cache the hydrated data
      const ttl = parseInt(process.env.CACHE_TTL_SECONDS || '3600', 10);
      await cache.set(cacheKey, hydratedData, ttl);

      const duration = Date.now() - startTime;
      logger.info(
        {
          componentId,
          duration,
          codeSize: generatedCode.length,
          hasContext: !!hydratedData.context && Object.keys(hydratedData.context).length > 0,
        },
        'Preview generated successfully'
      );

      sendSuccess(res, hydratedData);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/canvas/preview/live
   * Generate live preview from canvas state (no save)
   */
  async generateLivePreview(req: Request, res: Response, next: NextFunction): Promise<void> {
    const startTime = Date.now();
    const { elements, designTokens, framework = 'nextjs', typescript = true } = req.body;

    try {
      if (!elements || !Array.isArray(elements)) {
        throw new CodeGenerationError('Invalid canvas state: elements must be an array');
      }

      // Generate code
      const generator = createCodeGenerator({
        typescript,
        framework,
        designTokens,
        useAbsoluteImports: true,
      });

      const generatedCode = await generator.generate({
        id: 'live-preview',
        name: 'LivePreview',
        version: 1,
        framework,
        elements,
        designTokens,
      });

      const hydratedData: Partial<HydratedComponentData> = {
        canvas: {
          elements,
          designTokens,
        },
        code: {
          source: generatedCode,
          imports: [],
          hasClientDirective: generatedCode.includes("'use client'"),
          cssVariables: this.extractCSSVariables(generatedCode),
        },
        preview: {
          generatedAt: new Date(),
          cacheHit: false,
        },
      };

      const duration = Date.now() - startTime;
      logger.info(
        {
          duration,
          elementCount: elements.length,
          codeSize: generatedCode.length,
        },
        'Live preview generated'
      );

      sendSuccess(res, hydratedData);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Extract CSS variables from generated code
   */
  private extractCSSVariables(code: string): Record<string, string> {
    const cssVars: Record<string, string> = {};
    const cssVarRegex = /(--[\w-]+):\s*([^;]+);/g;
    let match;

    while ((match = cssVarRegex.exec(code)) !== null) {
      if (match[1] && match[2]) {
        cssVars[match[1]] = match[2].trim();
      }
    }

    return cssVars;
  }

  /**
   * Fetch Saleor data (products, categories, etc.)
   * TODO: Implement actual Saleor GraphQL client
   */
  private async fetchSaleorData(componentId: string): Promise<any> {
    logger.debug({ componentId }, 'Fetching Saleor data (mock)');
    
    // Mock data for now
    return {
      products: [
        {
          id: 'product-1',
          name: 'Sample Product',
          slug: 'sample-product',
          thumbnail: { url: 'https://via.placeholder.com/300', alt: 'Sample' },
          pricing: {
            priceRange: {
              start: { gross: { amount: 29.99, currency: 'USD' } },
            },
          },
        },
      ],
      categories: [
        {
          id: 'cat-1',
          name: 'Electronics',
          slug: 'electronics',
        },
      ],
    };
  }

  /**
   * Fetch Strapi data (content, media, design tokens)
   * TODO: Implement actual Strapi REST/GraphQL client
   */
  private async fetchStrapiData(componentId: string): Promise<any> {
    logger.debug({ componentId }, 'Fetching Strapi data (mock)');
    
    // Mock data for now
    return {
      content: [
        {
          id: 1,
          title: 'Sample Content',
          description: 'This is sample content from Strapi',
          publishedAt: new Date().toISOString(),
        },
      ],
      media: [
        {
          id: 1,
          url: 'https://via.placeholder.com/800',
          alternativeText: 'Sample media',
          formats: {
            thumbnail: { url: 'https://via.placeholder.com/200' },
            medium: { url: 'https://via.placeholder.com/500' },
          },
        },
      ],
      designTokens: {
        colors: {
          primary: '#3B82F6',
          secondary: '#8B5CF6',
          accent: '#F59E0B',
        },
        spacing: {
          base: 4,
        },
        borderRadius: {
          md: '8px',
          lg: '12px',
        },
      },
    };
  }
}

export const previewController = new PreviewController();
