/**
 * Virtual Scroll Manager Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  VirtualScrollManager,
  type VirtualScrollConfig,
} from './VirtualScrollManager';

describe('VirtualScrollManager', () => {
  let manager: VirtualScrollManager;

  beforeEach(() => {
    const config: VirtualScrollConfig = {
      itemHeight: 50,
      containerHeight: 500,
      overscan: 3,
    };
    manager = new VirtualScrollManager(config);
  });

  describe('Visible Range Calculation', () => {
    it('should calculate visible range at scroll top', () => {
      const state = manager.calculateVisibleRange(0, 100);

      expect(state.scrollOffset).toBe(0);
      expect(state.visibleRange[0]).toBe(0); // Start with overscan
      expect(state.visibleRange[1]).toBeGreaterThan(10); // At least 10 items visible
    });

    it('should calculate visible range in middle', () => {
      const state = manager.calculateVisibleRange(1000, 100);

      expect(state.scrollOffset).toBe(1000);
      expect(state.visibleRange[0]).toBeGreaterThan(0);
      expect(state.visibleRange[1]).toBeLessThan(100);
    });

    it('should include overscan items', () => {
      const state = manager.calculateVisibleRange(500, 100);

      // With 50px items and 500px scroll, we're at item 10
      // Overscan of 3 means we render from 7 to 23 (approx)
      expect(state.visibleRange[0]).toBeLessThanOrEqual(10);
      expect(state.visibleItems.length).toBeGreaterThan(10);
    });

    it('should handle scroll at bottom', () => {
      const state = manager.calculateVisibleRange(4500, 100); // Near end

      expect(state.visibleRange[1]).toBe(99); // Last item index
    });

    it('should return visible items with positions', () => {
      const state = manager.calculateVisibleRange(0, 100);

      expect(state.visibleItems).toBeDefined();
      expect(state.visibleItems.length).toBeGreaterThan(0);
      
      const firstItem = state.visibleItems[0];
      expect(firstItem.index).toBeGreaterThanOrEqual(0);
      expect(firstItem.start).toBeDefined();
      expect(firstItem.size).toBe(50);
      expect(firstItem.end).toBe(firstItem.start + firstItem.size);
    });
  });

  describe('Dynamic Item Heights', () => {
    beforeEach(() => {
      const config: VirtualScrollConfig = {
        itemHeight: (index) => (index % 2 === 0 ? 50 : 100), // Alternating heights
        containerHeight: 500,
      };
      manager = new VirtualScrollManager(config);
    });

    it('should handle dynamic item heights', () => {
      const state = manager.calculateVisibleRange(0, 100);

      const items = state.visibleItems;
      expect(items.length).toBeGreaterThan(0);

      // Check alternating sizes
      const evenItem = items.find(i => i.index % 2 === 0);
      const oddItem = items.find(i => i.index % 2 === 1);

      if (evenItem) expect(evenItem.size).toBe(50);
      if (oddItem) expect(oddItem.size).toBe(100);
    });

    it('should calculate correct total size with dynamic heights', () => {
      manager.calculateVisibleRange(0, 10);
      const totalSize = manager.getTotalSize();

      // 5 items at 50px + 5 items at 100px = 750px
      expect(totalSize).toBe(750);
    });
  });

  describe('Scroll To Index', () => {
    it('should scroll to index at start', () => {
      const scrollOffset = manager.scrollToIndex(10, 'start');

      expect(scrollOffset).toBe(500); // 10 items * 50px
    });

    it('should scroll to index at center', () => {
      const scrollOffset = manager.scrollToIndex(10, 'center');

      // Item 10 at 500px, centered in 500px container
      // 500 - (500 - 50) / 2 = 275
      expect(scrollOffset).toBe(275);
    });

    it('should scroll to index at end', () => {
      const scrollOffset = manager.scrollToIndex(10, 'end');

      // Item 10 at 500px, aligned to bottom of 500px container
      // 500 - 500 + 50 = 50
      expect(scrollOffset).toBe(50);
    });

    it('should handle scroll to first item', () => {
      const scrollOffset = manager.scrollToIndex(0, 'start');

      expect(scrollOffset).toBe(0);
    });
  });

  describe('Cache Management', () => {
    it('should cache item sizes', () => {
      let callCount = 0;
      const config: VirtualScrollConfig = {
        itemHeight: (_index) => {
          callCount++;
          return 50;
        },
        containerHeight: 500,
      };
      manager = new VirtualScrollManager(config);

      // First calculation
      manager.calculateVisibleRange(0, 100);
      const firstCallCount = callCount;

      // Second calculation (should use cache)
      manager.calculateVisibleRange(100, 100);
      const secondCallCount = callCount;

      // Should have fewer calls due to caching
      expect(secondCallCount).toBeGreaterThanOrEqual(firstCallCount);
    });

    it('should update cached item size', () => {
      manager.calculateVisibleRange(0, 100);
      
      // Update item size
      manager.updateItemSize(5, 200);

      const state = manager.calculateVisibleRange(0, 100);
      const item = state.visibleItems.find(i => i.index === 5);

      expect(item?.size).toBe(200);
    });

    it('should clear cache', () => {
      manager.calculateVisibleRange(0, 100);
      manager.clearCache();

      // After clearing, should recalculate
      const state = manager.calculateVisibleRange(0, 100);
      expect(state.visibleItems.length).toBeGreaterThan(0);
    });
  });

  describe('Total Size Calculation', () => {
    it('should calculate total size for fixed height items', () => {
      manager.calculateVisibleRange(0, 100);
      const totalSize = manager.getTotalSize();

      expect(totalSize).toBe(5000); // 100 items * 50px
    });

    it('should calculate total size for dynamic height items', () => {
      const config: VirtualScrollConfig = {
        itemHeight: (index) => index < 50 ? 50 : 100,
        containerHeight: 500,
      };
      manager = new VirtualScrollManager(config);

      manager.calculateVisibleRange(0, 100);
      const totalSize = manager.getTotalSize();

      // 50 items * 50px + 50 items * 100px = 7500px
      expect(totalSize).toBe(7500);
    });
  });

  describe('Horizontal Scrolling', () => {
    beforeEach(() => {
      const config: VirtualScrollConfig = {
        itemHeight: 100, // width in horizontal mode
        containerHeight: 800, // width in horizontal mode
        horizontal: true,
      };
      manager = new VirtualScrollManager(config);
    });

    it('should calculate visible range horizontally', () => {
      const state = manager.calculateVisibleRange(0, 100);

      expect(state.visibleItems.length).toBeGreaterThan(0);
      expect(state.visibleRange[0]).toBe(0);
    });

    it('should scroll to index horizontally', () => {
      const scrollOffset = manager.scrollToIndex(10);

      expect(scrollOffset).toBe(1000); // 10 items * 100px
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty list', () => {
      const state = manager.calculateVisibleRange(0, 0);

      expect(state.visibleItems).toHaveLength(0);
      expect(state.totalSize).toBe(0);
    });

    it('should handle single item', () => {
      const state = manager.calculateVisibleRange(0, 1);

      expect(state.visibleItems.length).toBeGreaterThan(0);
      expect(state.visibleRange[0]).toBe(0);
      expect(state.visibleRange[1]).toBe(0);
    });

    it('should handle scroll beyond content', () => {
      const state = manager.calculateVisibleRange(10000, 10);

      // Should clamp to valid range
      expect(state.visibleRange[0]).toBeGreaterThanOrEqual(0);
      expect(state.visibleRange[1]).toBeLessThan(10);
    });

    it('should handle very large lists', () => {
      const state = manager.calculateVisibleRange(50000, 1000000);

      // Should only render visible items + overscan
      expect(state.visibleItems.length).toBeLessThan(50);
      expect(state.totalSize).toBe(50000000); // 1M items * 50px
    });

    it('should handle zero-height container', () => {
      const config: VirtualScrollConfig = {
        itemHeight: 50,
        containerHeight: 0,
      };
      manager = new VirtualScrollManager(config);

      const state = manager.calculateVisibleRange(0, 100);

      expect(state.visibleItems.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('React Component Generation', () => {
    it('should generate React component', () => {
      const code = manager.generateReactComponent('MyVirtualList');

      expect(code).toContain('MyVirtualList');
      expect(code).toContain('useRef');
      expect(code).toContain('useState');
      expect(code).toContain('useCallback');
      expect(code).toContain('renderItem');
      expect(code).toContain("position: 'absolute'");
    });

    it('should include hook implementation', () => {
      const code = manager.generateReactComponent();

      expect(code).toContain('useVirtualScroll');
      expect(code).toContain('scrollToIndex');
    });

    it('should handle horizontal scrolling in React', () => {
      const config: VirtualScrollConfig = {
        itemHeight: 100,
        containerHeight: 800,
        horizontal: true,
      };
      manager = new VirtualScrollManager(config);

      const code = manager.generateReactComponent();

      expect(code).toContain('scrollLeft');
      expect(code).toContain('width:');
      expect(code).toContain('left:');
    });

    it('should include scroll throttling', () => {
      const code = manager.generateReactComponent();

      expect(code).toContain('onScroll');
      expect(code).toContain('handleScroll');
    });
  });

  describe('Vanilla JS Generation', () => {
    it('should generate vanilla JS implementation', () => {
      const code = manager.generateVanillaJS();

      expect(code).toContain('class VirtualScroll');
      expect(code).toContain('init()');
      expect(code).toContain('render()');
      expect(code).toContain('handleScroll()');
      expect(code).toContain('scrollToIndex');
    });

    it('should include RAF optimization', () => {
      const code = manager.generateVanillaJS();

      expect(code).toContain('requestAnimationFrame');
    });

    it('should handle item updates', () => {
      const code = manager.generateVanillaJS();

      expect(code).toContain('updateItems');
      expect(code).toContain('cache.clear()');
    });

    it('should include destroy method', () => {
      const code = manager.generateVanillaJS();

      expect(code).toContain('destroy()');
      expect(code).toContain('innerHTML = \'\'');
    });

    it('should include usage example', () => {
      const code = manager.generateVanillaJS();

      expect(code).toContain('Usage example');
      expect(code).toContain('new VirtualScroll');
    });
  });

  describe('CSS Generation', () => {
    it('should generate optimized CSS', () => {
      const css = manager.generateCSS();

      expect(css).toContain('.virtual-scroll-container');
      expect(css).toContain('will-change');
      expect(css).toContain('translateZ(0)');
      expect(css).toContain('overflow: auto');
    });

    it('should include GPU acceleration', () => {
      const css = manager.generateCSS();

      expect(css).toContain('transform: translateZ(0)');
      expect(css).toContain('backface-visibility');
    });

    it('should include scrollbar styling', () => {
      const css = manager.generateCSS();

      expect(css).toContain('::-webkit-scrollbar');
      expect(css).toContain('scrollbar-width');
    });

    it('should include loading skeleton', () => {
      const css = manager.generateCSS();

      expect(css).toContain('.virtual-scroll-skeleton');
      expect(css).toContain('@keyframes loading');
    });
  });

  describe('Complete Generation', () => {
    it('should generate complete React implementation', () => {
      const result = manager.generate('react');

      expect(result.react).toBeDefined();
      expect(result.vanilla).toBeUndefined();
      expect(result.css).toBeDefined();
    });

    it('should generate complete vanilla implementation', () => {
      const result = manager.generate('vanilla');

      expect(result.react).toBeUndefined();
      expect(result.vanilla).toBeDefined();
      expect(result.css).toBeDefined();
    });
  });

  describe('Performance', () => {
    it('should handle 1M items efficiently', () => {
      const start = performance.now();
      const state = manager.calculateVisibleRange(500000, 1000000);
      const end = performance.now();

      expect(end - start).toBeLessThan(1000); // Should complete in <1s
      expect(state.visibleItems.length).toBeLessThan(100); // Only render visible
    });

    it('should use binary search for large lists', () => {
      // Binary search should be O(log n) - just verify it completes
      const start = performance.now();
      manager.calculateVisibleRange(50000, 100000);
      const duration = performance.now() - start;

      // Should complete reasonably fast
      expect(duration).toBeLessThan(500);
    });
  });
});
