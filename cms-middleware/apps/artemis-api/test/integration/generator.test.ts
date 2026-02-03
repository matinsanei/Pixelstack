/**
 * @fileoverview Code Generator Integration Tests
 * @module test/integration/generator
 */

import { describe, it, expect } from 'vitest';
import { createCodeGenerator } from '../../src/codegen/generator.js';
import type { CanvasState } from '../../src/schemas/canvas.js';
import { randomUUID } from 'crypto';

// Helper to create valid CanvasState
const createCanvasState = (partial: Partial<CanvasState>): CanvasState => ({
  id: randomUUID(),
  version: 1,
  framework: 'next' as const,
  ...partial,
} as CanvasState);

describe('Code Generator - Next.js App Router', () => {
  describe('Client Component Detection', () => {
    it('should add "use client" for interactive onClick handler', async () => {
      const generator = createCodeGenerator({
        framework: 'nextjs',
        typescript: true,
      });

      const canvasState = createCanvasState({
        name: 'InteractiveButton',
        elements: [
          {
            id: '1',
            type: 'button',
            attributes: {
              onClick: '() => console.log("clicked")',
            },
            children: [],
          },
        ],
      });

      const code = await generator.generate(canvasState);
      
      expect(code).toContain("'use client'");
      expect(code).toContain('InteractiveButton');
    });

    it('should NOT add "use client" for server component', async () => {
      const generator = createCodeGenerator({
        framework: 'nextjs',
        typescript: true,
      });

      const canvasState = createCanvasState({
        name: 'ServerComponent',
        elements: [
          {
            id: '1',
            type: 'container',
            className: 'p-4',
            children: [
              {
                id: '2',
                type: 'text',
                content: 'Static content',
                children: [],
              },
            ],
          },
        ],
      });

      const code = await generator.generate(canvasState);
      
      expect(code).not.toContain("'use client'");
      expect(code).toContain('ServerComponent');
    });

    it('should add "use client" for form with onChange', async () => {
      const generator = createCodeGenerator({
        framework: 'nextjs',
        typescript: true,
      });

      const canvasState = createCanvasState({
        name: 'FormComponent',
        elements: [
          {
            id: '1',
            type: 'input',
            attributes: {
              type: 'text',
              onChange: '(e) => setEmail(e.target.value)',
            },
            children: [],
          },
        ],
      });

      const code = await generator.generate(canvasState);
      
      expect(code).toContain("'use client'");
    });
  });

  describe('PixelStack Component Registry', () => {
    it('should generate import for PixelButton', async () => {
      const generator = createCodeGenerator({
        framework: 'nextjs',
        typescript: true,
        useAbsoluteImports: true,
      });

      const canvasState = createCanvasState({
        name: 'PixelButtonDemo',
        elements: [
          {
            id: '1',
            type: 'PixelButton',
            attributes: {
              variant: 'primary',
              size: 'md',
            },
            children: [],
          },
        ],
      });

      const code = await generator.generate(canvasState);
      
      expect(code).toContain('PixelButton');
      expect(code).toContain('@/components/ui/pixel-button');
      expect(code).toContain('import { PixelButton }');
    });

    it('should generate PixelCard with props', async () => {
      const generator = createCodeGenerator({
        framework: 'nextjs',
        typescript: true,
      });

      const canvasState = createCanvasState({
        name: 'CardDemo',
        elements: [
          {
            id: '1',
            type: 'PixelCard',
            attributes: {
              variant: 'elevated',
              padding: 'lg',
              pixelCorners: true,
            },
            children: [],
          },
        ],
      });

      const code = await generator.generate(canvasState);
      
      expect(code).toContain('PixelCard');
      expect(code).toContain('@/components/ui/pixel-card');
    });
  });

  describe('Design Tokens to CSS Variables', () => {
    it('should generate CSS variable comments from design tokens', async () => {
      const generator = createCodeGenerator({
        framework: 'nextjs',
        typescript: true,
        designTokens: {
          colors: {
            primary: '#3B82F6',
            secondary: '#8B5CF6',
          },
          spacing: {
            base: 4,
          },
          borderRadius: {
            md: '8px',
          },
        },
      });

      const canvasState = createCanvasState({
        name: 'ThemedComponent',
        elements: [
          {
            id: '1',
            type: 'container',
            children: [],
          },
        ],
      });

      const code = await generator.generate(canvasState);
      
      expect(code).toContain('--color-primary: #3B82F6');
      expect(code).toContain('--color-secondary: #8B5CF6');
      expect(code).toContain('--spacing-base: 4px');
      expect(code).toContain('--radius-md: 8px');
    });

    it('should handle typography tokens', async () => {
      const generator = createCodeGenerator({
        framework: 'nextjs',
        typescript: true,
        designTokens: {
          typography: {
            fontFamily: {
              sans: 'Inter, sans-serif',
            },
            fontSize: {
              base: '16px',
            },
          },
        },
      });

      const canvasState = createCanvasState({
        name: 'TypographyTest',
        elements: [{ id: '1', type: 'text', content: 'Test', children: [] }],
      });

      const code = await generator.generate(canvasState);
      
      expect(code).toContain('--font-sans: Inter, sans-serif');
      expect(code).toContain('--text-base: 16px');
    });
  });

  describe('Absolute Imports', () => {
    it('should use @/ alias for imports when enabled', async () => {
      const generator = createCodeGenerator({
        framework: 'nextjs',
        typescript: true,
        useAbsoluteImports: true,
      });

      const canvasState = createCanvasState({
        name: 'ImportTest',
        elements: [
          {
            id: '1',
            type: 'PixelButton',
            children: [],
          },
        ],
      });

      const code = await generator.generate(canvasState);
      
      expect(code).toContain("from '@/components");
      expect(code).not.toContain("from '../components");
    });
  });

  describe('Complex Nested Structure', () => {
    it('should generate nested components with client directives', async () => {
      const generator = createCodeGenerator({
        framework: 'nextjs',
        typescript: true,
      });

      const canvasState = createCanvasState({
        name: 'ComplexForm',
        elements: [
          {
            id: '1',
            type: 'PixelCard',
            attributes: {
              variant: 'elevated',
            },
            children: [
              {
                id: '2',
                type: 'text',
                content: 'Login Form',
                tag: 'h2',
                children: [],
              },
              {
                id: '3',
                type: 'input',
                attributes: {
                  type: 'email',
                  placeholder: 'Email',
                  onChange: '(e) => setEmail(e.target.value)',
                },
                children: [],
              },
              {
                id: '4',
                type: 'PixelButton',
                attributes: {
                  variant: 'primary',
                  onClick: '() => handleSubmit()',
                },
                children: [],
              },
            ],
          },
        ],
      });

      const code = await generator.generate(canvasState);
      
      expect(code).toContain("'use client'");
      expect(code).toContain('PixelCard');
      expect(code).toContain('PixelButton');
      expect(code).toContain('input');
      expect(code).toContain('h2');
    });
  });
});

describe('Component Registry Service', () => {
  it('should have PixelStack components registered', async () => {
    const { componentRegistry } = await import('../../src/services/component-registry.service.js');
    
    expect(componentRegistry.hasComponent('PixelButton')).toBe(true);
    expect(componentRegistry.hasComponent('PixelCard')).toBe(true);
    expect(componentRegistry.hasComponent('PixelHero')).toBe(true);
  });

  it('should retrieve component details', async () => {
    const { componentRegistry } = await import('../../src/services/component-registry.service.js');
    
    const pixelButton = componentRegistry.getComponent('PixelButton');
    
    expect(pixelButton).toBeDefined();
    expect(pixelButton?.importPath).toBe('@/components/ui/pixel-button');
    expect(pixelButton?.category).toBe('button');
    expect(pixelButton?.props.length).toBeGreaterThan(0);
  });

  it('should generate proper import statement', async () => {
    const { componentRegistry } = await import('../../src/services/component-registry.service.js');
    
    const importStatement = componentRegistry.generateImport('PixelButton');
    
    expect(importStatement).toBeDefined();
    expect(importStatement?.componentName).toBe('PixelButton');
    expect(importStatement?.importPath).toBe('@/components/ui/pixel-button');
    expect(importStatement?.isDefault).toBe(false);
  });

  it('should validate component props', async () => {
    const { componentRegistry } = await import('../../src/services/component-registry.service.js');
    
    const validation = componentRegistry.validateProps('PixelButton', {
      variant: 'primary',
      size: 'md',
      children: 'Click me',
    });
    
    expect(validation.valid).toBe(true);
    expect(validation.errors).toHaveLength(0);
  });

  it('should fail validation for invalid props', async () => {
    const { componentRegistry } = await import('../../src/services/component-registry.service.js');
    
    const validation = componentRegistry.validateProps('PixelButton', {
      variant: 'invalid-variant',
      size: 'md',
    });
    
    expect(validation.valid).toBe(false);
    expect(validation.errors.length).toBeGreaterThan(0);
  });
});
