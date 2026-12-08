import { describe, it, expect } from 'vitest';
import { AnimationGenerator } from './AnimationGenerator';
import type { AnimationConfig, TimelineConfig } from './AnimationGenerator';
import type { ContainerElement, ElementId } from 'artemis-core';
import { ElementType } from 'artemis-core';

function createTestElement(): ContainerElement {
  return {
    id: 'test-element' as ElementId,
    type: ElementType.CONTAINER,
    transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
    styles: { layout: { width: '100px', height: '100px', position: 'relative' } },
    metadata: { createdAt: Date.now(), updatedAt: Date.now(), locked: false, visible: true, collapsed: false },
    children: [],
    centered: false,
  } as ContainerElement;
}

describe('AnimationGenerator', () => {
  describe('GSAP Animation Generation', () => {
    it('should generate basic GSAP "to" animation', () => {
      const generator = new AnimationGenerator({ library: 'gsap' });
      const config: AnimationConfig = {
        name: 'fadeIn',
        elementId: 'test-element',
        type: 'to',
        duration: 1,
        properties: [{ name: 'opacity', to: 1 }],
      };

      const result = generator.generateAnimation(config);

      expect(result.code).toContain('gsap.to');
      expect(result.code).toContain('#test-element');
      expect(result.code).toContain('opacity');
      expect(result.dependencies).toContainEqual(
        expect.objectContaining({ name: 'gsap' })
      );
    });

    it('should generate GSAP "from" animation', () => {
      const generator = new AnimationGenerator({ library: 'gsap' });
      const config: AnimationConfig = {
        name: 'slideIn',
        elementId: 'test-element',
        type: 'from',
        duration: 0.6,
        properties: [
          { name: 'y', from: 50, to: 0 },
          { name: 'opacity', from: 0, to: 1 },
        ],
      };

      const result = generator.generateAnimation(config);

      expect(result.code).toContain('gsap.from');
      expect(result.code).toContain('y');
      expect(result.code).toContain('opacity');
    });

    it('should generate GSAP "fromTo" animation', () => {
      const generator = new AnimationGenerator({ library: 'gsap' });
      const config: AnimationConfig = {
        name: 'move',
        elementId: 'test-element',
        type: 'fromTo',
        duration: 1,
        properties: [{ name: 'x', from: 0, to: 100 }],
      };

      const result = generator.generateAnimation(config);

      expect(result.code).toContain('gsap.fromTo');
    });

    it('should include animation options (delay, easing, repeat)', () => {
      const generator = new AnimationGenerator({ library: 'gsap' });
      const config: AnimationConfig = {
        name: 'pulse',
        elementId: 'test-element',
        type: 'to',
        duration: 0.5,
        delay: 0.2,
        easing: 'power2.out',
        repeat: -1,
        yoyo: true,
        properties: [{ name: 'scale', to: 1.1 }],
      };

      const result = generator.generateAnimation(config);

      expect(result.code).toContain('delay');
      expect(result.code).toContain('ease');
      expect(result.code).toContain('repeat');
      expect(result.code).toContain('yoyo');
    });

    it('should generate GSAP timeline', () => {
      const generator = new AnimationGenerator({ library: 'gsap' });
      const config: TimelineConfig = {
        name: 'intro',
        animations: [
          {
            name: 'step1',
            elementId: 'element1',
            type: 'from',
            duration: 0.5,
            properties: [{ name: 'opacity', from: 0, to: 1 }],
          },
          {
            name: 'step2',
            elementId: 'element2',
            type: 'from',
            duration: 0.5,
            properties: [{ name: 'y', from: 50, to: 0 }],
            position: '+=0.2',
          },
        ],
      };

      const result = generator.generateTimeline(config);

      expect(result.code).toContain('gsap.timeline');
      expect(result.code).toContain('intro');
      expect(result.code).toContain('.from');
      expect(result.dependencies).toContainEqual(
        expect.objectContaining({ name: 'gsap' })
      );
    });
  });

  describe('Framer Motion Generation', () => {
    it('should generate Framer Motion animation variants', () => {
      const generator = new AnimationGenerator({ library: 'framer-motion' });
      const config: AnimationConfig = {
        name: 'fadeIn',
        elementId: 'test-element',
        type: 'from',
        duration: 0.6,
        properties: [{ name: 'opacity', from: 0, to: 1 }],
      };

      const result = generator.generateAnimation(config);

      expect(result.code).toContain('variants');
      expect(result.code).toContain('initial');
      expect(result.code).toContain('animate');
      expect(result.code).toContain('motion.div');
      expect(result.dependencies).toContainEqual(
        expect.objectContaining({ name: 'framer-motion' })
      );
    });

    it('should include transition options in Framer Motion', () => {
      const generator = new AnimationGenerator({ library: 'framer-motion' });
      const config: AnimationConfig = {
        name: 'slide',
        elementId: 'test-element',
        type: 'from',
        duration: 1,
        delay: 0.5,
        easing: 'ease-out',
        properties: [{ name: 'y', from: 50, to: 0 }],
      };

      const result = generator.generateAnimation(config);

      expect(result.code).toContain('transition');
      expect(result.code).toContain('duration');
    });
  });

  describe('CSS Animation Generation', () => {
    it('should generate CSS keyframes animation', () => {
      const generator = new AnimationGenerator({ library: 'css' });
      const config: AnimationConfig = {
        name: 'fadeIn',
        elementId: 'test-element',
        type: 'from',
        duration: 1,
        properties: [{ name: 'opacity', from: 0, to: 1 }],
      };

      const result = generator.generateAnimation(config);

      expect(result.code).toContain('@keyframes fadeIn');
      expect(result.code).toContain('0%');
      expect(result.code).toContain('100%');
      expect(result.code).toContain('animation:');
      expect(result.htmlAttributes).toBeDefined();
      expect(result.htmlAttributes?.class).toBe('fadeIn');
    });

    it('should generate CSS animation with duration and easing', () => {
      const generator = new AnimationGenerator({ library: 'css' });
      const config: AnimationConfig = {
        name: 'slide',
        elementId: 'test-element',
        type: 'to',
        duration: 0.5,
        easing: 'ease-in-out',
        properties: [{ name: 'x', to: 100 }],
      };

      const result = generator.generateAnimation(config);

      expect(result.code).toContain('0.5s');
      expect(result.code).toContain('ease-in-out');
    });

    it('should generate infinite CSS animation', () => {
      const generator = new AnimationGenerator({ library: 'css' });
      const config: AnimationConfig = {
        name: 'pulse',
        elementId: 'test-element',
        type: 'to',
        duration: 1,
        repeat: -1,
        properties: [{ name: 'scale', to: 1.1 }],
      };

      const result = generator.generateAnimation(config);

      expect(result.code).toContain('infinite');
    });

    it('should generate CSS timeline as keyframes', () => {
      const generator = new AnimationGenerator({ library: 'css' });
      const config: TimelineConfig = {
        name: 'sequence',
        animations: [
          {
            name: 'step1',
            elementId: 'test',
            type: 'to',
            duration: 1,
            properties: [{ name: 'opacity', to: 1 }],
          },
          {
            name: 'step2',
            elementId: 'test',
            type: 'to',
            duration: 1,
            properties: [{ name: 'y', to: 100 }],
          },
        ],
      };

      const result = generator.generateTimeline(config);

      expect(result.code).toContain('@keyframes sequence');
      expect(result.code).toContain('0%');
      expect(result.code).toContain('animation:');
    });
  });

  describe('Preset Animations', () => {
    it('should generate fadeIn preset', () => {
      const config = AnimationGenerator.getPresetAnimation('fadeIn', 'test');
      
      expect(config.name).toBe('fadeIn');
      expect(config.type).toBe('from');
      expect(config.properties).toBeDefined();
      expect(config.properties?.some(p => p.name === 'opacity')).toBe(true);
    });

    it('should generate fadeOut preset', () => {
      const config = AnimationGenerator.getPresetAnimation('fadeOut', 'test');
      
      expect(config.name).toBe('fadeOut');
      expect(config.type).toBe('to');
    });

    it('should generate slideUp preset', () => {
      const config = AnimationGenerator.getPresetAnimation('slideUp', 'test');
      
      expect(config.name).toBe('slideUp');
      expect(config.properties?.some(p => p.name === 'y')).toBe(true);
      expect(config.properties?.some(p => p.name === 'opacity')).toBe(true);
    });

    it('should generate slideDown preset', () => {
      const config = AnimationGenerator.getPresetAnimation('slideDown', 'test');
      
      expect(config.name).toBe('slideDown');
      expect(config.properties?.some(p => p.name === 'y')).toBe(true);
    });

    it('should generate scaleIn preset', () => {
      const config = AnimationGenerator.getPresetAnimation('scaleIn', 'test');
      
      expect(config.name).toBe('scaleIn');
      expect(config.easing).toBe('back.out');
      expect(config.properties?.some(p => p.name === 'scale')).toBe(true);
    });

    it('should generate scaleOut preset', () => {
      const config = AnimationGenerator.getPresetAnimation('scaleOut', 'test');
      
      expect(config.name).toBe('scaleOut');
      expect(config.easing).toBe('back.in');
    });
  });

  describe('Element-based Generation', () => {
    it('should generate animation from element', () => {
      const generator = new AnimationGenerator({ library: 'gsap' });
      const element = createTestElement();
      
      const result = generator.generateFromElement(element, 'fadeIn');

      expect(result.code).toContain('gsap');
      expect(result.code).toContain(element.id);
      expect(result.dependencies).toContainEqual(
        expect.objectContaining({ name: 'gsap' })
      );
    });

    it('should use default animation name', () => {
      const generator = new AnimationGenerator({ library: 'gsap' });
      const element = createTestElement();
      
      const result = generator.generateFromElement(element);

      expect(result.code).toBeDefined();
    });
  });

  describe('Library-specific Features', () => {
    it('should handle GSAP-specific easings', () => {
      const generator = new AnimationGenerator({ library: 'gsap' });
      const config: AnimationConfig = {
        name: 'bounce',
        elementId: 'test',
        type: 'to',
        duration: 1,
        easing: 'bounce.out',
        properties: [{ name: 'y', to: 0 }],
      };

      const result = generator.generateAnimation(config);

      expect(result.code).toContain('bounce.out');
    });

    it('should handle elastic easing', () => {
      const generator = new AnimationGenerator({ library: 'gsap' });
      const config: AnimationConfig = {
        name: 'elastic',
        elementId: 'test',
        type: 'to',
        duration: 1,
        easing: 'elastic.out',
        properties: [{ name: 'scale', to: 1 }],
      };

      const result = generator.generateAnimation(config);

      expect(result.code).toContain('elastic.out');
    });

    it('should handle power easings', () => {
      const generator = new AnimationGenerator({ library: 'gsap' });
      const config: AnimationConfig = {
        name: 'power',
        elementId: 'test',
        type: 'to',
        duration: 1,
        easing: 'power4.inOut',
        properties: [{ name: 'x', to: 100 }],
      };

      const result = generator.generateAnimation(config);

      expect(result.code).toContain('power4.inOut');
    });
  });

  describe('Complex Animations', () => {
    it('should handle multiple properties', () => {
      const generator = new AnimationGenerator({ library: 'gsap' });
      const config: AnimationConfig = {
        name: 'complex',
        elementId: 'test',
        type: 'to',
        duration: 1,
        properties: [
          { name: 'x', to: 100 },
          { name: 'y', to: 50 },
          { name: 'rotation', to: 45 },
          { name: 'scale', to: 1.5 },
          { name: 'opacity', to: 0.8 },
        ],
      };

      const result = generator.generateAnimation(config);

      expect(result.code).toContain('x');
      expect(result.code).toContain('y');
      expect(result.code).toContain('rotation');
      expect(result.code).toContain('scale');
      expect(result.code).toContain('opacity');
    });

    it('should handle timeline with positioning', () => {
      const generator = new AnimationGenerator({ library: 'gsap' });
      const config: TimelineConfig = {
        name: 'stagger',
        animations: [
          {
            name: 'anim1',
            elementId: 'el1',
            type: 'from',
            duration: 0.5,
            properties: [{ name: 'opacity', from: 0, to: 1 }],
          },
          {
            name: 'anim2',
            elementId: 'el2',
            type: 'from',
            duration: 0.5,
            properties: [{ name: 'opacity', from: 0, to: 1 }],
            position: '+=0.1',
          },
          {
            name: 'anim3',
            elementId: 'el3',
            type: 'from',
            duration: 0.5,
            properties: [{ name: 'opacity', from: 0, to: 1 }],
            position: '+=0.1',
          },
        ],
      };

      const result = generator.generateTimeline(config);

      expect(result.code).toContain('+=0.1');
    });
  });
});
