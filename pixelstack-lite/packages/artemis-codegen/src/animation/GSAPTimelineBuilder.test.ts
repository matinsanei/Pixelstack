/**
 * تست‌های GSAPTimelineBuilder
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  GSAPTimelineBuilder,
  type GSAPScrollTriggerConfig,
} from './GSAPTimelineBuilder';

describe('GSAPTimelineBuilder', () => {
  let builder: GSAPTimelineBuilder;

  beforeEach(() => {
    builder = new GSAPTimelineBuilder();
  });

  describe('مقداردهی اولیه', () => {
    it('باید با وضعیت خالی راه‌اندازی شود', () => {
      expect(builder.getTimelineCount()).toBe(0);
      expect(builder.getAllTimelines()).toEqual([]);
    });
  });

  describe('مدیریت Timeline', () => {
    it('باید timeline جدید ایجاد کند', () => {
      const timeline = builder.createTimeline('My Animation');

      expect(timeline.name).toBe('My Animation');
      expect(timeline.layers).toEqual([]);
      expect(timeline.duration).toBe(1);
      expect(timeline.repeat).toBe(0);
      expect(timeline.yoyo).toBe(false);
      expect(timeline.paused).toBe(false);
    });

    it('باید timeline را با config سفارشی ایجاد کند', () => {
      const timeline = builder.createTimeline('Custom', {
        repeat: 3,
        yoyo: true,
        paused: true,
      });

      expect(timeline.repeat).toBe(3);
      expect(timeline.yoyo).toBe(true);
      expect(timeline.paused).toBe(true);
    });

    it('باید timeline را بر اساس ID دریافت کند', () => {
      const created = builder.createTimeline('Test');
      const retrieved = builder.getTimeline(created.id);

      expect(retrieved).toEqual(created);
    });

    it('باید همه timeline ها را برگرداند', () => {
      builder.createTimeline('Timeline 1');
      builder.createTimeline('Timeline 2');
      builder.createTimeline('Timeline 3');

      const all = builder.getAllTimelines();
      expect(all).toHaveLength(3);
      expect(all.map(t => t.name)).toEqual(['Timeline 1', 'Timeline 2', 'Timeline 3']);
    });

    it('باید timeline را حذف کند', () => {
      const timeline = builder.createTimeline('To Delete');
      expect(builder.getTimelineCount()).toBe(1);

      const deleted = builder.deleteTimeline(timeline.id);
      expect(deleted).toBe(true);
      expect(builder.getTimelineCount()).toBe(0);
    });

    it('باید timeline فعال را تنظیم کند', () => {
      const timeline1 = builder.createTimeline('Timeline 1');
      builder.createTimeline('Timeline 2');

      builder.setCurrentTimeline(timeline1.id);
      expect(builder.getTimeline(timeline1.id)).toBeDefined();
    });

    it('باید timeline را کپی کند', () => {
      const original = builder.createTimeline('Original');
      builder.addLayer({
        name: 'Layer 1',
        target: '.box',
        properties: { x: 100 },
        duration: 1,
        delay: 0,
        ease: 'power2.out',
        position: '0',
      });

      const duplicate = builder.duplicateTimeline(original.id);
      
      expect(duplicate).toBeDefined();
      expect(duplicate!.name).toBe('Original (Copy)');
      expect(duplicate!.id).not.toBe(original.id);
      expect(duplicate!.layers).toHaveLength(1);
      expect(duplicate!.layers[0].id).not.toBe(original.layers[0].id);
    });
  });

  describe('مدیریت Layer', () => {
    it('باید layer جدید اضافه کند', () => {
      builder.createTimeline('Test');
      
      const layer = builder.addLayer({
        name: 'Fade In',
        target: '.element',
        properties: { opacity: 1 },
        duration: 0.5,
        delay: 0,
        ease: 'power2.out',
        position: '0',
      });

      expect(layer).toBeDefined();
      expect(layer!.name).toBe('Fade In');
      expect(layer!.target).toBe('.element');
      expect(layer!.properties.opacity).toBe(1);
    });

    it('باید layer را به‌روزرسانی کند', () => {
      const timeline = builder.createTimeline('Test');
      const layer = builder.addLayer({
        name: 'Original',
        target: '.box',
        properties: { x: 100 },
        duration: 1,
        delay: 0,
        ease: 'power2.out',
        position: '0',
      });

      const updated = builder.updateLayer(timeline.id, layer!.id, {
        duration: 2,
        ease: 'elastic.out',
      });

      expect(updated).toBe(true);
      const updatedTimeline = builder.getTimeline(timeline.id);
      expect(updatedTimeline!.layers[0].duration).toBe(2);
      expect(updatedTimeline!.layers[0].ease).toBe('elastic.out');
    });

    it('باید layer را حذف کند', () => {
      const timeline = builder.createTimeline('Test');
      const layer = builder.addLayer({
        name: 'To Delete',
        target: '.box',
        properties: { x: 100 },
        duration: 1,
        delay: 0,
        ease: 'power2.out',
        position: '0',
      });

      const deleted = builder.deleteLayer(timeline.id, layer!.id);
      expect(deleted).toBe(true);

      const updatedTimeline = builder.getTimeline(timeline.id);
      expect(updatedTimeline!.layers).toHaveLength(0);
    });

    it('باید ترتیب layer ها را تغییر دهد', () => {
      const timeline = builder.createTimeline('Test');
      
      const layer1 = builder.addLayer({
        name: 'Layer 1',
        target: '.box1',
        properties: { x: 100 },
        duration: 1,
        delay: 0,
        ease: 'power2.out',
        position: '0',
      });

      const layer2 = builder.addLayer({
        name: 'Layer 2',
        target: '.box2',
        properties: { y: 100 },
        duration: 1,
        delay: 0,
        ease: 'power2.out',
        position: '0',
      });

      const reordered = builder.reorderLayers(timeline.id, [layer2!.id, layer1!.id]);
      expect(reordered).toBe(true);

      const updatedTimeline = builder.getTimeline(timeline.id);
      expect(updatedTimeline!.layers[0].name).toBe('Layer 2');
      expect(updatedTimeline!.layers[1].name).toBe('Layer 1');
    });

    it('باید layer را بدون timeline فعال اضافه نکند', () => {
      const layer = builder.addLayer({
        name: 'No Timeline',
        target: '.box',
        properties: { x: 100 },
        duration: 1,
        delay: 0,
        ease: 'power2.out',
        position: '0',
      });

      expect(layer).toBeNull();
    });
  });

  describe('ScrollTrigger', () => {
    it('باید ScrollTrigger اضافه کند', () => {
      const timeline = builder.createTimeline('Scroll Animation');
      
      const config: GSAPScrollTriggerConfig = {
        trigger: '.section',
        start: 'top center',
        end: 'bottom center',
        scrub: true,
        pin: false,
        markers: false,
        toggleActions: 'play none none none',
      };

      const added = builder.addScrollTrigger(timeline.id, config);
      expect(added).toBe(true);

      const updated = builder.getTimeline(timeline.id);
      expect(updated!.scrollTrigger).toEqual(config);
    });

    it('باید ScrollTrigger را حذف کند', () => {
      const timeline = builder.createTimeline('Scroll Animation');
      
      builder.addScrollTrigger(timeline.id, {
        trigger: '.section',
        start: 'top center',
        end: 'bottom center',
        scrub: true,
        pin: false,
        markers: false,
        toggleActions: 'play none none none',
      });

      const removed = builder.removeScrollTrigger(timeline.id);
      expect(removed).toBe(true);

      const updated = builder.getTimeline(timeline.id);
      expect(updated!.scrollTrigger).toBeUndefined();
    });
  });

  describe('تولید کد', () => {
    it('باید کد GSAP ساده تولید کند', () => {
      const timeline = builder.createTimeline('Fade Animation');
      builder.addLayer({
        name: 'Fade In',
        target: '.box',
        properties: { opacity: 1 },
        duration: 0.5,
        delay: 0,
        ease: 'power2.out',
        position: '0',
      });

      const code = builder.generateCode(timeline.id);
      
      expect(code).toBeDefined();
      expect(code!.imports).toContain('gsap');
      expect(code!.timeline).toContain('gsap.timeline');
      expect(code!.timeline).toContain('.to(\'.box\'');
      expect(code!.timeline).toContain('opacity: 1');
      expect(code!.timeline).toContain('duration: 0.5');
      expect(code!.timeline).toContain('ease: \'power2.out\'');
    });

    it('باید کد با چندین layer تولید کند', () => {
      const timeline = builder.createTimeline('Complex Animation');
      
      builder.addLayer({
        name: 'Move',
        target: '.box',
        properties: { x: 100, y: 50 },
        duration: 1,
        delay: 0,
        ease: 'power3.out',
        position: '0',
      });

      builder.addLayer({
        name: 'Scale',
        target: '.box',
        properties: { scale: 1.5 },
        duration: 0.5,
        delay: 0,
        ease: 'back.out',
        position: '0.5',
      });

      const code = builder.generateCode(timeline.id);
      
      expect(code!.timeline).toContain('x: 100');
      expect(code!.timeline).toContain('y: 50');
      expect(code!.timeline).toContain('scale: 1.5');
    });

    it('باید کد با repeat و yoyo تولید کند', () => {
      const timeline = builder.createTimeline('Loop Animation', {
        repeat: -1,
        yoyo: true,
      });

      const code = builder.generateCode(timeline.id);
      
      expect(code!.timeline).toContain('repeat: -1');
      expect(code!.timeline).toContain('yoyo: true');
    });

    it('باید کد ScrollTrigger تولید کند', () => {
      const timeline = builder.createTimeline('Scroll Animation');
      
      builder.addLayer({
        name: 'Fade',
        target: '.box',
        properties: { opacity: 1 },
        duration: 1,
        delay: 0,
        ease: 'none',
        position: '0',
      });

      builder.addScrollTrigger(timeline.id, {
        trigger: '.section',
        start: 'top center',
        end: 'bottom center',
        scrub: 1,
        pin: true,
        markers: true,
        toggleActions: 'play pause resume reset',
      });

      const code = builder.generateCode(timeline.id);
      
      expect(code!.scrollTrigger).toBeDefined();
      expect(code!.scrollTrigger).toContain('ScrollTrigger.create');
      expect(code!.scrollTrigger).toContain('trigger: \'.section\'');
      expect(code!.scrollTrigger).toContain('scrub: 1');
      expect(code!.scrollTrigger).toContain('pin: true');
      expect(code!.scrollTrigger).toContain('markers: true');
    });

    it('باید کد کامل با import ها تولید کند', () => {
      const timeline = builder.createTimeline('Full Animation');
      
      builder.addLayer({
        name: 'Animate',
        target: '.box',
        properties: { x: 100 },
        duration: 1,
        delay: 0,
        ease: 'power2.out',
        position: '0',
      });

      const fullCode = builder.generateFullCode(timeline.id);
      
      expect(fullCode).toBeDefined();
      expect(fullCode).toContain('import { gsap } from \'gsap\'');
      expect(fullCode).toContain('gsap.timeline');
    });

    it('باید کد با ScrollTrigger کامل تولید کند', () => {
      const timeline = builder.createTimeline('Scroll Animation');
      
      builder.addLayer({
        name: 'Animate',
        target: '.box',
        properties: { x: 100 },
        duration: 1,
        delay: 0,
        ease: 'power2.out',
        position: '0',
      });

      builder.addScrollTrigger(timeline.id, {
        trigger: '.section',
        start: 'top center',
        end: 'bottom center',
        scrub: true,
        pin: false,
        markers: false,
        toggleActions: 'play none none none',
      });

      const fullCode = builder.generateFullCode(timeline.id);
      
      expect(fullCode).toContain('import { gsap, ScrollTrigger } from \'gsap\'');
      expect(fullCode).toContain('gsap.registerPlugin(ScrollTrigger)');
      expect(fullCode).toContain('ScrollTrigger.create');
    });

    it('باید کد با delay تولید کند', () => {
      const timeline = builder.createTimeline('Delayed Animation');
      
      builder.addLayer({
        name: 'Delayed',
        target: '.box',
        properties: { opacity: 1 },
        duration: 1,
        delay: 0.5,
        ease: 'power2.out',
        position: '0',
      });

      const code = builder.generateCode(timeline.id);
      expect(code!.timeline).toContain('delay: 0.5');
    });

    it('باید کد با stagger تولید کند', () => {
      const timeline = builder.createTimeline('Stagger Animation');
      
      builder.addLayer({
        name: 'Staggered',
        target: '.boxes',
        properties: { y: 0 },
        duration: 0.8,
        delay: 0,
        ease: 'power2.out',
        position: '0',
        stagger: 0.1,
      });

      const code = builder.generateCode(timeline.id);
      expect(code!.timeline).toContain('stagger: 0.1');
    });
  });

  describe('Import/Export', () => {
    it('باید timeline را به JSON export کند', () => {
      const timeline = builder.createTimeline('Export Test');
      builder.addLayer({
        name: 'Layer 1',
        target: '.box',
        properties: { x: 100 },
        duration: 1,
        delay: 0,
        ease: 'power2.out',
        position: '0',
      });

      const json = builder.exportTimeline(timeline.id);
      
      expect(json).toBeDefined();
      expect(json).toContain('"name": "Export Test"');
      expect(json).toContain('"target": ".box"');
    });

    it('باید timeline را از JSON import کند', () => {
      const original = builder.createTimeline('Original');
      builder.addLayer({
        name: 'Layer 1',
        target: '.box',
        properties: { x: 100 },
        duration: 1,
        delay: 0,
        ease: 'power2.out',
        position: '0',
      });

      const json = builder.exportTimeline(original.id);
      builder.clear();

      const imported = builder.importTimeline(json!);
      
      expect(imported).toBeDefined();
      expect(imported!.name).toBe('Original');
      expect(imported!.layers).toHaveLength(1);
      expect(imported!.layers[0].target).toBe('.box');
    });

    it('باید JSON نامعتبر را رد کند', () => {
      const imported = builder.importTimeline('invalid json');
      expect(imported).toBeNull();
    });

    it('باید JSON بدون ساختار صحیح را رد کند', () => {
      const imported = builder.importTimeline('{"invalid": "structure"}');
      expect(imported).toBeNull();
    });
  });

  describe('Presets', () => {
    it('باید preset های easing را برگرداند', () => {
      const presets = builder.getEasingPresets();
      
      expect(presets).toBeDefined();
      expect(presets.Power).toContain('power1');
      expect(presets.Back).toContain('back.out');
      expect(presets.Elastic).toContain('elastic.inOut');
      expect(presets.Bounce).toContain('bounce');
    });

    it('باید preset های animation را برگرداند', () => {
      const presets = builder.getAnimationPresets();
      
      expect(presets).toBeDefined();
      expect(presets.fadeIn).toBeDefined();
      expect(presets.slideInLeft).toBeDefined();
      expect(presets.scaleIn).toBeDefined();
      expect(presets.rotateIn).toBeDefined();
    });

    it('باید preset fadeIn صحیح باشد', () => {
      const preset = builder.getAnimationPresets().fadeIn;
      
      expect(preset.name).toBe('Fade In');
      expect(preset.properties).toEqual({ opacity: 1 });
      expect(preset.duration).toBe(0.5);
      expect(preset.ease).toBe('power2.out');
    });

    it('باید preset slideInLeft صحیح باشد', () => {
      const preset = builder.getAnimationPresets().slideInLeft;
      
      expect(preset.name).toBe('Slide In Left');
      expect(preset.properties).toEqual({ x: 0, opacity: 1 });
      expect(preset.duration).toBe(0.6);
      expect(preset.ease).toBe('power3.out');
    });
  });

  describe('جستجو', () => {
    it('باید timeline ها را بر اساس نام جستجو کند', () => {
      builder.createTimeline('Hero Animation');
      builder.createTimeline('Footer Animation');
      builder.createTimeline('Modal Transition');

      const results = builder.searchTimelines('animation');
      expect(results).toHaveLength(2);
      expect(results.map(t => t.name)).toContain('Hero Animation');
      expect(results.map(t => t.name)).toContain('Footer Animation');
    });

    it('باید timeline ها را بر اساس target layer جستجو کند', () => {
      builder.createTimeline('Test');
      builder.addLayer({
        name: 'Box Animation',
        target: '.special-box',
        properties: { x: 100 },
        duration: 1,
        delay: 0,
        ease: 'power2.out',
        position: '0',
      });

      const results = builder.searchTimelines('special');
      expect(results).toHaveLength(1);
      expect(results[0].name).toBe('Test');
    });

    it('باید جستجوی case-insensitive باشد', () => {
      builder.createTimeline('UPPERCASE');
      builder.createTimeline('lowercase');

      const results1 = builder.searchTimelines('UPPER');
      expect(results1).toHaveLength(1);

      const results2 = builder.searchTimelines('lower');
      expect(results2).toHaveLength(1);
    });
  });

  describe('Utility Methods', () => {
    it('باید timeline ها را پاک کند', () => {
      builder.createTimeline('Timeline 1');
      builder.createTimeline('Timeline 2');
      expect(builder.getTimelineCount()).toBe(2);

      builder.clear();
      expect(builder.getTimelineCount()).toBe(0);
      expect(builder.getAllTimelines()).toEqual([]);
    });

    it('باید تعداد timeline ها را برگرداند', () => {
      expect(builder.getTimelineCount()).toBe(0);
      
      builder.createTimeline('Timeline 1');
      expect(builder.getTimelineCount()).toBe(1);
      
      builder.createTimeline('Timeline 2');
      expect(builder.getTimelineCount()).toBe(2);
    });
  });

  describe('Edge Cases', () => {
    it('باید timeline نامعتبر را handle کند', () => {
      const timeline = builder.getTimeline('invalid-id');
      expect(timeline).toBeUndefined();
    });

    it('باید حذف timeline نامعتبر را handle کند', () => {
      const deleted = builder.deleteTimeline('invalid-id');
      expect(deleted).toBe(false);
    });

    it('باید به‌روزرسانی layer نامعتبر را handle کند', () => {
      const timeline = builder.createTimeline('Test');
      const updated = builder.updateLayer(timeline.id, 'invalid-layer-id', {
        duration: 2,
      });
      expect(updated).toBe(false);
    });

    it('باید حذف layer نامعتبر را handle کند', () => {
      const timeline = builder.createTimeline('Test');
      const deleted = builder.deleteLayer(timeline.id, 'invalid-layer-id');
      expect(deleted).toBe(false);
    });

    it('باید تولید کد timeline نامعتبر را handle کند', () => {
      const code = builder.generateCode('invalid-id');
      expect(code).toBeNull();
    });

    it('باید export timeline نامعتبر را handle کند', () => {
      const json = builder.exportTimeline('invalid-id');
      expect(json).toBeNull();
    });
  });

  describe('Complex Scenarios', () => {
    it('باید انیمیشن پیچیده چند لایه ایجاد کند', () => {
      const timeline = builder.createTimeline('Complex Hero', {
        repeat: 1,
        yoyo: true,
      });

      builder.addLayer({
        name: 'Fade In',
        target: '.hero-title',
        properties: { opacity: 1, y: 0 },
        duration: 1,
        delay: 0,
        ease: 'power3.out',
        position: '0',
      });

      builder.addLayer({
        name: 'Scale',
        target: '.hero-image',
        properties: { scale: 1 },
        duration: 1.2,
        delay: 0,
        ease: 'back.out',
        position: '0.3',
      });

      builder.addLayer({
        name: 'Stagger Items',
        target: '.hero-items',
        properties: { opacity: 1, x: 0 },
        duration: 0.8,
        delay: 0,
        ease: 'power2.out',
        position: '0.5',
        stagger: 0.1,
      });

      const code = builder.generateFullCode(timeline.id);
      
      expect(code).toContain('.hero-title');
      expect(code).toContain('.hero-image');
      expect(code).toContain('.hero-items');
      expect(code).toContain('stagger: 0.1');
    });

    it('باید ScrollTrigger با pin ایجاد کند', () => {
      const timeline = builder.createTimeline('Pinned Section');
      
      builder.addLayer({
        name: 'Reveal',
        target: '.content',
        properties: { opacity: 1, y: 0 },
        duration: 1,
        delay: 0,
        ease: 'none',
        position: '0',
      });

      builder.addScrollTrigger(timeline.id, {
        trigger: '.section',
        start: 'top top',
        end: '+=500',
        scrub: 1,
        pin: true,
        markers: false,
        toggleActions: 'play none none reverse',
      });

      const code = builder.generateFullCode(timeline.id);
      
      expect(code).toContain('pin: true');
      expect(code).toContain('scrub: 1');
      expect(code).toContain('end: \'+=500\'');
    });
  });

  describe('Real-World Examples', () => {
    it('باید انیمیشن hero section ایجاد کند', () => {
      const timeline = builder.createTimeline('Hero Entrance');

      const presets = builder.getAnimationPresets();
      
      builder.addLayer({
        name: presets.fadeIn.name!,
        target: '.hero-title',
        properties: presets.fadeIn.properties!,
        duration: presets.fadeIn.duration!,
        delay: 0.2,
        ease: presets.fadeIn.ease!,
        position: presets.fadeIn.position!,
      });

      builder.addLayer({
        name: presets.slideInLeft.name!,
        target: '.hero-subtitle',
        properties: presets.slideInLeft.properties!,
        duration: presets.slideInLeft.duration!,
        delay: presets.slideInLeft.delay || 0,
        ease: presets.slideInLeft.ease!,
        position: '0.3',
      });

      const code = builder.generateFullCode(timeline.id);
      expect(code).toContain('.hero-title');
      expect(code).toContain('.hero-subtitle');
    });

    it('باید scroll-triggered parallax ایجاد کند', () => {
      const timeline = builder.createTimeline('Parallax Effect');

      builder.addLayer({
        name: 'Background',
        target: '.bg-layer',
        properties: { y: 200 },
        duration: 1,
        delay: 0,
        ease: 'none',
        position: '0',
      });

      builder.addLayer({
        name: 'Foreground',
        target: '.fg-layer',
        properties: { y: -100 },
        duration: 1,
        delay: 0,
        ease: 'none',
        position: '0',
      });

      builder.addScrollTrigger(timeline.id, {
        trigger: '.parallax-section',
        start: 'top bottom',
        end: 'bottom top',
        scrub: true,
        pin: false,
        markers: false,
        toggleActions: 'play none none none',
      });

      const code = builder.generateFullCode(timeline.id);
      expect(code).toContain('y: 200');
      expect(code).toContain('y: -100');
      expect(code).toContain('scrub: true');
    });
  });
});
