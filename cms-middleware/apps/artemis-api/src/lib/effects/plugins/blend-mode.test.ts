/**
 * Mix Blend Mode Plugin Tests
 * Unit tests for blend mode effects * @vitest-environment jsdom */

import { describe, it, expect } from 'vitest';
import { MixBlendModePlugin, MixBlendModePresets } from '../plugins/blend-mode';

describe('MixBlendModePlugin', () => {
  it('should have correct plugin metadata', () => {
    expect(MixBlendModePlugin.id).toBe('css-blend-mode');
    expect(MixBlendModePlugin.name).toBe('Mix Blend Mode');
    expect(MixBlendModePlugin.category).toBe('filter');
    expect(MixBlendModePlugin.gpu).toBe(true);
  });

  it('should have 3 properties', () => {
    expect(MixBlendModePlugin.properties).toHaveLength(3);
  });

  it('should have all 16 blend mode options', () => {
    const blendModeProp = MixBlendModePlugin.properties.find(p => p.id === 'blendMode');
    expect(blendModeProp?.options).toHaveLength(16);
    expect(blendModeProp?.options).toContain('multiply');
    expect(blendModeProp?.options).toContain('screen');
    expect(blendModeProp?.options).toContain('overlay');
  });

  it('should apply blend mode CSS', () => {
    const element = document.createElement('div');
    const props = {
      blendMode: 'multiply' as any,
      opacity: 80,
    };

    MixBlendModePlugin.apply(element, props);

    expect(element.style.mixBlendMode).toBe('multiply');
    expect(element.style.opacity).toBe('0.8');
  });

  it('should apply isolation property', () => {
    const element = document.createElement('div');
    const props = {
      blendMode: 'screen' as any,
      isolation: 'isolate' as const,
    };

    MixBlendModePlugin.apply(element, props);

    expect(element.style.isolation).toBe('isolate');
  });

  it('should handle opacity correctly', () => {
    const element = document.createElement('div');
    
    MixBlendModePlugin.apply(element, { blendMode: 'normal' as any, opacity: 100 });
    expect(element.style.opacity).toBe('1');

    MixBlendModePlugin.apply(element, { blendMode: 'normal' as any, opacity: 50 });
    expect(element.style.opacity).toBe('0.5');

    MixBlendModePlugin.apply(element, { blendMode: 'normal' as any, opacity: 0 });
    expect(element.style.opacity).toBe('0');
  });
});

describe('MixBlendModePresets', () => {
  it('should have 27 presets', () => {
    expect(Object.keys(MixBlendModePresets)).toHaveLength(27);
  });

  it('should have darkening mode presets', () => {
    expect(MixBlendModePresets['multiply-dark']).toBeDefined();
    expect(MixBlendModePresets['multiply-subtle']).toBeDefined();
    expect(MixBlendModePresets['darken-overlay']).toBeDefined();
    expect(MixBlendModePresets['color-burn-dramatic']).toBeDefined();
  });

  it('should have lightening mode presets', () => {
    expect(MixBlendModePresets['screen-light']).toBeDefined();
    expect(MixBlendModePresets['screen-subtle']).toBeDefined();
    expect(MixBlendModePresets['lighten-overlay']).toBeDefined();
    expect(MixBlendModePresets['color-dodge-bright']).toBeDefined();
  });

  it('should have contrast mode presets', () => {
    expect(MixBlendModePresets['overlay-blend']).toBeDefined();
    expect(MixBlendModePresets['hard-light-dramatic']).toBeDefined();
    expect(MixBlendModePresets['soft-light-subtle']).toBeDefined();
  });

  it('should have inversion mode presets', () => {
    expect(MixBlendModePresets['difference-invert']).toBeDefined();
    expect(MixBlendModePresets['exclusion-muted']).toBeDefined();
  });

  it('should have color mode presets', () => {
    expect(MixBlendModePresets['hue-shift']).toBeDefined();
    expect(MixBlendModePresets['saturation-boost']).toBeDefined();
    expect(MixBlendModePresets['color-overlay']).toBeDefined();
    expect(MixBlendModePresets['luminosity-only']).toBeDefined();
  });

  it('should have isolated blend presets', () => {
    const isolatedMultiply = MixBlendModePresets['isolated-multiply'];
    expect(isolatedMultiply.isolation).toBe('isolate');
    expect(isolatedMultiply.blendMode).toBe('multiply');
  });

  it('should have transparent blend presets', () => {
    const transparentMultiply = MixBlendModePresets['transparent-multiply'];
    expect(transparentMultiply.opacity).toBe(30);
    expect(transparentMultiply.blendMode).toBe('multiply');
  });

  it('multiply-dark should have full opacity', () => {
    const preset = MixBlendModePresets['multiply-dark'];
    expect(preset.blendMode).toBe('multiply');
    expect(preset.opacity).toBe(100);
  });

  it('multiply-subtle should have reduced opacity', () => {
    const preset = MixBlendModePresets['multiply-subtle'];
    expect(preset.blendMode).toBe('multiply');
    expect(preset.opacity).toBe(60);
  });
});
