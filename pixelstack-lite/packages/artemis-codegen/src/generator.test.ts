/**
 * @file generator.test.ts
 * @description Unit tests for code generator
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { generateCode, CodeGenerator } from './generator';
import type { AnyElement } from './types';
import { ElementType } from 'artemis-core/src/types';

/**
 * Helper function to generate JSX from simple element array
 */
function generateJSX(elements: Array<{ id: string; type: string; styles?: any; children?: string[] }>): string {
  // Convert array to elements record
  const elementsRecord: Record<string, AnyElement> = {};
  
  elements.forEach((el) => {
    elementsRecord[el.id] = {
      id: el.id as any,
      type: el.type as any,
      transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
      styles: el.styles || {},
      metadata: {
        createdAt: Date.now(),
        updatedAt: Date.now(),
        locked: false,
        visible: true,
        collapsed: false,
      },
      children: (el.children || []) as any[],
    } as any;
  });
  
  // Generate code using first element as root
  const rootId = elements[0].id;
  const result = generateCode(elementsRecord, rootId, {
    styleApproach: 'inline',
    format: false,
  });
  
  return result.code;
}

describe('CodeGenerator', () => {
  describe('generateJSX', () => {
    it('should generate valid JSX from elements', () => {
      const code = generateJSX([
        { 
          id: '1', 
          type: 'div', 
          styles: { 
            background: { color: '#fff' },
            layout: { width: '100px', height: '50px' }
          } 
        }
      ]);
      
      expect(code).toContain('div');
      expect(code).toContain('style');
      expect(code).toContain('#fff');
    });

    it('should generate JSX with multiple styles', () => {
      const code = generateJSX([
        { 
          id: '1', 
          type: 'div', 
          styles: { 
            background: { color: '#fff' },
            layout: { width: '200px', height: '100px' }
          } 
        }
      ]);
      
      expect(code).toContain('backgroundColor');
      expect(code).toContain('#fff');
      expect(code).toContain('width');
      expect(code).toContain('200px');
      expect(code).toContain('height');
      expect(code).toContain('100px');
    });

    it('should generate JSX for button element', () => {
      const code = generateJSX([
        { id: '1', type: 'button', styles: {} }
      ]);
      
      expect(code).toContain('button');
    });

    it('should generate JSX for text element', () => {
      const code = generateJSX([
        { id: '1', type: 'text', styles: {} }
      ]);
      
      // Text elements are rendered as <p> tags
      expect(code).toContain('p');
    });

    it('should generate JSX for input element', () => {
      const code = generateJSX([
        { id: '1', type: 'input', styles: {} }
      ]);
      
      expect(code).toContain('input');
    });
  });

  describe('CodeGenerator class', () => {
    let generator: CodeGenerator;
    let elements: Record<string, AnyElement>;

    beforeEach(() => {
      generator = new CodeGenerator({
        styleApproach: 'inline',
        format: false,
      });

      elements = {
        'div_1': {
          id: 'div_1' as any,
          type: ElementType.DIV,
          transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
          styles: { background: '#fff' } as any,
          metadata: {
            createdAt: Date.now(),
            updatedAt: Date.now(),
            locked: false,
            visible: true,
            collapsed: false,
          },
          children: [],
        } as any,
      };
    });

    it('should create CodeGenerator instance', () => {
      expect(generator).toBeDefined();
      expect(generator).toBeInstanceOf(CodeGenerator);
    });

    it('should generate code with React import', () => {
      const result = generator.generateCode(elements, 'div_1');
      
      expect(result.code).toContain('import');
      expect(result.code).toContain('React');
    });

    it('should generate component function', () => {
      const result = generator.generateCode(elements, 'div_1');
      
      expect(result.code).toContain('function');
      expect(result.code).toContain('GeneratedComponent');
    });

    it('should include imports in result', () => {
      const result = generator.generateCode(elements, 'div_1');
      
      expect(result.imports.has('react')).toBe(true);
    });

    it('should handle errors gracefully', () => {
      const result = generator.generateCode({}, 'non_existent_id');
      
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.code).toBe('');
    });

    it('should support Tailwind style approach', () => {
      const tailwindGenerator = new CodeGenerator({
        styleApproach: 'tailwind',
        format: false,
      });

      const result = tailwindGenerator.generateCode(elements, 'div_1');
      
      expect(result.code).toBeDefined();
      expect(result.errors.length).toBe(0);
    });

    it('should generate code with custom component name', () => {
      const customGenerator = new CodeGenerator({
        componentName: 'MyCustomComponent',
        format: false,
      });

      const result = customGenerator.generateCode(elements, 'div_1');
      
      expect(result.code).toContain('MyCustomComponent');
    });

    it('should handle nested elements', () => {
      const nestedElements: Record<string, AnyElement> = {
        'div_1': {
          id: 'div_1' as any,
          type: ElementType.DIV,
          transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
          styles: {},
          metadata: {
            createdAt: Date.now(),
            updatedAt: Date.now(),
            locked: false,
            visible: true,
            collapsed: false,
          },
          children: ['div_2' as any],
        },
        'div_2': {
          id: 'div_2' as any,
          type: ElementType.DIV,
          transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
          styles: {},
          metadata: {
            createdAt: Date.now(),
            updatedAt: Date.now(),
            locked: false,
            visible: true,
            collapsed: false,
          },
          children: [],
        },
      };

      const result = generator.generateCode(nestedElements, 'div_1');
      
      expect(result.code).toBeDefined();
      expect(result.errors.length).toBe(0);
    });

    it('should export default by default', () => {
      const result = generator.generateCode(elements, 'div_1');
      
      expect(result.code).toContain('export default');
    });

    it('should support named export', () => {
      const namedGenerator = new CodeGenerator({
        exportType: 'named',
        format: false,
      });

      const result = namedGenerator.generateCode(elements, 'div_1');
      
      expect(result.code).toContain('export');
    });
  });

  describe('generateCode helper', () => {
    it('should generate code using helper function', () => {
      const elements: Record<string, AnyElement> = {
        'div_1': {
          id: 'div_1' as any,
          type: ElementType.DIV,
          transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
          styles: { background: '#fff' } as any,
          metadata: {
            createdAt: Date.now(),
            updatedAt: Date.now(),
            locked: false,
            visible: true,
            collapsed: false,
          },
          children: [],
        } as any,
      };

      const result = generateCode(elements, 'div_1');
      
      expect(result.code).toBeDefined();
      expect(result.code.length).toBeGreaterThan(0);
    });

    it('should accept options', () => {
      const elements: Record<string, AnyElement> = {
        'div_1': {
          id: 'div_1' as any,
          type: ElementType.DIV,
          transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
          styles: {},
          metadata: {
            createdAt: Date.now(),
            updatedAt: Date.now(),
            locked: false,
            visible: true,
            collapsed: false,
          },
          children: [],
        },
      };

      const result = generateCode(elements, 'div_1', {
        componentName: 'TestComponent',
        format: false,
      });
      
      expect(result.code).toContain('TestComponent');
    });
  });
});
