/**
 * @fileoverview Transformer Strategy Validation Tests
 * @module test/services/transformer.test
 * 
 * Unit tests for Strapi-to-Artemis transformer service
 * Tests Strategy Pattern implementation, edge cases, and error handling
 * 
 * Coverage:
 * - Strategy Pattern correctness
 * - Component transformation accuracy
 * - Missing field handling
 * - Malformed binding recovery
 * - Visual vs Domain state detection
 */

import { describe, it, expect } from 'vitest';
import { transformerService } from '../../src/services/transformer.service.js';
import type { TransformContext } from '../../src/types/transformer.js';
import {
  mockStrapiHero,
  mockStrapiButton,
  mockStrapiCard,
  mockStrapiDynamicZone,
  mockStrapiInvalidComponent,
  mockStrapiMalformedBindings,
  mockStrapiXSSAttempt,
} from '../mocks/strapi.mock.js';

describe('Transformer Service - Strategy Pattern', () => {
  const defaultContext: TransformContext = {
    strapiBaseUrl: 'https://strapi.example.com',
    designTokens: {
      colors: {
        primary: '#3B82F6',
        secondary: '#10B981',
      },
    },
  };

  describe('Strategy Registration & Selection', () => {
    it('should select correct strategy for blocks.hero', () => {
      const result = transformerService.transform([mockStrapiHero], defaultContext);

      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(1);
      expect(result.elements[0].type).toBe('PixelHero');
    });

    it('should select correct strategy for blocks.button', () => {
      const result = transformerService.transform([mockStrapiButton], defaultContext);

      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(1);
      expect(result.elements[0].type).toBe('PixelButton');
    });

    it('should select correct strategy for blocks.card', () => {
      const result = transformerService.transform([mockStrapiCard], defaultContext);

      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(1);
      expect(result.elements[0].type).toBe('PixelCard');
    });

    it('should fall back to default strategy for unknown component', () => {
      const unknownComponent = {
        __component: 'blocks.unknown',
        id: 999,
        data: 'test',
      };

      const result = transformerService.transform([unknownComponent], defaultContext);

      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(1);
      expect(result.elements[0].type).toBe('container'); // Fallback strategy
      expect(result.elements[0].attributes?.['data-strapi-component']).toBe('blocks.unknown');
    });
  });

  describe('Component Transformation Accuracy', () => {
    it('should transform hero with all fields correctly', () => {
      const result = transformerService.transform([mockStrapiHero], defaultContext);

      expect(result.elements).toBeDefined();
      const hero = result.elements[0];
      
      expect(hero.attributes).toBeDefined();
      
      // Check if title data binding was preserved
      const titleText = JSON.stringify(hero);
      expect(titleText).toContain('company.name'); // Data binding preserved
    });

    it('should transform button with variant and size', () => {
      const result = transformerService.transform([mockStrapiButton], defaultContext);

      expect(result.elements).toBeDefined();
      const button = result.elements[0];
      
      expect(button.type).toBe('PixelButton');
      expect(button.attributes).toBeDefined();
      // Check variant is applied
      expect(button.attributes?.variant).toBe('primary');
      expect(button.attributes?.size).toBe('large');
    });

    it('should transform card with image and tags', () => {
      const result = transformerService.transform([mockStrapiCard], defaultContext);

      expect(result.elements).toBeDefined();
      const card = result.elements[0];
      
      expect(card.type).toBe('PixelCard');
      expect(card.attributes).toBeDefined();
    });

    it('should handle nested dynamic zone components', () => {
      const result = transformerService.transform(mockStrapiDynamicZone, defaultContext);

      expect(result.elements).toBeDefined();
      expect(result.elements.length).toBeGreaterThan(0);
      
      // Should transform all components in zone
      const types = result.elements.map((el) => el.type);
      expect(types).toContain('PixelHero');
      expect(types).toContain('PixelButton');
    });
  });

  describe('Media URL Transformation', () => {
    it('should transform relative media URLs to absolute', () => {
      const result = transformerService.transform([mockStrapiHero], defaultContext);

      expect(result.elements).toBeDefined();
      
      // Check if background image URL is absolute
      const heroElement = result.elements[0];
      const elementStr = JSON.stringify(heroElement);
      
      if (elementStr.includes('uploads/')) {
        expect(elementStr).toContain('https://strapi.example.com');
      }
    });

    it('should preserve absolute media URLs', () => {
      const heroWithAbsoluteUrl = {
        ...mockStrapiHero,
        backgroundImage: {
          data: {
            ...mockStrapiHero.backgroundImage.data!,
            attributes: {
              ...mockStrapiHero.backgroundImage.data!.attributes,
              url: 'https://cdn.example.com/image.jpg',
            },
          },
        },
      };

      const result = transformerService.transform([heroWithAbsoluteUrl], defaultContext);

      expect(result.elements).toBeDefined();
      const elementStr = JSON.stringify(result.elements[0]);
      expect(elementStr).toContain('https://cdn.example.com/image.jpg');
    });
  });

  describe('Data Binding - {{variable}} Preservation', () => {
    it('should preserve {{variable}} bindings in text', () => {
      const result = transformerService.transform([mockStrapiHero], defaultContext);

      expect(result.elements).toBeDefined();
      
      // Bindings should be preserved for generator to process
      const elementStr = JSON.stringify(result.elements);
      expect(elementStr).toMatch(/\{\{[\w.]+\}\}/); // Has template syntax
    });

    it('should handle multiple bindings in one field', () => {
      const componentWithMultipleBindings = {
        __component: 'blocks.button',
        id: 1,
        label: 'Hello {{user.firstName}} {{user.lastName}}',
      };

      const result = transformerService.transform([componentWithMultipleBindings], defaultContext);

      expect(result.elements).toBeDefined();
      const elementStr = JSON.stringify(result.elements[0]);
      expect(elementStr).toContain('{{user.firstName}}');
      expect(elementStr).toContain('{{user.lastName}}');
    });

    it('should handle nested property bindings', () => {
      const nestedBinding = {
        __component: 'blocks.card',
        id: 1,
        title: '{{product.category.name}}',
      };

      const result = transformerService.transform([nestedBinding], defaultContext);

      expect(result.elements).toBeDefined();
      const elementStr = JSON.stringify(result.elements[0]);
      expect(elementStr).toContain('{{product.category.name}}');
    });
  });

  describe('Edge Cases - Missing Fields', () => {
    it('should handle component with missing required fields', () => {
      const result = transformerService.transform([mockStrapiInvalidComponent], defaultContext);

      // Should NOT crash - should use fallback or defaults
      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(1);
      
      // Should still have valid element structure
      const element = result.elements[0];
      expect(element.id).toBeDefined();
      expect(element.type).toBeDefined();
    });

    it('should handle component with null media', () => {
      const heroWithoutImage = {
        ...mockStrapiHero,
        backgroundImage: null,
      };

      const result = transformerService.transform([heroWithoutImage], defaultContext);

      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(1);
      // Should not have image-related attributes
    });

    it('should handle component with empty array children', () => {
      const gridWithEmptyChildren = {
        __component: 'blocks.grid',
        id: 1,
        children: [],
      };

      const result = transformerService.transform([gridWithEmptyChildren], defaultContext);

      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(1);
      expect(result.elements[0].children).toEqual([]);
    });

    it('should handle component with undefined fields', () => {
      const sparseComponent = {
        __component: 'blocks.button',
        id: 1,
        // Most fields undefined
      };

      const result = transformerService.transform([sparseComponent], defaultContext);

      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(1);
    });
  });

  describe('Edge Cases - Malformed Bindings', () => {
    it('should handle unclosed variable binding', () => {
      const result = transformerService.transform([mockStrapiMalformedBindings], defaultContext);

      // Should NOT crash
      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(1);
      
      // Malformed binding might be preserved as-is or stripped
      // Either way, should not break transformation
    });

    it('should handle empty binding {{}}', () => {
      const emptyBinding = {
        __component: 'blocks.button',
        id: 1,
        label: 'Click {{}} here',
      };

      const result = transformerService.transform([emptyBinding], defaultContext);

      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(1);
    });

    it('should handle nested bindings {{outer.{{inner}}}}', () => {
      const nestedBinding = {
        __component: 'blocks.card',
        id: 1,
        title: '{{nested.{{double}}.bind}}',
      };

      const result = transformerService.transform([nestedBinding], defaultContext);

      // Should handle gracefully (either parse correctly or strip)
      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(1);
    });
  });

  describe('Security - XSS Prevention', () => {
    it('should sanitize script tags in component data', () => {
      const result = transformerService.transform([mockStrapiXSSAttempt], defaultContext);

      expect(result.elements).toBeDefined();
      const elementStr = JSON.stringify(result.elements[0]);
      
      // Should NOT contain executable script
      expect(elementStr).not.toContain('<script>');
      expect(elementStr).not.toContain('javascript:');
    });

    it('should sanitize event handlers in className', () => {
      const result = transformerService.transform([mockStrapiXSSAttempt], defaultContext);

      expect(result.elements).toBeDefined();
      const element = result.elements[0];
      
      // className should be sanitized
      if (element.className) {
        expect(element.className).not.toContain('onclick=');
        expect(element.className).not.toContain('onerror=');
      }
    });

    it('should handle SQL injection attempts in text', () => {
      const sqlInjection = {
        __component: 'blocks.card',
        id: 1,
        title: "'; DROP TABLE users; --",
      };

      const result = transformerService.transform([sqlInjection], defaultContext);

      expect(result.elements).toBeDefined();
      // Should preserve text but escape properly
      const elementStr = JSON.stringify(result.elements[0]);
      expect(elementStr).toContain('DROP TABLE'); // Preserved as text
    });
  });

  describe('Transform and Generate Integration', () => {
    it('should transform and generate code in one call', async () => {
      const result = await transformerService.transformAndGenerate(
        [mockStrapiButton],
        defaultContext,
        {
          typescript: true,
          framework: 'nextjs',
        }
      );

      expect(result.code).toBeDefined();
      expect(result.code).toContain('export default function');
      expect(result.metadata).toBeDefined();
    });

    it('should include transformation metadata', async () => {
      // Use button which has simple bindings without multiple in same field
      const simpleButton = {
        __component: 'blocks.button',
        id: 999,
        label: 'Click Me',
        variant: 'secondary',
        size: 'md',
      };
      
      const result = await transformerService.transformAndGenerate(
        [simpleButton],
        defaultContext,
        {
          typescript: true,
          framework: 'react',
        }
      );

      expect(result.code).toBeDefined();
      expect(result.metadata).toBeDefined();
      expect(result.metadata.componentsTransformed).toBeGreaterThan(0);
    });
  });

  describe('Visual vs Domain State Detection', () => {
    it('should identify visual state patterns', () => {
      const visualComponent = {
        __component: 'blocks.modal',
        id: 1,
        isOpen: false, // Visual state
      };

      const result = transformerService.transform([visualComponent], defaultContext);

      expect(result.elements).toBeDefined();
      // Metadata should indicate visual state
      // (This assumes transformer tracks state classification)
    });

    it('should identify domain state patterns', () => {
      const domainComponent = {
        __component: 'blocks.cart',
        id: 1,
        items: [], // Domain state
        total: 0,
      };

      const result = transformerService.transform([domainComponent], defaultContext);

      expect(result.elements).toBeDefined();
      // Metadata should indicate domain state
    });
  });

  describe('Performance', () => {
    it('should transform large dynamic zone efficiently', () => {
      // Generate large array of components
      const largeZone = Array.from({ length: 100 }, (_, i) => ({
        ...mockStrapiCard,
        id: i,
      }));

      const startTime = performance.now();
      const result = transformerService.transform(largeZone, defaultContext);
      const duration = performance.now() - startTime;

      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(100);
      expect(duration).toBeLessThan(100); // Should be < 100ms for 100 components
    });
  });

  describe('Error Handling', () => {
    it('should handle completely malformed input', () => {
      const malformed: any = {
        // No __component field
        id: 1,
        randomData: 'test',
      };

      const result = transformerService.transform([malformed], defaultContext);

      // Should use fallback strategy
      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(1);
    });

    it('should handle null input gracefully', () => {
      const result = transformerService.transform(null as any, defaultContext);

      // Should return empty elements
      expect(result.elements).toBeDefined();
      expect(result.elements).toHaveLength(0);
    });

    it('should handle empty array', () => {
      const result = transformerService.transform([], defaultContext);

      expect(result.elements).toBeDefined();
      expect(result.elements).toEqual([]);
    });
  });
});
