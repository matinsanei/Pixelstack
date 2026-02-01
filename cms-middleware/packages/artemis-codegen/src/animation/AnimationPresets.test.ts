import { describe, it, expect } from 'vitest';
import { AnimationPresetsLibrary } from './AnimationPresets';

describe('AnimationPresetsLibrary', () => {
  describe('Initialization', () => {
    it('should initialize with presets', () => {
      const library = new AnimationPresetsLibrary();
      expect(library.getTotalPresets()).toBeGreaterThan(0);
    });

    it('should have all categories', () => {
      const library = new AnimationPresetsLibrary();
      const categories = library.getCategories();
      
      expect(categories).toContain('attention');
      expect(categories).toContain('bouncing-entrances');
      expect(categories).toContain('bouncing-exits');
      expect(categories).toContain('fading-entrances');
      expect(categories).toContain('fading-exits');
      expect(categories).toContain('flippers');
      expect(categories).toContain('sliding-entrances');
      expect(categories).toContain('sliding-exits');
      expect(categories).toContain('rotating-entrances');
      expect(categories).toContain('rotating-exits');
      expect(categories).toContain('zooming-entrances');
      expect(categories).toContain('zooming-exits');
      expect(categories).toContain('specials');
    });

    it('should have at least 30 presets', () => {
      const library = new AnimationPresetsLibrary();
      expect(library.getTotalPresets()).toBeGreaterThanOrEqual(30);
    });
  });

  describe('Attention Seekers', () => {
    it('should have bounce animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('bounce');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Bounce');
      expect(preset?.category).toBe('attention');
      expect(preset?.css).toContain('@keyframes bounce');
      expect(preset?.gsap).toContain('gsap.to');
      expect(preset?.framerMotion).toContain('const variants');
    });

    it('should have flash animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('flash');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Flash');
      expect(preset?.category).toBe('attention');
      expect(preset?.css).toContain('opacity');
    });

    it('should have pulse animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('pulse');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Pulse');
      expect(preset?.css).toContain('scale3d');
    });

    it('should have shake animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('shake');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Shake');
      expect(preset?.css).toContain('translate3d');
    });

    it('should have swing animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('swing');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Swing');
      expect(preset?.css).toContain('rotate3d');
    });

    it('should have wobble animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('wobble');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Wobble');
      expect(preset?.category).toBe('attention');
    });

    it('should have at least 6 attention seekers', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getPresetsByCategory('attention');
      expect(presets.length).toBeGreaterThanOrEqual(6);
    });
  });

  describe('Bouncing Entrances', () => {
    it('should have bounceIn animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('bounceIn');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Bounce In');
      expect(preset?.category).toBe('bouncing-entrances');
      expect(preset?.css).toContain('scale3d');
      expect(preset?.css).toContain('opacity');
    });

    it('should have bounceInDown animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('bounceInDown');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Bounce In Down');
      expect(preset?.gsap).toContain('y:');
    });

    it('should have bounceInLeft animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('bounceInLeft');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Bounce In Left');
      expect(preset?.gsap).toContain('x:');
    });

    it('should generate valid GSAP code for bouncing entrances', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('bounceIn');
      
      expect(preset?.gsap).toContain('gsap.fromTo');
      expect(preset?.gsap).toContain('opacity');
      expect(preset?.gsap).toContain('scale');
    });
  });

  describe('Bouncing Exits', () => {
    it('should have bounceOut animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('bounceOut');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Bounce Out');
      expect(preset?.category).toBe('bouncing-exits');
    });

    it('should generate valid Framer Motion code for bouncing exits', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('bounceOut');
      
      expect(preset?.framerMotion).toContain('exit:');
      expect(preset?.framerMotion).toContain('opacity');
    });
  });

  describe('Fading Entrances', () => {
    it('should have fadeIn animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('fadeIn');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Fade In');
      expect(preset?.category).toBe('fading-entrances');
      expect(preset?.css).toContain('opacity');
    });

    it('should have fadeInDown animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('fadeInDown');
      
      expect(preset).toBeDefined();
      expect(preset?.css).toContain('translate3d(0, -100%, 0)');
    });

    it('should have fadeInUp animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('fadeInUp');
      
      expect(preset).toBeDefined();
      expect(preset?.css).toContain('translate3d(0, 100%, 0)');
    });

    it('should have fadeInLeft animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('fadeInLeft');
      
      expect(preset).toBeDefined();
      expect(preset?.css).toContain('translate3d(-100%, 0, 0)');
    });

    it('should have fadeInRight animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('fadeInRight');
      
      expect(preset).toBeDefined();
      expect(preset?.css).toContain('translate3d(100%, 0, 0)');
    });

    it('should have at least 5 fading entrances', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getPresetsByCategory('fading-entrances');
      expect(presets.length).toBeGreaterThanOrEqual(5);
    });
  });

  describe('Fading Exits', () => {
    it('should have fadeOut animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('fadeOut');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Fade Out');
      expect(preset?.category).toBe('fading-exits');
    });

    it('should have fadeOutUp animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('fadeOutUp');
      
      expect(preset).toBeDefined();
      expect(preset?.css).toContain('translate3d(0, -100%, 0)');
    });
  });

  describe('Flippers', () => {
    it('should have flip animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('flip');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Flip');
      expect(preset?.category).toBe('flippers');
      expect(preset?.css).toContain('perspective');
      expect(preset?.css).toContain('rotate3d');
    });

    it('should have flipInX animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('flipInX');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Flip In X');
      expect(preset?.gsap).toContain('rotationX');
    });

    it('should use perspective in flip animations', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('flip');
      
      expect(preset?.css).toContain('perspective(400px)');
      expect(preset?.gsap).toContain('transformPerspective');
    });
  });

  describe('Sliding Entrances', () => {
    it('should have slideInDown animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('slideInDown');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Slide In Down');
      expect(preset?.category).toBe('sliding-entrances');
    });

    it('should have slideInUp animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('slideInUp');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Slide In Up');
    });

    it('should have slideInLeft animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('slideInLeft');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Slide In Left');
    });

    it('should have slideInRight animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('slideInRight');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Slide In Right');
    });

    it('should have at least 4 sliding entrances', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getPresetsByCategory('sliding-entrances');
      expect(presets.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe('Sliding Exits', () => {
    it('should have slideOutUp animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('slideOutUp');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Slide Out Up');
      expect(preset?.category).toBe('sliding-exits');
    });
  });

  describe('Rotating Entrances', () => {
    it('should have rotateIn animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('rotateIn');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Rotate In');
      expect(preset?.category).toBe('rotating-entrances');
      expect(preset?.css).toContain('rotate3d');
    });

    it('should have rotateInDownLeft animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('rotateInDownLeft');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Rotate In Down Left');
      expect(preset?.gsap).toContain('transformOrigin');
    });
  });

  describe('Rotating Exits', () => {
    it('should have rotateOut animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('rotateOut');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Rotate Out');
      expect(preset?.category).toBe('rotating-exits');
    });
  });

  describe('Zooming Entrances', () => {
    it('should have zoomIn animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('zoomIn');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Zoom In');
      expect(preset?.category).toBe('zooming-entrances');
      expect(preset?.css).toContain('scale3d');
    });

    it('should have zoomInDown animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('zoomInDown');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Zoom In Down');
      expect(preset?.css).toContain('translate3d');
    });
  });

  describe('Zooming Exits', () => {
    it('should have zoomOut animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('zoomOut');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Zoom Out');
      expect(preset?.category).toBe('zooming-exits');
    });
  });

  describe('Specials', () => {
    it('should have heartBeat animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('heartBeat');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Heart Beat');
      expect(preset?.category).toBe('specials');
      expect(preset?.css).toContain('scale');
    });

    it('should have jello animation', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('jello');
      
      expect(preset).toBeDefined();
      expect(preset?.name).toBe('Jello');
      expect(preset?.css).toContain('skewX');
      expect(preset?.css).toContain('skewY');
    });
  });

  describe('Search Functionality', () => {
    it('should search presets by name', () => {
      const library = new AnimationPresetsLibrary();
      const results = library.searchPresets('fade');
      
      expect(results.length).toBeGreaterThan(0);
      expect(results.every(p => 
        p.name.toLowerCase().includes('fade') || 
        p.description.toLowerCase().includes('fade')
      )).toBe(true);
    });

    it('should search presets by description', () => {
      const library = new AnimationPresetsLibrary();
      const results = library.searchPresets('bounce');
      
      expect(results.length).toBeGreaterThan(0);
    });

    it('should be case-insensitive', () => {
      const library = new AnimationPresetsLibrary();
      const results1 = library.searchPresets('FADE');
      const results2 = library.searchPresets('fade');
      
      expect(results1.length).toBe(results2.length);
    });

    it('should return empty array for no matches', () => {
      const library = new AnimationPresetsLibrary();
      const results = library.searchPresets('nonexistentanimation12345');
      
      expect(results).toEqual([]);
    });
  });

  describe('Category Filtering', () => {
    it('should filter by attention category', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getPresetsByCategory('attention');
      
      expect(presets.length).toBeGreaterThan(0);
      expect(presets.every(p => p.category === 'attention')).toBe(true);
    });

    it('should filter by fading-entrances category', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getPresetsByCategory('fading-entrances');
      
      expect(presets.length).toBeGreaterThan(0);
      expect(presets.every(p => p.category === 'fading-entrances')).toBe(true);
    });

    it('should filter by specials category', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getPresetsByCategory('specials');
      
      expect(presets.length).toBeGreaterThan(0);
      expect(presets.every(p => p.category === 'specials')).toBe(true);
    });
  });

  describe('Code Generation', () => {
    it('should generate valid CSS for all presets', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getAllPresets();
      
      presets.forEach(preset => {
        expect(preset.css).toContain('@keyframes');
        expect(preset.css.length).toBeGreaterThan(0);
      });
    });

    it('should generate valid GSAP for all presets', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getAllPresets();
      
      presets.forEach(preset => {
        expect(preset.gsap).toContain('gsap.');
        expect(preset.gsap.length).toBeGreaterThan(0);
      });
    });

    it('should generate valid Framer Motion for all presets', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getAllPresets();
      
      presets.forEach(preset => {
        expect(preset.framerMotion).toContain('const variants');
        expect(preset.framerMotion.length).toBeGreaterThan(0);
      });
    });

    it('should include duration for all presets', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getAllPresets();
      
      presets.forEach(preset => {
        expect(preset.duration).toBeGreaterThan(0);
        expect(preset.duration).toBeLessThanOrEqual(2);
      });
    });
  });

  describe('Preset Structure', () => {
    it('should have required fields for all presets', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getAllPresets();
      
      presets.forEach(preset => {
        expect(preset.id).toBeDefined();
        expect(preset.name).toBeDefined();
        expect(preset.category).toBeDefined();
        expect(preset.description).toBeDefined();
        expect(preset.duration).toBeDefined();
        expect(preset.css).toBeDefined();
        expect(preset.gsap).toBeDefined();
        expect(preset.framerMotion).toBeDefined();
      });
    });

    it('should have unique IDs', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getAllPresets();
      const ids = presets.map(p => p.id);
      const uniqueIds = new Set(ids);
      
      expect(uniqueIds.size).toBe(ids.length);
    });

    it('should have non-empty descriptions', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getAllPresets();
      
      presets.forEach(preset => {
        expect(preset.description.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Get All Presets', () => {
    it('should return all presets', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getAllPresets();
      
      expect(Array.isArray(presets)).toBe(true);
      expect(presets.length).toBe(library.getTotalPresets());
    });

    it('should return new array instance', () => {
      const library = new AnimationPresetsLibrary();
      const presets1 = library.getAllPresets();
      const presets2 = library.getAllPresets();
      
      expect(presets1).not.toBe(presets2);
      expect(presets1.length).toBe(presets2.length);
    });
  });

  describe('Edge Cases', () => {
    it('should handle undefined preset gracefully', () => {
      const library = new AnimationPresetsLibrary();
      const preset = library.getPreset('nonexistent');
      
      expect(preset).toBeUndefined();
    });

    it('should handle empty search query', () => {
      const library = new AnimationPresetsLibrary();
      const results = library.searchPresets('');
      
      expect(results.length).toBe(library.getTotalPresets());
    });

    it('should return empty array for non-existent category filtering', () => {
      const library = new AnimationPresetsLibrary();
      const presets = library.getPresetsByCategory('nonexistent' as any);
      
      expect(presets).toEqual([]);
    });
  });

  describe('Performance', () => {
    it('should initialize quickly', () => {
      const start = Date.now();
      new AnimationPresetsLibrary();
      const end = Date.now();
      
      expect(end - start).toBeLessThan(100); // Should initialize in less than 100ms
    });

    it('should search quickly', () => {
      const library = new AnimationPresetsLibrary();
      const start = Date.now();
      library.searchPresets('fade');
      const end = Date.now();
      
      expect(end - start).toBeLessThan(10); // Should search in less than 10ms
    });
  });
});
