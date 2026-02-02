/**
 * @fileoverview Strapi-to-Artemis Transformer Service
 * @module services/transformer
 * 
 * Converts Strapi v5 Dynamic Zone JSON to Artemis Element Tree
 * Uses Strategy Pattern for extensible component mapping
 */

import type { Element } from '../schemas/canvas.js';
import type {
  StrapiComponent,
  ComponentStrategy,
  TransformContext,
  TransformResult,
  StrapiMedia,
} from '../types/transformer.js';
import { logger } from '../config/logger.js';

/**
 * Get full Strapi media URL
 */
export function getStrapiMediaUrl(media: StrapiMedia | string, baseUrl: string): string {
  if (typeof media === 'string') {
    return media.startsWith('http') ? media : `${baseUrl}${media}`;
  }
  
  const url = media.url || '';
  return url.startsWith('http') ? url : `${baseUrl}${url}`;
}

/**
 * Base Strategy class for common functionality
 */
abstract class BaseStrategy implements ComponentStrategy {
  abstract readonly componentName: string;
  abstract readonly targetType: string;

  canTransform(component: StrapiComponent): boolean {
    return component.__component === this.componentName;
  }

  abstract transform(component: StrapiComponent, context: TransformContext): Element | Element[];

  /**
   * Extract media URL safely
   */
  protected getMediaUrl(media: any, context: TransformContext): string | undefined {
    if (!media) return undefined;
    
    // Single media object
    if (media.data?.attributes?.url) {
      return getStrapiMediaUrl(media.data.attributes.url, context.strapiBaseUrl);
    }
    
    // Direct URL
    if (typeof media === 'string') {
      return getStrapiMediaUrl(media, context.strapiBaseUrl);
    }
    
    return undefined;
  }

  /**
   * Extract array of media URLs
   */
  protected getMediaUrls(media: any, context: TransformContext): string[] {
    if (!media) return [];
    
    if (Array.isArray(media.data)) {
      return media.data
        .map((item: any) => item.attributes?.url)
        .filter(Boolean)
        .map((url: string) => getStrapiMediaUrl(url, context.strapiBaseUrl));
    }
    
    return [];
  }
}

/**
 * Strategy: blocks.hero → PixelHero
 */
class HeroStrategy extends BaseStrategy {
  readonly componentName = 'blocks.hero';
  readonly targetType = 'PixelHero';

  transform(component: StrapiComponent, context: TransformContext): Element {
    return {
      type: this.targetType,
      attributes: {
        title: component.title || '',
        subtitle: component.subtitle || '',
        description: component.description || '',
        backgroundImage: this.getMediaUrl(component.backgroundImage, context),
        ctaText: component.ctaText || 'Learn More',
        ctaLink: component.ctaLink || '#',
        variant: component.variant || 'default',
        showParticles: component.showParticles ?? true,
      },
      className: component.className,
    };
  }
}

/**
 * Strategy: blocks.button → PixelButton
 */
class ButtonStrategy extends BaseStrategy {
  readonly componentName = 'blocks.button';
  readonly targetType = 'PixelButton';

  transform(component: StrapiComponent, context: TransformContext): Element {
    return {
      type: this.targetType,
      attributes: {
        children: component.text || component.label || 'Button',
        variant: component.variant || 'primary',
        size: component.size || 'md',
        href: component.link || component.href,
        disabled: component.disabled || false,
        onClick: component.onClick,
      },
      className: component.className,
    };
  }
}

/**
 * Strategy: blocks.card → PixelCard
 */
class CardStrategy extends BaseStrategy {
  readonly componentName = 'blocks.card';
  readonly targetType = 'PixelCard';

  transform(component: StrapiComponent, context: TransformContext): Element {
    return {
      type: this.targetType,
      attributes: {
        title: component.title || '',
        description: component.description || '',
        image: this.getMediaUrl(component.image, context),
        variant: component.variant || 'default',
        showBorder: component.showBorder ?? true,
      },
      className: component.className,
    };
  }
}

/**
 * Fallback Strategy: Generic container
 */
class FallbackStrategy implements ComponentStrategy {
  readonly componentName = '*';
  readonly targetType = 'container';

  canTransform(_component: StrapiComponent): boolean {
    return true; // Always matches
  }

  transform(component: StrapiComponent, _context: TransformContext): Element {
    logger.warn({ component: component.__component }, 'Using fallback strategy for unmapped component');
    
    return {
      type: 'container',
      attributes: {
        'data-strapi-component': component.__component,
        'data-strapi-id': component.id,
      },
      children: [],
    };
  }
}

/**
 * Transformer Service
 */
class TransformerService {
  private strategies: Map<string, ComponentStrategy>;
  private fallbackStrategy: ComponentStrategy;

  constructor() {
    this.strategies = new Map();
    this.fallbackStrategy = new FallbackStrategy();
    
    // Register default strategies
    this.registerStrategy(new HeroStrategy());
    this.registerStrategy(new ButtonStrategy());
    this.registerStrategy(new CardStrategy());
  }

  /**
   * Register a new transformation strategy
   */
  registerStrategy(strategy: ComponentStrategy): void {
    this.strategies.set(strategy.componentName, strategy);
    logger.debug({ strategy: strategy.componentName }, 'Registered transformation strategy');
  }

  /**
   * Get strategy for component
   */
  private getStrategy(component: StrapiComponent): ComponentStrategy {
    const strategy = this.strategies.get(component.__component);
    
    if (strategy && strategy.canTransform(component)) {
      return strategy;
    }
    
    return this.fallbackStrategy;
  }

  /**
   * Transform Strapi Dynamic Zone to Artemis Elements
   */
  transform(
    strapiComponents: StrapiComponent[],
    context: Partial<TransformContext> = {}
  ): TransformResult {
    const fullContext: TransformContext = {
      strapiBaseUrl: context.strapiBaseUrl || process.env.STRAPI_URL || 'http://localhost:1337',
      designTokens: context.designTokens,
      locale: context.locale || 'en',
      metadata: context.metadata || {},
    };

    const elements: Element[] = [];
    const strategiesUsed = new Set<string>();
    const warnings: string[] = [];
    const unmappedComponents: string[] = [];

    for (const component of strapiComponents) {
      try {
        const strategy = this.getStrategy(component);
        const result = strategy.transform(component, fullContext);
        
        // Handle single or multiple elements
        if (Array.isArray(result)) {
          elements.push(...result);
        } else {
          elements.push(result);
        }
        
        strategiesUsed.add(strategy.componentName);
        
        // Track unmapped components
        if (strategy === this.fallbackStrategy) {
          unmappedComponents.push(component.__component);
        }
      } catch (error) {
        logger.error({ error, component }, 'Failed to transform component');
        warnings.push(`Failed to transform ${component.__component}: ${error}`);
      }
    }

    logger.info(
      {
        totalComponents: strapiComponents.length,
        transformedElements: elements.length,
        strategiesUsed: Array.from(strategiesUsed),
        unmappedCount: unmappedComponents.length,
      },
      'Transformation complete'
    );

    return {
      elements,
      metadata: {
        componentsTransformed: elements.length,
        strategiesUsed: Array.from(strategiesUsed),
        warnings,
        unmappedComponents,
      },
    };
  }

  /**
   * Transform and generate code in one step
   */
  async transformAndGenerate(
    strapiComponents: StrapiComponent[],
    context: Partial<TransformContext> = {},
    generatorOptions: any = {}
  ): Promise<{ code: string; metadata: any }> {
    const { elements, metadata } = this.transform(strapiComponents, context);
    
    // Import generator dynamically to avoid circular deps
    const { createCodeGenerator } = await import('../codegen/generator.js');
    const generator = createCodeGenerator(generatorOptions);
    
    const code = await generator.generate({
      name: 'DynamicPage',
      elements,
      designTokens: context.designTokens,
    });

    return {
      code,
      metadata: {
        ...metadata,
        codeSize: code.length,
        codeLines: code.split('\n').length,
      },
    };
  }
}

// Singleton instance
export const transformerService = new TransformerService();

// Export types and utilities
export { BaseStrategy };
export type { ComponentStrategy };
