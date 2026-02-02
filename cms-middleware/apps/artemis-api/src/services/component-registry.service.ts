/**
 * @fileoverview Component Registry Service
 * @module services/component-registry
 * 
 * Manages PixelStack custom component mappings
 */

import { logger } from '../config/logger.js';
import type { ComponentRegistryEntry, ComponentImport } from '../types/registry.js';

export class ComponentRegistryService {
  private registry: Map<string, ComponentRegistryEntry>;

  constructor() {
    this.registry = new Map();
    this.initializePixelStackComponents();
  }

  /**
   * Initialize PixelStack custom components
   */
  private initializePixelStackComponents(): void {
    const pixelComponents: ComponentRegistryEntry[] = [
      {
        id: 'PixelButton',
        displayName: 'Pixel Button',
        category: 'button',
        importPath: '@/components/ui/pixel-button',
        exportType: 'named',
        version: '1.0.0',
        tags: ['button', 'interactive', 'pixel-art'],
        props: [
          {
            name: 'variant',
            type: 'string',
            required: false,
            defaultValue: 'primary',
            enumValues: ['primary', 'secondary', 'accent', 'ghost', 'destructive'],
            description: 'Button visual variant'
          },
          {
            name: 'size',
            type: 'string',
            required: false,
            defaultValue: 'md',
            enumValues: ['sm', 'md', 'lg', 'xl'],
            description: 'Button size'
          },
          {
            name: 'pixelated',
            type: 'boolean',
            required: false,
            defaultValue: true,
            description: 'Enable pixel-art styling'
          },
          {
            name: 'glowEffect',
            type: 'boolean',
            required: false,
            defaultValue: false,
            description: 'Enable glow animation'
          },
          {
            name: 'onClick',
            type: 'function',
            required: false,
            description: 'Click event handler'
          },
          {
            name: 'disabled',
            type: 'boolean',
            required: false,
            defaultValue: false,
            description: 'Disable button interaction'
          },
          {
            name: 'children',
            type: 'ReactNode',
            required: true,
            description: 'Button content'
          }
        ],
        defaultProps: {
          variant: 'primary',
          size: 'md',
          pixelated: true,
          glowEffect: false,
          disabled: false
        },
        requiredStyles: ['pixel-borders', 'pixel-shadows']
      },
      {
        id: 'PixelCard',
        displayName: 'Pixel Card',
        category: 'card',
        importPath: '@/components/ui/pixel-card',
        exportType: 'named',
        version: '1.0.0',
        tags: ['card', 'container', 'pixel-art'],
        props: [
          {
            name: 'variant',
            type: 'string',
            required: false,
            defaultValue: 'default',
            enumValues: ['default', 'bordered', 'elevated', 'glass'],
            description: 'Card visual variant'
          },
          {
            name: 'padding',
            type: 'string',
            required: false,
            defaultValue: 'md',
            enumValues: ['none', 'sm', 'md', 'lg', 'xl'],
            description: 'Internal padding'
          },
          {
            name: 'pixelCorners',
            type: 'boolean',
            required: false,
            defaultValue: true,
            description: 'Enable pixel-art corners'
          },
          {
            name: 'glitchEffect',
            type: 'boolean',
            required: false,
            defaultValue: false,
            description: 'Enable glitch animation on hover'
          },
          {
            name: 'className',
            type: 'string',
            required: false,
            description: 'Additional CSS classes'
          },
          {
            name: 'children',
            type: 'ReactNode',
            required: true,
            description: 'Card content'
          }
        ],
        defaultProps: {
          variant: 'default',
          padding: 'md',
          pixelCorners: true,
          glitchEffect: false
        },
        requiredStyles: ['pixel-card-base', 'pixel-corners']
      },
      {
        id: 'PixelHero',
        displayName: 'Pixel Hero Section',
        category: 'hero',
        importPath: '@/components/sections/pixel-hero',
        exportType: 'named',
        version: '1.0.0',
        tags: ['hero', 'slider', 'section', 'pixel-art'],
        props: [
          {
            name: 'title',
            type: 'string',
            required: true,
            description: 'Hero title'
          },
          {
            name: 'subtitle',
            type: 'string',
            required: false,
            description: 'Hero subtitle'
          },
          {
            name: 'backgroundImage',
            type: 'string',
            required: false,
            description: 'Background image URL'
          },
          {
            name: 'slides',
            type: 'array',
            required: false,
            description: 'Slider slides data'
          },
          {
            name: 'autoplay',
            type: 'boolean',
            required: false,
            defaultValue: true,
            description: 'Enable auto-sliding'
          },
          {
            name: 'interval',
            type: 'number',
            required: false,
            defaultValue: 5000,
            description: 'Slide interval in ms'
          },
          {
            name: 'pixelTransition',
            type: 'boolean',
            required: false,
            defaultValue: true,
            description: 'Use pixel-art transition effects'
          },
          {
            name: 'ctaButtons',
            type: 'array',
            required: false,
            description: 'Call-to-action buttons'
          }
        ],
        defaultProps: {
          autoplay: true,
          interval: 5000,
          pixelTransition: true
        },
        requiredStyles: ['pixel-hero-base', 'pixel-transitions']
      }
    ];

    pixelComponents.forEach(component => {
      this.registry.set(component.id, component);
    });

    logger.info({ count: pixelComponents.length }, 'Component registry initialized');
  }

  /**
   * Get component by ID
   */
  getComponent(id: string): ComponentRegistryEntry | undefined {
    return this.registry.get(id);
  }

  /**
   * Check if component exists
   */
  hasComponent(id: string): boolean {
    return this.registry.has(id);
  }

  /**
   * Get all components
   */
  getAllComponents(): ComponentRegistryEntry[] {
    return Array.from(this.registry.values());
  }

  /**
   * Get components by category
   */
  getComponentsByCategory(category: string): ComponentRegistryEntry[] {
    return this.getAllComponents().filter(c => c.category === category);
  }

  /**
   * Search components by tag
   */
  searchByTag(tag: string): ComponentRegistryEntry[] {
    return this.getAllComponents().filter(c => c.tags.includes(tag));
  }

  /**
   * Generate import statement for component
   */
  generateImport(componentId: string): ComponentImport | null {
    const component = this.getComponent(componentId);
    if (!component) {
      return null;
    }

    return {
      componentName: componentId,
      importPath: component.importPath,
      isDefault: component.exportType === 'default'
    };
  }

  /**
   * Get component props with defaults merged
   */
  getComponentProps(componentId: string, providedProps: Record<string, any>): Record<string, any> {
    const component = this.getComponent(componentId);
    if (!component) {
      return providedProps;
    }

    return {
      ...component.defaultProps,
      ...providedProps
    };
  }

  /**
   * Validate component props against schema
   */
  validateProps(componentId: string, props: Record<string, any>): { valid: boolean; errors: string[] } {
    const component = this.getComponent(componentId);
    if (!component) {
      return { valid: false, errors: [`Component ${componentId} not found`] };
    }

    const errors: string[] = [];

    // Check required props
    component.props.forEach(propDef => {
      if (propDef.required && !(propDef.name in props)) {
        errors.push(`Missing required prop: ${propDef.name}`);
      }

      // Type validation
      if (propDef.name in props) {
        const value = props[propDef.name];
        const actualType = Array.isArray(value) ? 'array' : typeof value;
        
        if (propDef.type !== 'any' && actualType !== propDef.type && propDef.type !== 'ReactNode') {
          errors.push(`Invalid type for prop ${propDef.name}: expected ${propDef.type}, got ${actualType}`);
        }

        // Enum validation
        if (propDef.enumValues && !propDef.enumValues.includes(value)) {
          errors.push(`Invalid value for prop ${propDef.name}: must be one of ${propDef.enumValues.join(', ')}`);
        }
      }
    });

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Register custom component (for dynamic additions)
   */
  registerComponent(component: ComponentRegistryEntry): void {
    this.registry.set(component.id, component);
    logger.info({ componentId: component.id }, 'Custom component registered');
  }

  /**
   * Unregister component
   */
  unregisterComponent(id: string): boolean {
    const deleted = this.registry.delete(id);
    if (deleted) {
      logger.info({ componentId: id }, 'Component unregistered');
    }
    return deleted;
  }
}

// Singleton instance
export const componentRegistry = new ComponentRegistryService();
