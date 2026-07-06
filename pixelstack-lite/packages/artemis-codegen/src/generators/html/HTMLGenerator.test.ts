import { describe, it, expect } from 'vitest';
import { HTMLGenerator } from './HTMLGenerator';
import type { ContainerElement, ElementId } from 'artemis-core';
import { ElementType } from 'artemis-core';

/**
 * Helper function to create test elements
 */
function createTestElement(overrides: Partial<ContainerElement> = {}): ContainerElement {
  return {
    id: 'test-id' as ElementId,
    type: ElementType.CONTAINER,
    transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
    styles: {
      layout: { width: '100%', height: 'auto', position: 'relative' },
      spacing: { padding: { top: '20px', right: '20px', bottom: '20px', left: '20px' } },
    },
    metadata: { createdAt: Date.now(), updatedAt: Date.now(), locked: false, visible: true, collapsed: false },
    children: [],
    ...overrides,
  } as ContainerElement;
}

describe('HTMLGenerator', () => {
  describe('Basic HTML Generation', () => {
    it('should generate a complete HTML document', () => {
      const generator = new HTMLGenerator({ title: 'Test Page' });
      const element = createTestElement();
      const result = generator.generate(element);

      expect(result.html).toContain('<!DOCTYPE html>');
      expect(result.html).toContain('<html lang="en">');
      expect(result.html).toContain('<title>Test Page</title>');
      expect(result.html).toContain('</html>');
    });

    it('should include responsive meta tags by default', () => {
      const generator = new HTMLGenerator();
      const element = createTestElement();
      const result = generator.generate(element);

      expect(result.html).toContain('<meta name="viewport"');
    });

    it('should not include responsive meta tags when disabled', () => {
      const generator = new HTMLGenerator({ responsive: false });
      const element = createTestElement();
      const result = generator.generate(element);

      expect(result.html).not.toContain('<meta name="viewport"');
    });

    it('should generate div element from container type', () => {
      const generator = new HTMLGenerator();
      const element = createTestElement();
      const result = generator.generate(element);

      expect(result.html).toContain('<div');
      expect(result.html).toContain('</div>');
    });
  });

  describe('CSS Generation', () => {
    it('should generate CSS for layout properties', () => {
      const generator = new HTMLGenerator();
      const element = createTestElement({
        styles: {
          layout: {
            width: '100%',
            height: '200px',
            position: 'relative',
          },
        },
      });

      const result = generator.generate(element);

      expect(result.css).toContain('width: 100%');
      expect(result.css).toContain('height: 200px');
      expect(result.css).toContain('position: relative');
    });

    it('should generate CSS for spacing properties', () => {
      const generator = new HTMLGenerator();
      const element = createTestElement({
        styles: {
          spacing: {
            padding: {
              top: '10px',
              right: '20px',
              bottom: '10px',
              left: '20px',
            },
            margin: {
              top: '5px',
              right: '5px',
              bottom: '5px',
              left: '5px',
            },
          },
        },
      });

      const result = generator.generate(element);

      expect(result.css).toContain('padding-top: 10px');
      expect(result.css).toContain('padding-right: 20px');
      expect(result.css).toContain('margin-top: 5px');
    });

    it('should generate CSS for typography properties', () => {
      const generator = new HTMLGenerator();
      const element = createTestElement({
        styles: {
          typography: {
            fontFamily: 'Arial',
            fontSize: '16px',
            fontWeight: 700,
            color: '#333',
          },
        },
      });

      const result = generator.generate(element);

      expect(result.css).toContain('font-family: Arial');
      expect(result.css).toContain('font-size: 16px');
      expect(result.css).toContain('font-weight: 700');
      expect(result.css).toContain('color: #333');
    });

    it('should not include CSS when includeStyles is false', () => {
      const generator = new HTMLGenerator({ includeStyles: false });
      const element = createTestElement();
      const result = generator.generate(element);

      expect(result.css).toBe('');
      expect(result.html).not.toContain('<style>');
    });
  });

  describe('Framework Integration', () => {
    it('should include Tailwind CDN when framework is tailwind', () => {
      const generator = new HTMLGenerator({ cssFramework: 'tailwind' });
      const element = createTestElement();
      const result = generator.generate(element);

      expect(result.html).toContain('cdn.tailwindcss.com');
      expect(result.dependencies).toContainEqual(
        expect.objectContaining({ name: 'tailwindcss' })
      );
    });

    it('should include Bootstrap CDN when framework is bootstrap', () => {
      const generator = new HTMLGenerator({ cssFramework: 'bootstrap' });
      const element = createTestElement();
      const result = generator.generate(element);

      expect(result.html).toContain('bootstrap');
      expect(result.dependencies).toContainEqual(
        expect.objectContaining({ name: 'bootstrap' })
      );
    });

    it('should add Tailwind classes when framework is enabled', () => {
      const generator = new HTMLGenerator({ cssFramework: 'tailwind' });
      const element = createTestElement({
        styles: {
          flex: {
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          },
        },
      });

      const result = generator.generate(element);

      expect(result.html).toContain('class=');
      expect(result.html).toContain('flex');
    });
  });

  describe('Element Tree Rendering', () => {
    it('should render parent element with ID', () => {
      const generator = new HTMLGenerator();
      const element = createTestElement({
        id: 'parent-id' as ElementId,
      });

      const result = generator.generate(element);

      expect(result.html).toContain('id="element-parent-id"');
    });

    it('should render text content', () => {
      const generator = new HTMLGenerator();
      const element: any = {
        ...createTestElement(),
        type: ElementType.TEXT,
        content: 'Hello World',
      };

      const result = generator.generate(element);

      expect(result.html).toContain('Hello World');
    });
  });

  describe('HTML Attributes', () => {
    it('should generate image attributes', () => {
      const generator = new HTMLGenerator();
      const element: any = {
        ...createTestElement(),
        type: ElementType.IMAGE,
        src: 'image.jpg',
        alt: 'Test image',
      };

      const result = generator.generate(element);

      expect(result.html).toContain('src="image.jpg"');
      expect(result.html).toContain('alt="Test image"');
    });

    it('should generate button attributes', () => {
      const generator = new HTMLGenerator();
      const element: any = {
        ...createTestElement(),
        type: ElementType.BUTTON,
        buttonType: 'submit',
      };

      const result = generator.generate(element);

      expect(result.html).toContain('type="submit"');
    });

    it('should generate input attributes', () => {
      const generator = new HTMLGenerator();
      const element: any = {
        ...createTestElement(),
        type: ElementType.INPUT,
        inputType: 'text',
        placeholder: 'Enter text',
        name: 'username',
      };

      const result = generator.generate(element);

      expect(result.html).toContain('type="text"');
      expect(result.html).toContain('placeholder="Enter text"');
      expect(result.html).toContain('name="username"');
    });
  });

  describe('Minification', () => {
    it('should minify HTML when enabled', () => {
      const generator = new HTMLGenerator({ minify: true });
      const element = createTestElement();
      const result = generator.generate(element);

      // Minified HTML should not have excessive whitespace
      expect(result.html).not.toMatch(/\n\s+/);
      expect(result.html.length).toBeLessThan(500); // Approximate check
    });

    it('should format HTML with indentation by default', () => {
      const generator = new HTMLGenerator({ minify: false });
      const element = createTestElement();
      const result = generator.generate(element);

      // Formatted HTML should have newlines and indentation
      expect(result.html).toContain('\n');
    });
  });

  describe('Flexbox and Grid', () => {
    it('should generate flexbox CSS', () => {
      const generator = new HTMLGenerator();
      const element = createTestElement({
        styles: {
          flex: {
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
          },
        },
      });

      const result = generator.generate(element);

      expect(result.css).toContain('display: flex');
      expect(result.css).toContain('flex-direction: row');
      expect(result.css).toContain('justify-content: space-between');
      expect(result.css).toContain('align-items: center');
      expect(result.css).toContain('gap: 10px');
    });

    it('should generate grid CSS', () => {
      const generator = new HTMLGenerator();
      const element = createTestElement({
        styles: {
          grid: {
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gridTemplateRows: 'auto',
            gap: '20px',
          },
        },
      });

      const result = generator.generate(element);

      expect(result.css).toContain('display: grid');
      expect(result.css).toContain('grid-template-columns: repeat(3, 1fr)');
      expect(result.css).toContain('grid-template-rows: auto');
      expect(result.css).toContain('gap: 20px');
    });
  });

  describe('Transform and Effects', () => {
    it('should generate transform CSS', () => {
      const generator = new HTMLGenerator();
      const element = createTestElement({
        transform: {
          x: 100,
          y: 50,
          rotation: 45,
          scaleX: 1.5,
          scaleY: 1.5,
          skewX: 0,
          skewY: 0,
        },
      });

      const result = generator.generate(element);

      expect(result.css).toContain('transform:');
      expect(result.css).toContain('translate(100px, 50px)');
      expect(result.css).toContain('rotate(45deg)');
      expect(result.css).toContain('scale(1.5, 1.5)');
    });

    it('should generate effects CSS', () => {
      const generator = new HTMLGenerator();
      const element = createTestElement({
        styles: {
          effects: {
            opacity: 0.8,
            boxShadow: [
              {
                offsetX: 2,
                offsetY: 2,
                blur: 5,
                spread: 0,
                color: '#000',
              },
            ],
          },
        },
      });

      const result = generator.generate(element);

      expect(result.css).toContain('opacity: 0.8');
    });
  });

  describe('External Resources', () => {
    it('should include external CSS links', () => {
      const generator = new HTMLGenerator({
        externalCSS: ['https://fonts.googleapis.com/css2?family=Roboto'],
      });
      const element = createTestElement();
      const result = generator.generate(element);

      expect(result.html).toContain('<link rel="stylesheet"');
      expect(result.html).toContain('fonts.googleapis.com');
    });

    it('should include external JS scripts', () => {
      const generator = new HTMLGenerator({
        externalJS: ['https://cdn.example.com/script.js'],
      });
      const element = createTestElement();
      const result = generator.generate(element);

      expect(result.html).toContain('<script src="https://cdn.example.com/script.js"');
    });
  });
});
