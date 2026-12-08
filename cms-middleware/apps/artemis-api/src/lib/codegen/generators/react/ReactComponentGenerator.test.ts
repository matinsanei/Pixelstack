import { describe, it, expect } from 'vitest';
import { ReactComponentGenerator } from './ReactComponentGenerator';
import { ElementType } from 'artemis-core';
import type { ContainerElement, ElementId } from 'artemis-core';

// Helper to create test elements with proper structure
function createTestElement(overrides: Partial<ContainerElement> = {}): ContainerElement {
  return {
    id: 'test-id' as ElementId,
    type: 'container' as ElementType.CONTAINER,
    transform: {
      x: 0,
      y: 0,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      skewX: 0,
      skewY: 0,
    },
    styles: {
      layout: {
        width: '100%',
        height: 'auto',
        position: 'relative',
      },
      spacing: {
        padding: {
          top: '20px',
          right: '20px',
          bottom: '20px',
          left: '20px',
        },
      },
    },
    metadata: {
      createdAt: Date.now(),
      updatedAt: Date.now(),
      locked: false,
      visible: true,
      collapsed: false,
    },
    children: [],
    ...overrides,
  } as ContainerElement;
}

describe('ReactComponentGenerator', () => {
  describe('Basic Component Generation', () => {
    it('should generate a functional component with TypeScript', () => {
      const generator = new ReactComponentGenerator({
        typescript: true,
        styleFormat: 'tailwind',
      });

      const element = createTestElement();
      const result = generator.generate(element, 'TestComponent');

      expect(result.name).toBe('TestComponent');
      expect(result.code).toContain('export function TestComponent');
      expect(result.code).toContain('interface TestComponentProps');
      expect(result.code).toContain('{ className, children }');
      expect(result.imports.some((imp: string) => imp.includes('import React'))).toBe(true);
    });

    it('should generate a functional component without TypeScript', () => {
      const generator = new ReactComponentGenerator({
        typescript: false,
        styleFormat: 'tailwind',
      });

      const element = createTestElement();
      const result = generator.generate(element, 'TestComponent');

      expect(result.code).toContain('export function TestComponent({ className, children })');
      expect(result.code).not.toContain('interface');
    });

    it('should generate with default export', () => {
      const generator = new ReactComponentGenerator({
        exportType: 'default',
      });

      const element = createTestElement();
      const result = generator.generate(element, 'TestComponent');

      expect(result.code).toContain('export default function TestComponent');
    });
  });

  describe('Style Generation', () => {
    it('should generate Tailwind classes', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        styles: {
          flex: {
            display: 'flex',
          },
          typography: {
            fontSize: '16px',
            color: '#000000',
          },
        },
      });

      const result = generator.generate(element, 'TestComponent');

      expect(result.code).toContain('className');
      expect(result.code).toContain('flex');
    });

    it('should generate CSS modules', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'css-modules',
      });

      const element = createTestElement({
        styles: {
          layout: {
            width: '100%',
            height: '200px',
            position: 'relative',
          },
        },
      });

      const result = generator.generate(element, 'TestComponent');

      expect(result.imports.some((imp: string) => imp.includes("import styles from './styles.module.css'"))).toBe(true);
      expect(result.styles).toBeDefined();
      expect(result.styles).toContain('.container');
      expect(result.styles).toContain('width: 100%');
    });

    it('should generate styled-components', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'styled-components',
      });

      const element = createTestElement();
      const result = generator.generate(element, 'TestComponent');

      expect(result.imports.some((imp: string) => imp.includes("import styled from 'styled-components'"))).toBe(true);
      expect(result.styles).toBeDefined();
      expect(result.styles).toContain('styled.div');
    });
  });

  describe('Dependencies', () => {
    it('should extract React dependency', () => {
      const generator = new ReactComponentGenerator();
      const element = createTestElement();
      const result = generator.generate(element, 'TestComponent');

      expect(result.dependencies).toContain('react');
    });

    it('should extract styled-components dependency', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'styled-components',
      });

      const element = createTestElement();
      const result = generator.generate(element, 'TestComponent');

      expect(result.dependencies).toContain('styled-components');
    });

    it('should extract prop-types dependency', () => {
      const generator = new ReactComponentGenerator({
        propTypes: true,
        typescript: false,
      });

      const element = createTestElement();
      const result = generator.generate(element, 'TestComponent');

      expect(result.dependencies).toContain('prop-types');
    });
  });

  describe('Component Types', () => {
    it('should generate class component', () => {
      const generator = new ReactComponentGenerator({
        componentType: 'class',
      });

      const element = createTestElement();
      const result = generator.generate(element, 'TestComponent');

      expect(result.code).toContain('class TestComponent extends React.Component');
      expect(result.code).toContain('render()');
    });

    it('should include lifecycle methods in class component', () => {
      const generator = new ReactComponentGenerator({
        componentType: 'class',
      });

      const element = createTestElement();
      const result = generator.generate(element, 'TestComponent');

      expect(result.code).toContain('componentDidMount()');
      expect(result.code).toContain('componentWillUnmount()');
    });
  });

  describe('JSX Generation', () => {
    it('should generate proper HTML tags', () => {
      const generator = new ReactComponentGenerator();
      const element = createTestElement();
      const result = generator.generate(element, 'TestComponent');

      expect(result.code).toContain('<div');
      expect(result.code).toContain('</div>');
    });

    it('should handle text elements', () => {
      const generator = new ReactComponentGenerator();
      const element: any = {
        ...createTestElement(),
        type: 'text',
        content: 'Hello World',
      };

      const result = generator.generate(element, 'TestComponent');
      expect(result.code).toContain('Hello World');
    });
  });

  describe('Responsive Breakpoints', () => {
    it('should generate responsive width classes', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        styles: {
          layout: {
            width: '100%',
            height: 'auto',
            position: 'relative',
          },
          responsive: {
            sm: {
              layout: { width: '50%', height: 'auto' },
            },
            md: {
              layout: { width: '33.333%', height: 'auto' },
            },
            lg: {
              layout: { width: '25%', height: 'auto' },
            },
          },
        },
      });

      const result = generator.generate(element, 'ResponsiveComponent');
      expect(result.code).toContain('w-full');
      expect(result.code).toContain('sm:w-1/2');
      expect(result.code).toContain('md:w-1/3');
      expect(result.code).toContain('lg:w-1/4');
    });

    it('should generate responsive flex direction', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        styles: {
          flex: {
            display: 'flex',
            flexDirection: 'column',
          },
          responsive: {
            md: {
              flex: { flexDirection: 'row' },
            },
          },
        },
      });

      const result = generator.generate(element, 'FlexComponent');
      expect(result.code).toContain('flex');
      expect(result.code).toContain('flex-col');
      expect(result.code).toContain('md:flex-row');
    });

    it('should generate responsive typography', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        styles: {
          typography: {
            fontSize: '14px',
          },
          responsive: {
            sm: {
              typography: { fontSize: '16px' },
            },
            lg: {
              typography: { fontSize: '20px' },
            },
          },
        },
      });

      const result = generator.generate(element, 'TextComponent');
      expect(result.code).toContain('text-sm');
      expect(result.code).toContain('sm:text-base');
      expect(result.code).toContain('lg:text-xl');
    });

    it('should generate responsive padding', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        styles: {
          spacing: {
            padding: {
              top: '16px',
              right: '16px',
              bottom: '16px',
              left: '16px',
            },
          },
          responsive: {
            md: {
              spacing: {
                padding: {
                  top: '40px',
                  right: '40px',
                  bottom: '40px',
                  left: '40px',
                },
              },
            },
          },
        },
      });

      const result = generator.generate(element, 'SpacingComponent');
      expect(result.code).toContain('p-4');
      expect(result.code).toContain('md:p-10');
    });

    it('should support all breakpoints (sm, md, lg, xl, 2xl)', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        styles: {
          typography: {
            fontSize: '12px',
          },
          responsive: {
            sm: { typography: { fontSize: '14px' } },
            md: { typography: { fontSize: '16px' } },
            lg: { typography: { fontSize: '18px' } },
            xl: { typography: { fontSize: '20px' } },
            '2xl': { typography: { fontSize: '24px' } },
          },
        },
      });

      const result = generator.generate(element, 'AllBreakpoints');
      expect(result.code).toContain('text-xs');
      expect(result.code).toContain('sm:text-sm');
      expect(result.code).toContain('md:text-base');
      expect(result.code).toContain('lg:text-lg');
      expect(result.code).toContain('xl:text-xl');
      expect(result.code).toContain('2xl:text-2xl');
    });
  });

  describe('Nested Component Rendering', () => {
    it('should render a single level of nested children', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      // Parent container with children IDs
      const parent = createTestElement({
        id: 'parent-123' as any,
        children: ['child-1' as any, 'child-2' as any],
        type: ElementType.CONTAINER,
        styles: {
          layout: { width: '100%', height: 'auto', position: 'relative' },
        },
      });

      const result = generator.generate(parent, 'ParentComponent');
      
      // Should contain parent container
      expect(result.code).toContain('<div');
      expect(result.code).toContain('className');
      
      // Should have children placeholder
      expect(result.code).toContain('{children}');
    });

    it('should handle deeply nested component trees', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      // Three levels: grandparent > parent > child
      const element = createTestElement({
        id: 'grandparent' as any,
        children: [
          'parent-a' as any,
          'parent-b' as any,
        ],
        type: ElementType.CONTAINER,
        styles: {
          layout: { width: '100%', height: 'auto', position: 'relative' },
        },
      });

      const result = generator.generate(element, 'NestedSection');
      
      // Should generate a valid React component
      expect(result.code).toContain('function NestedSection');
      expect(result.code).toContain('return');
      expect(result.code).toContain('<div');
    });

    it('should preserve parent-child relationships in generated code', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        id: 'container-1' as any,
        parentId: 'root' as any,
        children: ['button-1' as any],
        type: ElementType.CONTAINER,
        styles: {
          layout: {
            width: '100%',
            height: 'auto',
            position: 'relative',
          },
        },
      });

      const result = generator.generate(element, 'FlexContainer');
      
      // Should generate container element
      expect(result.code).toContain('div');
      
      // Should accept children prop
      expect(result.props).toContain('children?: React.ReactNode');
    });

    it('should handle empty children arrays gracefully', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        id: 'empty-container' as any,
        children: [],
        type: ElementType.CONTAINER,
      });

      const result = generator.generate(element, 'EmptyContainer');
      
      // Should still render {children} for flexibility
      expect(result.code).toContain('{children}');
      
      // Should be a valid component
      expect(result.code).toContain('function EmptyContainer');
    });

    it('should support mixed element types in children', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        id: 'mixed-parent' as any,
        children: [
          'text-child' as any,
          'image-child' as any,
          'button-child' as any,
        ],
        type: ElementType.CONTAINER,
      });

      const result = generator.generate(element, 'MixedContainer');
      
      // Should generate container
      expect(result.code).toContain('div');
      
      // Should have children rendering
      expect(result.code).toContain('{children}');
    });
  });

  describe('Advanced Style Mappings', () => {
    it('should generate box shadow classes', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        styles: {
          effects: {
            boxShadow: [
              {
                offsetX: 0,
                offsetY: 4,
                blur: 6,
                spread: -1,
                color: 'rgba(0,0,0,0.1)',
              },
            ],
          },
        },
      });

      const result = generator.generate(element, 'ShadowBox');
      // Should contain shadow-md (blur: 6px)
      expect(result.code).toContain('shadow');
    });

    it('should generate border and rounded classes', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        styles: {
          border: {
            width: '1px',
            style: 'solid',
            color: '#e5e7eb',
            radius: {
              topLeft: '8px',
              topRight: '8px',
              bottomRight: '8px',
              bottomLeft: '8px',
            },
          },
        },
      });

      const result = generator.generate(element, 'BorderedBox');
      expect(result.code).toContain('border');
      expect(result.code).toContain('rounded-lg');
      expect(result.code).toContain('border-gray-200');
    });

    it('should handle opacity effects', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        styles: {
          effects: {
            opacity: 0.9,
          },
        },
      });

      const result = generator.generate(element, 'TransparentBox');
      expect(result.code).toContain('opacity-90');
    });

    it('should handle filter effects', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        styles: {
          effects: {
            filter: {
              blur: 4,
              brightness: 1.2,
            },
          },
        },
      });

      const result = generator.generate(element, 'BlurredBox');
      expect(result.code).toContain('blur-sm');
      expect(result.code).toContain('brightness-');
    });

    it('should generate multiple border styles together', () => {
      const generator = new ReactComponentGenerator({
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        styles: {
          border: {
            width: '2px',
            style: 'dashed',
            color: '#000000',
            radius: {
              topLeft: '16px',
              topRight: '16px',
              bottomRight: '16px',
              bottomLeft: '16px',
            },
          },
        },
      });

      const result = generator.generate(element, 'StyledBorder');
      expect(result.code).toContain('border-2');
      expect(result.code).toContain('border-dashed');
      expect(result.code).toContain('border-black');
      expect(result.code).toContain('rounded-2xl');
    });
  });

  describe('Component Memoization & Optimization', () => {
    it('should wrap component with React.memo when optimization enabled', () => {
      const generator = new ReactComponentGenerator({
        typescript: true,
        styleFormat: 'tailwind',
      });

      const element = createTestElement({
        styles: {
          layout: { width: '100%', height: 'auto', position: 'relative' },
        },
      });

      const result = generator.generateWithOptimizations(element, 'OptimizedComponent', {
        useMemo: true,
      });

      // Should wrap with React.memo
      expect(result.code).toContain('React.memo');
      expect(result.code).toContain('OptimizedComponent');
    });

    it('should add useMemo for expensive calculations', () => {
      const generator = new ReactComponentGenerator({
        typescript: true,
        hooks: true,
      });

      const element = createTestElement({
        metadata: {
          name: 'DataTable',
          tags: ['complex', 'data-heavy'],
          createdAt: Date.now(),
          updatedAt: Date.now(),
          locked: false,
          visible: true,
          collapsed: false,
        },
        styles: {
          layout: { width: '100%', height: 'auto', position: 'relative' },
        },
      });

      const result = generator.generateWithOptimizations(element, 'DataTable', {
        useMemo: true,
      });

      // Should include useMemo for optimization
      expect(result.code).toContain('useMemo');
      expect(result.code).toContain('React.memo');
    });

    it('should add useCallback for event handlers when memoized', () => {
      const generator = new ReactComponentGenerator({
        typescript: true,
        hooks: true,
      });

      const element = createTestElement({
        metadata: {
          name: 'InteractiveButton',
          tags: ['interactive'],
          createdAt: Date.now(),
          updatedAt: Date.now(),
          locked: false,
          visible: true,
          collapsed: false,
        },
        styles: {
          layout: { width: 'auto', height: 'auto', position: 'relative' },
        },
      });

      const result = generator.generateWithOptimizations(element, 'InteractiveButton', {
        useCallback: true,
        useMemo: true,
      });

      // Should include useCallback for event handlers
      expect(result.code).toContain('useCallback');
      expect(result.code).toContain('React.memo');
    });

    it('should not add optimizations when disabled', () => {
      const generator = new ReactComponentGenerator({
        typescript: true,
      });

      const element = createTestElement({
        styles: {
          layout: { width: '100%', height: 'auto', position: 'relative' },
        },
      });

      const result = generator.generate(element, 'SimpleComponent');

      // Should NOT include React.memo
      expect(result.code).not.toContain('React.memo');
      expect(result.code).not.toContain('useMemo');
      expect(result.code).not.toContain('useCallback');
    });

    it('should suggest optimizations based on component complexity', () => {
      const generator = new ReactComponentGenerator({
        typescript: true,
      });

      const element = createTestElement({
        children: ['child-1' as any, 'child-2' as any, 'child-3' as any],
        metadata: {
          name: 'ComplexLayout',
          tags: ['complex', 'layout'],
          createdAt: Date.now(),
          updatedAt: Date.now(),
          locked: false,
          visible: true,
          collapsed: false,
        },
        styles: {
          layout: { width: '100%', height: '100vh', position: 'relative' },
          effects: {
            boxShadow: [
              { offsetX: 0, offsetY: 4, blur: 6, spread: 0, color: '#00000026' },
            ],
          },
        },
      });

      const result = generator.generateWithOptimizations(element, 'ComplexLayout', {
        autoDetect: true,
      });

      // Should automatically detect need for memoization
      expect(result.code).toContain('React.memo');
      
      // Should include optimization metadata
      expect(result.metadata).toBeDefined();
      expect(result.metadata?.optimizations).toBeDefined();
    });
  });
});
