/**
 * Tests for TimelineEditor
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { TimelineEditor } from './TimelineEditor';

describe('TimelineEditor', () => {
  let editor: TimelineEditor;

  beforeEach(() => {
    editor = new TimelineEditor('Test Timeline', 5);
  });

  describe('Timeline Creation', () => {
    it('should create timeline with default settings', () => {
      const timeline = editor.getTimeline();

      expect(timeline.name).toBe('Test Timeline');
      expect(timeline.duration).toBe(5);
      expect(timeline.currentTime).toBe(0);
      expect(timeline.fps).toBe(60);
      expect(timeline.layers).toHaveLength(0);
    });

    it('should set and get duration', () => {
      editor.setDuration(10);
      expect(editor.getDuration()).toBe(10);
    });

    it('should throw error for invalid duration', () => {
      expect(() => editor.setDuration(0)).toThrow('Duration must be positive');
      expect(() => editor.setDuration(-5)).toThrow('Duration must be positive');
    });
  });

  describe('Layer Management', () => {
    it('should add new layer', () => {
      const layer = editor.addLayer('element1', 'My Layer');

      expect(layer.name).toBe('My Layer');
      expect(layer.elementId).toBe('element1');
      expect(layer.visible).toBe(true);
      expect(layer.locked).toBe(false);
      expect(layer.keyframes).toHaveLength(0);

      const layers = editor.getLayers();
      expect(layers).toHaveLength(1);
    });

    it('should auto-generate layer name', () => {
      const layer1 = editor.addLayer('elem1');
      const layer2 = editor.addLayer('elem2');

      expect(layer1.name).toBe('Layer 1');
      expect(layer2.name).toBe('Layer 2');
    });

    it('should remove layer', () => {
      const layer = editor.addLayer('element1');
      const removed = editor.removeLayer(layer.id);

      expect(removed).toBe(true);
      expect(editor.getLayers()).toHaveLength(0);
    });

    it('should return false when removing non-existent layer', () => {
      const removed = editor.removeLayer('non-existent');
      expect(removed).toBe(false);
    });

    it('should toggle layer visibility', () => {
      const layer = editor.addLayer('element1');
      
      editor.toggleLayerVisibility(layer.id);
      expect(editor.getLayers()[0].visible).toBe(false);

      editor.toggleLayerVisibility(layer.id);
      expect(editor.getLayers()[0].visible).toBe(true);
    });

    it('should toggle layer lock', () => {
      const layer = editor.addLayer('element1');
      
      editor.toggleLayerLock(layer.id);
      expect(editor.getLayers()[0].locked).toBe(true);

      editor.toggleLayerLock(layer.id);
      expect(editor.getLayers()[0].locked).toBe(false);
    });
  });

  describe('Keyframe Management', () => {
    it('should add keyframe to layer', () => {
      const layer = editor.addLayer('element1');
      const keyframe = editor.addKeyframe(layer.id, 1, 'opacity', 0.5, 'ease');

      expect(keyframe).not.toBeNull();
      expect(keyframe!.time).toBe(1);
      expect(keyframe!.property).toBe('opacity');
      expect(keyframe!.value).toBe(0.5);
      expect(keyframe!.easing).toBe('ease');

      const layers = editor.getLayers();
      expect(layers[0].keyframes).toHaveLength(1);
    });

    it('should sort keyframes by time', () => {
      const layer = editor.addLayer('element1');
      
      editor.addKeyframe(layer.id, 3, 'opacity', 0.5);
      editor.addKeyframe(layer.id, 1, 'opacity', 0);
      editor.addKeyframe(layer.id, 2, 'opacity', 0.25);

      const keyframes = editor.getLayers()[0].keyframes;
      expect(keyframes[0].time).toBe(1);
      expect(keyframes[1].time).toBe(2);
      expect(keyframes[2].time).toBe(3);
    });

    it('should throw error for out-of-bounds time', () => {
      const layer = editor.addLayer('element1');

      expect(() => {
        editor.addKeyframe(layer.id, -1, 'opacity', 0);
      }).toThrow('out of timeline bounds');

      expect(() => {
        editor.addKeyframe(layer.id, 10, 'opacity', 0);
      }).toThrow('out of timeline bounds');
    });

    it('should not add keyframe to locked layer', () => {
      const layer = editor.addLayer('element1');
      editor.toggleLayerLock(layer.id);

      const keyframe = editor.addKeyframe(layer.id, 1, 'opacity', 0.5);
      expect(keyframe).toBeNull();
    });

    it('should update keyframe', () => {
      const layer = editor.addLayer('element1');
      const keyframe = editor.addKeyframe(layer.id, 1, 'opacity', 0.5)!;

      const updated = editor.updateKeyframe(layer.id, keyframe.id, {
        time: 2,
        value: 0.75,
      });

      expect(updated).toBe(true);

      const updatedKf = editor.getLayers()[0].keyframes[0];
      expect(updatedKf.time).toBe(2);
      expect(updatedKf.value).toBe(0.75);
    });

    it('should not update keyframe in locked layer', () => {
      const layer = editor.addLayer('element1');
      const keyframe = editor.addKeyframe(layer.id, 1, 'opacity', 0.5)!;
      
      editor.toggleLayerLock(layer.id);

      const updated = editor.updateKeyframe(layer.id, keyframe.id, { value: 0.75 });
      expect(updated).toBe(false);
    });

    it('should delete keyframe', () => {
      const layer = editor.addLayer('element1');
      const keyframe = editor.addKeyframe(layer.id, 1, 'opacity', 0.5)!;

      const deleted = editor.deleteKeyframe(layer.id, keyframe.id);
      expect(deleted).toBe(true);
      expect(editor.getLayers()[0].keyframes).toHaveLength(0);
    });

    it('should support custom cubic bezier easing', () => {
      const layer = editor.addLayer('element1');
      const keyframe = editor.addKeyframe(
        layer.id,
        1,
        'opacity',
        0.5,
        'cubic-bezier',
        { x1: 0.42, y1: 0, x2: 0.58, y2: 1 }
      );

      expect(keyframe!.easing).toBe('cubic-bezier');
      expect(keyframe!.cubicBezier).toEqual({ x1: 0.42, y1: 0, x2: 0.58, y2: 1 });
    });
  });

  describe('Timeline Playback', () => {
    it('should set current time', () => {
      editor.setCurrentTime(2.5);
      expect(editor.getTimeline().currentTime).toBe(2.5);
    });

    it('should clamp current time to duration', () => {
      editor.setCurrentTime(10);
      expect(editor.getTimeline().currentTime).toBe(5);

      editor.setCurrentTime(-1);
      expect(editor.getTimeline().currentTime).toBe(0);
    });

    it('should get keyframes at specific time', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 1, 'opacity', 0.5);
      editor.addKeyframe(layer.id, 1, 'x', 100);
      editor.addKeyframe(layer.id, 2, 'y', 200);

      const keyframes = editor.getKeyframesAtTime(1);
      expect(keyframes.size).toBe(1);
      expect(keyframes.get(layer.id)).toHaveLength(2);
    });

    it('should not return keyframes from invisible layers', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 1, 'opacity', 0.5);
      editor.toggleLayerVisibility(layer.id);

      const keyframes = editor.getKeyframesAtTime(1);
      expect(keyframes.size).toBe(0);
    });
  });

  describe('Value Interpolation', () => {
    it('should return first value before first keyframe', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 2, 'opacity', 0.5);

      const values = editor.getValuesAtTime(1);
      expect(values.get('element1')?.opacity).toBe(0.5);
    });

    it('should return last value after last keyframe', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 2, 'opacity', 0.5);

      const values = editor.getValuesAtTime(4);
      expect(values.get('element1')?.opacity).toBe(0.5);
    });

    it('should interpolate between two keyframes', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 0, 'opacity', 0, 'linear');
      editor.addKeyframe(layer.id, 2, 'opacity', 1, 'linear');

      const values = editor.getValuesAtTime(1);
      expect(values.get('element1')?.opacity).toBe(0.5);
    });

    it('should handle multiple properties', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 0, 'opacity', 0, 'linear');
      editor.addKeyframe(layer.id, 2, 'opacity', 1, 'linear');
      editor.addKeyframe(layer.id, 0, 'x', 0, 'linear');
      editor.addKeyframe(layer.id, 2, 'x', 100, 'linear');

      const values = editor.getValuesAtTime(1);
      expect(values.get('element1')?.opacity).toBe(0.5);
      expect(values.get('element1')?.x).toBe(50);
    });

    it('should handle string values without interpolation', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 0, 'backgroundColor', '#ff0000');
      editor.addKeyframe(layer.id, 2, 'backgroundColor', '#00ff00');

      const values = editor.getValuesAtTime(1);
      expect(values.get('element1')?.backgroundColor).toBe('#ff0000');
    });
  });

  describe('Easing Functions', () => {
    it('should apply linear easing', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 0, 'opacity', 0, 'linear');
      editor.addKeyframe(layer.id, 2, 'opacity', 1, 'linear');

      const values = editor.getValuesAtTime(1);
      expect(values.get('element1')?.opacity).toBeCloseTo(0.5, 2);
    });

    it('should apply ease-in easing', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 0, 'opacity', 0, 'linear');
      editor.addKeyframe(layer.id, 2, 'opacity', 1, 'ease-in');

      const values = editor.getValuesAtTime(1);
      const opacity = values.get('element1')?.opacity as number;
      
      // Ease-in should be slower at start, so less than 0.5 at midpoint
      expect(opacity).toBeLessThan(0.5);
    });

    it('should apply ease-out easing', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 0, 'opacity', 0, 'linear');
      editor.addKeyframe(layer.id, 2, 'opacity', 1, 'ease-out');

      const values = editor.getValuesAtTime(1);
      const opacity = values.get('element1')?.opacity as number;
      
      // Ease-out should be faster at start, so more than 0.5 at midpoint
      expect(opacity).toBeGreaterThan(0.5);
    });

    it('should apply custom cubic bezier', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 0, 'opacity', 0, 'linear');
      editor.addKeyframe(layer.id, 2, 'opacity', 1, 'cubic-bezier', {
        x1: 0.42,
        y1: 0,
        x2: 0.58,
        y2: 1,
      });

      const values = editor.getValuesAtTime(1);
      expect(values.get('element1')?.opacity).toBeGreaterThan(0);
      expect(values.get('element1')?.opacity).toBeLessThan(1);
    });
  });

  describe('Code Generation - CSS', () => {
    it('should generate CSS keyframes', () => {
      const layer = editor.addLayer('myElement');
      editor.addKeyframe(layer.id, 0, 'opacity', 0);
      editor.addKeyframe(layer.id, 5, 'opacity', 1);

      const css = editor.generateCSS(layer.id, 'fadeIn');

      expect(css).toContain('@keyframes fadeIn');
      expect(css).toContain('0.00%');
      expect(css).toContain('100.00%');
      expect(css).toContain('opacity: 0');
      expect(css).toContain('opacity: 1');
      expect(css).toContain('animation: fadeIn 5s');
    });

    it('should handle multiple properties at same time', () => {
      const layer = editor.addLayer('myElement');
      editor.addKeyframe(layer.id, 0, 'opacity', 0);
      editor.addKeyframe(layer.id, 0, 'x', 0);

      const css = editor.generateCSS(layer.id);

      expect(css).toContain('opacity: 0');
      expect(css).toContain('translateX(0px)');
    });

    it('should return empty string for empty layer', () => {
      const layer = editor.addLayer('myElement');
      const css = editor.generateCSS(layer.id);

      expect(css).toBe('');
    });
  });

  describe('Code Generation - GSAP', () => {
    it('should generate GSAP timeline code', () => {
      const layer = editor.addLayer('myElement');
      editor.addKeyframe(layer.id, 0, 'opacity', 0);
      editor.addKeyframe(layer.id, 2, 'opacity', 1, 'ease');

      const gsap = editor.generateGSAP(layer.id);

      expect(gsap).toContain('const tl = gsap.timeline()');
      expect(gsap).toContain('tl.to("#myElement"');
      expect(gsap).toContain('opacity: 1');
      expect(gsap).toContain('duration: 2');
      expect(gsap).toContain('ease: "power1.inOut"');
    });

    it('should handle multiple keyframes', () => {
      const layer = editor.addLayer('myElement');
      editor.addKeyframe(layer.id, 0, 'x', 0);
      editor.addKeyframe(layer.id, 2, 'x', 100);
      editor.addKeyframe(layer.id, 4, 'x', 200);

      const gsap = editor.generateGSAP(layer.id);

      expect(gsap).toContain('x: 100');
      expect(gsap).toContain('x: 200');
      expect(gsap).toContain('duration: 2');
    });

    it('should return empty string for empty layer', () => {
      const layer = editor.addLayer('myElement');
      const gsap = editor.generateGSAP(layer.id);

      expect(gsap).toBe('');
    });
  });

  describe('Code Generation - Framer Motion', () => {
    it('should generate Framer Motion variants', () => {
      const layer = editor.addLayer('myElement');
      editor.addKeyframe(layer.id, 0, 'opacity', 0);
      editor.addKeyframe(layer.id, 5, 'opacity', 1);

      const framer = editor.generateFramerMotion(layer.id);

      expect(framer).toContain('const variants = {');
      expect(framer).toContain('initial: {');
      expect(framer).toContain('animate: {');
      expect(framer).toContain('opacity: 0');
      expect(framer).toContain('opacity: 1');
      expect(framer).toContain('<motion.div');
      expect(framer).toContain('duration: 5');
    });

    it('should handle multiple properties', () => {
      const layer = editor.addLayer('myElement');
      editor.addKeyframe(layer.id, 0, 'opacity', 0);
      editor.addKeyframe(layer.id, 0, 'x', 0);
      editor.addKeyframe(layer.id, 5, 'opacity', 1);
      editor.addKeyframe(layer.id, 5, 'x', 100);

      const framer = editor.generateFramerMotion(layer.id);

      expect(framer).toContain('opacity: 0');
      expect(framer).toContain('x: 0');
      expect(framer).toContain('opacity: 1');
      expect(framer).toContain('x: 100');
    });
  });

  describe('Import/Export', () => {
    it('should export timeline as JSON', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 1, 'opacity', 0.5);

      const json = editor.exportJSON();
      const data = JSON.parse(json);

      expect(data.name).toBe('Test Timeline');
      expect(data.duration).toBe(5);
      expect(data.layers).toHaveLength(1);
      expect(data.layers[0].keyframes).toHaveLength(1);
    });

    it('should import timeline from JSON', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 1, 'opacity', 0.5);

      const json = editor.exportJSON();

      const newEditor = new TimelineEditor();
      const success = newEditor.importJSON(json);

      expect(success).toBe(true);
      expect(newEditor.getTimeline().name).toBe('Test Timeline');
      expect(newEditor.getLayers()).toHaveLength(1);
    });

    it('should reject invalid JSON', () => {
      const success = editor.importJSON('invalid json');
      expect(success).toBe(false);
    });

    it('should reject JSON with missing fields', () => {
      const invalidData = JSON.stringify({ name: 'Test' });
      const success = editor.importJSON(invalidData);
      expect(success).toBe(false);
    });
  });

  describe('Complex Animations', () => {
    it('should handle multi-layer animation', () => {
      const layer1 = editor.addLayer('element1', 'Background');
      const layer2 = editor.addLayer('element2', 'Foreground');

      editor.addKeyframe(layer1.id, 0, 'opacity', 0, 'linear');
      editor.addKeyframe(layer1.id, 2, 'opacity', 1, 'linear');
      editor.addKeyframe(layer2.id, 1, 'x', 0, 'linear');
      editor.addKeyframe(layer2.id, 3, 'x', 200, 'linear');

      const values = editor.getValuesAtTime(1.5);

      expect(values.get('element1')?.opacity).toBeCloseTo(0.75, 2);
      expect(values.get('element2')?.x).toBeCloseTo(50, 2);
    });

    it('should handle transform properties', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 0, 'x', 0);
      editor.addKeyframe(layer.id, 0, 'y', 0);
      editor.addKeyframe(layer.id, 0, 'rotate', 0);
      editor.addKeyframe(layer.id, 2, 'x', 100);
      editor.addKeyframe(layer.id, 2, 'y', 50);
      editor.addKeyframe(layer.id, 2, 'rotate', 90);

      const css = editor.generateCSS(layer.id);

      expect(css).toContain('translateX');
      expect(css).toContain('translateY');
      expect(css).toContain('rotate');
    });

    it('should handle scale properties', () => {
      const layer = editor.addLayer('element1');
      editor.addKeyframe(layer.id, 0, 'scale', 1, 'linear');
      editor.addKeyframe(layer.id, 2, 'scale', 2, 'linear');

      const values = editor.getValuesAtTime(1);
      expect(values.get('element1')?.scale).toBeCloseTo(1.5, 2);
    });
  });
});
