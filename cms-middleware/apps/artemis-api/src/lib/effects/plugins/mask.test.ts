/**
 * Mask Plugin Tests
 * Unit tests for CSS mask effects
 * @vitest-environment jsdom
 */

import { describe, it, expect } from 'vitest';
import { MaskPlugin, MaskPresets } from '../plugins/mask';

describe('MaskPlugin', () => {
  it('should have correct plugin metadata', () => {
    expect(MaskPlugin.id).toBe('css-mask');
    expect(MaskPlugin.name).toBe('Mask');
    expect(MaskPlugin.category).toBe('filter');
    expect(MaskPlugin.gpu).toBe(true);
  });

  it('should have 9 properties', () => {
    expect(MaskPlugin.properties).toHaveLength(9);
  });

  it('should apply linear gradient mask', () => {
    const element = document.createElement('div');
    const props = {
      type: 'linear-gradient' as const,
      gradientDirection: 'to bottom',
      gradientStops: [
        { color: 'black', position: 0 },
        { color: 'transparent', position: 100 },
      ],
    };

    MaskPlugin.apply(element, props);

    expect(element.style.maskImage).toContain('linear-gradient');
    expect(element.style.maskImage).toContain('to bottom');
    expect(element.style.maskImage).toContain('black 0%');
    expect(element.style.maskImage).toContain('transparent 100%');
  });

  it('should apply radial gradient mask', () => {
    const element = document.createElement('div');
    const props = {
      type: 'radial-gradient' as const,
      radialShape: 'circle' as const,
      radialPosition: 'center',
      gradientStops: [
        { color: 'black', position: 0 },
        { color: 'transparent', position: 100 },
      ],
    };

    MaskPlugin.apply(element, props);

    expect(element.style.maskImage).toContain('radial-gradient');
    expect(element.style.maskImage).toContain('circle');
    expect(element.style.maskImage).toContain('center');
  });

  it('should apply webkit prefix for Safari', () => {
    const element = document.createElement('div');
    const props = {
      type: 'linear-gradient' as const,
      gradientStops: [
        { color: 'black', position: 0 },
        { color: 'transparent', position: 100 },
      ],
    };

    MaskPlugin.apply(element, props);

    expect((element.style as any).webkitMaskImage).toBeDefined();
  });

  it('should handle none type', () => {
    const element = document.createElement('div');
    const props = { type: 'none' as const };

    MaskPlugin.apply(element, props);

    expect(element.style.maskImage).toBe('none');
  });

  it('should apply mask size and position', () => {
    const element = document.createElement('div');
    const props = {
      type: 'linear-gradient' as const,
      gradientStops: [{ color: 'black', position: 0 }],
      maskSize: 'cover',
      maskPosition: 'center',
      maskRepeat: 'no-repeat' as const,
    };

    MaskPlugin.apply(element, props);

    expect(element.style.maskSize).toBe('cover');
    expect(element.style.maskPosition).toBe('center');
    expect(element.style.maskRepeat).toBe('no-repeat');
  });
});

describe('MaskPresets', () => {
  it('should have 16 presets', () => {
    expect(Object.keys(MaskPresets)).toHaveLength(16);
  });

  it('should have edge fade presets', () => {
    expect(MaskPresets['fade-edges']).toBeDefined();
    expect(MaskPresets['fade-top']).toBeDefined();
    expect(MaskPresets['fade-bottom']).toBeDefined();
    expect(MaskPresets['fade-left']).toBeDefined();
    expect(MaskPresets['fade-right']).toBeDefined();
  });

  it('should have radial effect presets', () => {
    expect(MaskPresets['spotlight']).toBeDefined();
    expect(MaskPresets['vignette']).toBeDefined();
    expect(MaskPresets['circular-fade']).toBeDefined();
  });

  it('should have corner fade presets', () => {
    expect(MaskPresets['corner-fade-tl']).toBeDefined();
    expect(MaskPresets['corner-fade-tr']).toBeDefined();
    expect(MaskPresets['corner-fade-bl']).toBeDefined();
    expect(MaskPresets['corner-fade-br']).toBeDefined();
  });

  it('fade-edges should have 4 gradient stops', () => {
    const preset = MaskPresets['fade-edges'];
    expect(preset.gradientStops).toHaveLength(4);
    expect(preset.gradientStops![0].color).toBe('transparent');
    expect(preset.gradientStops![3].color).toBe('transparent');
  });

  it('vignette should use radial gradient', () => {
    const preset = MaskPresets['vignette'];
    expect(preset.type).toBe('radial-gradient');
    expect(preset.radialShape).toBe('ellipse');
  });
});
