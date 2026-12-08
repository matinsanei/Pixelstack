/**
 * Backdrop Filter Plugin Tests
 * Unit tests for backdrop-filter effects
 * @vitest-environment jsdom
 */

import { describe, it, expect } from 'vitest';
import { BackdropFilterPlugin, BackdropFilterPresets } from '../plugins/backdrop-filter';

describe('BackdropFilterPlugin', () => {
  it('should have correct plugin metadata', () => {
    expect(BackdropFilterPlugin.id).toBe('css-backdrop-filter');
    expect(BackdropFilterPlugin.name).toBe('Backdrop Filter');
    expect(BackdropFilterPlugin.category).toBe('filter');
    expect(BackdropFilterPlugin.gpu).toBe(true);
  });

  it('should have 9 properties', () => {
    expect(BackdropFilterPlugin.properties).toHaveLength(9);
  });

  it('should have blur property with correct config', () => {
    const blurProp = BackdropFilterPlugin.properties.find(p => p.id === 'blur');
    expect(blurProp).toBeDefined();
    expect(blurProp?.type).toBe('range');
    expect(blurProp?.min).toBe(0);
    expect(blurProp?.max).toBe(50);
    expect(blurProp?.unit).toBe('px');
  });

  it('should apply backdrop-filter CSS correctly', () => {
    const element = document.createElement('div');
    const props = {
      blur: 10,
      brightness: 110,
      saturate: 120,
    };

    BackdropFilterPlugin.apply(element, props);

    expect(element.style.backdropFilter).toContain('blur(10px)');
    expect(element.style.backdropFilter).toContain('brightness(110%)');
    expect(element.style.backdropFilter).toContain('saturate(120%)');
  });

  it('should apply webkit prefix for Safari', () => {
    const element = document.createElement('div');
    const props = { blur: 5 };

    BackdropFilterPlugin.apply(element, props);

    expect((element.style as any).webkitBackdropFilter).toContain('blur(5px)');
  });

  it('should handle empty properties', () => {
    const element = document.createElement('div');
    BackdropFilterPlugin.apply(element, {});

    expect(element.style.backdropFilter).toBe('none');
  });

  it('should skip default values', () => {
    const element = document.createElement('div');
    const props = {
      brightness: 100, // default value
      contrast: 100, // default value
      blur: 10, // non-default
    };

    BackdropFilterPlugin.apply(element, props);

    expect(element.style.backdropFilter).toBe('blur(10px)');
    expect(element.style.backdropFilter).not.toContain('brightness');
    expect(element.style.backdropFilter).not.toContain('contrast');
  });
});

describe('BackdropFilterPresets', () => {
  it('should have 16 presets', () => {
    expect(Object.keys(BackdropFilterPresets)).toHaveLength(16);
  });

  it('should have frosted-glass preset', () => {
    const preset = BackdropFilterPresets['frosted-glass'];
    expect(preset).toBeDefined();
    expect(preset.blur).toBe(10);
    expect(preset.brightness).toBe(110);
    expect(preset.saturate).toBe(120);
    expect(preset.opacity).toBe(90);
  });

  it('should have blur intensity variations', () => {
    expect(BackdropFilterPresets['blur-light']).toBeDefined();
    expect(BackdropFilterPresets['blur-medium']).toBeDefined();
    expect(BackdropFilterPresets['blur-heavy']).toBeDefined();
    
    expect(BackdropFilterPresets['blur-light'].blur).toBeLessThan(
      BackdropFilterPresets['blur-medium'].blur!
    );
    expect(BackdropFilterPresets['blur-medium'].blur).toBeLessThan(
      BackdropFilterPresets['blur-heavy'].blur!
    );
  });

  it('should have glass variations', () => {
    expect(BackdropFilterPresets['dark-glass']).toBeDefined();
    expect(BackdropFilterPresets['light-glass']).toBeDefined();
    expect(BackdropFilterPresets['colorful-glass']).toBeDefined();
  });

  it('should have temperature-tinted blurs', () => {
    const warmBlur = BackdropFilterPresets['warm-blur'];
    const coolBlur = BackdropFilterPresets['cool-blur'];
    
    expect(warmBlur.hueRotate).toBe(15);
    expect(coolBlur.hueRotate).toBe(180);
  });

  it('should have special effects', () => {
    expect(BackdropFilterPresets['monochrome-blur']).toBeDefined();
    expect(BackdropFilterPresets['inverted-glass']).toBeDefined();
    expect(BackdropFilterPresets['vintage-glass']).toBeDefined();
    expect(BackdropFilterPresets['soft-focus']).toBeDefined();
  });
});
