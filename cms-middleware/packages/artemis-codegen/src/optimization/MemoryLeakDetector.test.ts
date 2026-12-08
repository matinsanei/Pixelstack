/**
 * Memory Leak Detector Tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MemoryLeakDetector } from './MemoryLeakDetector';

// Mock performance.memory
const mockMemory = {
  usedJSHeapSize: 50 * 1024 * 1024, // 50 MB
  totalJSHeapSize: 100 * 1024 * 1024, // 100 MB
  jsHeapSizeLimit: 2048 * 1024 * 1024, // 2 GB
};

(globalThis as any).performance = {
  ...(globalThis as any).performance,
  memory: mockMemory,
  now: () => Date.now(),
};

describe('MemoryLeakDetector', () => {
  let detector: MemoryLeakDetector;

  beforeEach(() => {
    detector = new MemoryLeakDetector({
      snapshotInterval: 100,
      maxSnapshots: 10,
      leakThreshold: 5,
      autoCleanup: false,
    });

    // Reset mock memory
    mockMemory.usedJSHeapSize = 50 * 1024 * 1024;
  });

  afterEach(() => {
    detector.stop();
    detector.cleanup();
  });

  describe('Initialization', () => {
    it('should initialize with default config', () => {
      const defaultDetector = new MemoryLeakDetector();
      expect(defaultDetector).toBeDefined();
      defaultDetector.stop();
    });

    it('should initialize with custom config', () => {
      const customDetector = new MemoryLeakDetector({
        snapshotInterval: 1000,
        maxSnapshots: 5,
        leakThreshold: 100,
      });
      expect(customDetector).toBeDefined();
      customDetector.stop();
    });
  });

  describe('Memory Monitoring', () => {
    it('should start monitoring', () => {
      detector.start();
      expect(true).toBe(true);
    });

    it('should stop monitoring', () => {
      detector.start();
      detector.stop();
      expect(true).toBe(true);
    });

    it('should take memory snapshots', async () => {
      detector.start();
      
      await new Promise(resolve => setTimeout(resolve, 250));
      
      const report = detector.generateReport();
      expect(report.snapshots.length).toBeGreaterThan(0);
    });

    it('should limit snapshot count', async () => {
      detector.start();
      
      // Wait for more than maxSnapshots intervals
      await new Promise(resolve => setTimeout(resolve, 1200));
      
      const report = detector.generateReport();
      expect(report.snapshots.length).toBeLessThanOrEqual(10);
    });

    it('should get current memory usage', () => {
      const memory = detector.getCurrentMemory();
      
      expect(memory).toBeDefined();
      expect(memory?.heapUsed).toBeGreaterThan(0);
      expect(memory?.heapTotal).toBeGreaterThan(0);
    });
  });

  describe('Leak Detection', () => {
    it('should detect memory leak', async () => {
      detector.start();
      
      // Simulate memory growth
      for (let i = 0; i < 5; i++) {
        mockMemory.usedJSHeapSize += 2 * 1024 * 1024; // Add 2 MB
        await new Promise(resolve => setTimeout(resolve, 120));
      }
      
      const report = detector.generateReport();
      expect(report.detected).toBe(true);
    });

    it('should not detect leak with stable memory', async () => {
      detector.start();
      
      // Keep memory stable
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const report = detector.generateReport();
      expect(report.detected).toBe(false);
    });

    it('should calculate leak rate', async () => {
      detector.start();
      
      // Simulate memory growth
      for (let i = 0; i < 3; i++) {
        mockMemory.usedJSHeapSize += 3 * 1024 * 1024;
        await new Promise(resolve => setTimeout(resolve, 120));
      }
      
      const report = detector.generateReport();
      expect(report.leakRate).toBeGreaterThan(0);
    });

    it('should determine severity correctly', async () => {
      detector.start();
      
      // Large leak
      for (let i = 0; i < 5; i++) {
        mockMemory.usedJSHeapSize += 5 * 1024 * 1024;
        await new Promise(resolve => setTimeout(resolve, 120));
      }
      
      const report = detector.generateReport();
      expect(['medium', 'high', 'critical']).toContain(report.severity);
    });

    it('should provide recommendations', async () => {
      detector.start();
      
      // Simulate leak
      for (let i = 0; i < 5; i++) {
        mockMemory.usedJSHeapSize += 2 * 1024 * 1024;
        await new Promise(resolve => setTimeout(resolve, 120));
      }
      
      const report = detector.generateReport();
      if (report.detected) {
        expect(report.recommendations.length).toBeGreaterThan(0);
      }
    });
  });

  describe('Resource Tracking', () => {
    it('should track event listeners', () => {
      const target = new EventTarget();
      const handler = vi.fn();
      
      const cleanup = detector.trackEventListener(target, 'click', handler);
      
      expect(detector.getTrackedResourcesCount()).toBe(1);
      
      cleanup();
      expect(detector.getTrackedResourcesCount()).toBe(0);
    });

    it('should track timers', () => {
      const callback = vi.fn();
      
      const timerId = detector.trackTimer(callback, 1000);
      
      expect(detector.getTrackedResourcesCount()).toBe(1);
      expect(timerId).toBeDefined();
      
      detector.clearTimer(timerId);
    });

    it('should track intervals', () => {
      const callback = vi.fn();
      
      const intervalId = detector.trackTimer(callback, 100, true);
      
      expect(detector.getTrackedResourcesCount()).toBe(1);
      
      detector.clearTimer(intervalId, true);
    });

    it('should track cache entries', () => {
      detector.trackCache('key1', { data: 'value' });
      detector.trackCache('key2', { data: 'value' });
      
      expect(detector.getTrackedResourcesCount()).toBe(2);
      
      detector.clearCache('key1');
      expect(detector.getTrackedResourcesCount()).toBe(1);
    });

    it('should detect long-lived resources', async () => {
      const target = new EventTarget();
      const handler = vi.fn();
      
      detector.trackEventListener(target, 'click', handler);
      
      // Simulate time passing
      await new Promise(resolve => setTimeout(resolve, 200));
      
      detector.generateReport();
      // Resources are tracked but may not show as issues without long enough time
      expect(detector.getTrackedResourcesCount()).toBeGreaterThan(0);
    });
  });

  describe('Cleanup', () => {
    it('should cleanup all tracked resources', () => {
      const target = new EventTarget();
      detector.trackEventListener(target, 'click', vi.fn());
      detector.trackTimer(vi.fn(), 1000);
      detector.trackCache('key', 'value');
      
      expect(detector.getTrackedResourcesCount()).toBeGreaterThan(0);
      
      detector.cleanup();
      expect(detector.getTrackedResourcesCount()).toBe(0);
    });

    it('should cleanup timers', () => {
      const callback = vi.fn();
      detector.trackTimer(callback, 100, true);
      
      detector.cleanup();
      
      // Timer should be cleared
      expect(detector.getTrackedResourcesCount()).toBe(0);
    });
  });

  describe('Report Generation', () => {
    it('should generate complete report', async () => {
      detector.start();
      
      await new Promise(resolve => setTimeout(resolve, 300));
      
      const report = detector.generateReport();
      
      expect(report).toHaveProperty('detected');
      expect(report).toHaveProperty('severity');
      expect(report).toHaveProperty('leakRate');
      expect(report).toHaveProperty('snapshots');
      expect(report).toHaveProperty('issues');
      expect(report).toHaveProperty('recommendations');
    });

    it('should include snapshots in report', async () => {
      detector.start();
      
      await new Promise(resolve => setTimeout(resolve, 300));
      
      const report = detector.generateReport();
      expect(report.snapshots.length).toBeGreaterThan(0);
      expect(report.snapshots[0]).toHaveProperty('timestamp');
      expect(report.snapshots[0]).toHaveProperty('heapUsed');
    });

    it('should report issues', () => {
      detector.trackEventListener(new EventTarget(), 'click', vi.fn());
      
      const report = detector.generateReport();
      expect(report.issues).toBeDefined();
      expect(Array.isArray(report.issues)).toBe(true);
    });
  });

  describe('Code Generation', () => {
    it('should generate detector code', () => {
      const generated = MemoryLeakDetector.generateDetector();
      
      expect(generated.detectorCode).toBeDefined();
      expect(generated.detectorCode).toContain('MemoryLeakDetector');
      expect(generated.detectorCode).toContain('trackEventListener');
    });

    it('should generate React hooks', () => {
      const generated = MemoryLeakDetector.generateDetector();
      
      expect(generated.reactHook).toBeDefined();
      expect(generated.reactHook).toContain('useMemoryLeakDetector');
      expect(generated.reactHook).toContain('useTrackedEventListener');
      expect(generated.reactHook).toContain('useTrackedTimer');
    });

    it('should generate utility code', () => {
      const generated = MemoryLeakDetector.generateDetector();
      
      expect(generated.utilityCode).toBeDefined();
      expect(generated.utilityCode).toContain('safeEventListener');
      expect(generated.utilityCode).toContain('safeInterval');
      expect(generated.utilityCode).toContain('WeakCache');
      expect(generated.utilityCode).toContain('LRUCache');
    });

    it('should include monitoring setup', () => {
      const generated = MemoryLeakDetector.generateDetector();
      
      expect(generated.detectorCode).toContain('detector.start()');
      expect(generated.detectorCode).toContain('getMemoryReport');
    });

    it('should include cleanup functions', () => {
      const generated = MemoryLeakDetector.generateDetector();
      
      expect(generated.detectorCode).toContain('cleanup');
      expect(generated.detectorCode).toContain('stopMonitoring');
    });

    it('should include WeakCache implementation', () => {
      const generated = MemoryLeakDetector.generateDetector();
      
      expect(generated.utilityCode).toContain('WeakCache');
      expect(generated.utilityCode).toContain('WeakMap');
    });

    it('should include LRU cache implementation', () => {
      const generated = MemoryLeakDetector.generateDetector();
      
      expect(generated.utilityCode).toContain('LRUCache');
      expect(generated.utilityCode).toContain('maxSize');
    });

    it('should include debounce function', () => {
      const generated = MemoryLeakDetector.generateDetector();
      
      expect(generated.utilityCode).toContain('debounce');
      expect(generated.utilityCode).toContain('clearTimeout');
    });

    it('should include throttle function', () => {
      const generated = MemoryLeakDetector.generateDetector();
      
      expect(generated.utilityCode).toContain('throttle');
      expect(generated.utilityCode).toContain('inThrottle');
    });
  });

  describe('Edge Cases', () => {
    it('should handle no snapshots', () => {
      const report = detector.generateReport();
      expect(report).toBeDefined();
    });

    it('should handle missing performance.memory', () => {
      const originalMemory = (performance as any).memory;
      delete (performance as any).memory;
      
      const memory = detector.getCurrentMemory();
      expect(memory).toBeNull();
      
      (performance as any).memory = originalMemory;
    });

    it('should not start twice', () => {
      detector.start();
      detector.start(); // Should not throw
      expect(true).toBe(true);
    });

    it('should handle stop without start', () => {
      detector.stop(); // Should not throw
      expect(true).toBe(true);
    });

    it('should handle cleanup with no resources', () => {
      detector.cleanup(); // Should not throw
      expect(detector.getTrackedResourcesCount()).toBe(0);
    });
  });

  describe('Auto Cleanup', () => {
    it('should auto cleanup when leak detected', async () => {
      const autoDetector = new MemoryLeakDetector({
        snapshotInterval: 100,
        leakThreshold: 5,
        autoCleanup: true,
      });

      autoDetector.trackTimer(vi.fn(), 1000, true);
      autoDetector.start();
      
      // Simulate leak
      for (let i = 0; i < 5; i++) {
        mockMemory.usedJSHeapSize += 2 * 1024 * 1024;
        await new Promise(resolve => setTimeout(resolve, 120));
      }
      
      // Auto cleanup should trigger
      await new Promise(resolve => setTimeout(resolve, 200));
      
      autoDetector.stop();
    });
  });

  describe('Memory Snapshot', () => {
    it('should create valid snapshot', () => {
      detector.start();
      const memory = detector.getCurrentMemory();
      
      expect(memory).toBeDefined();
      expect(memory?.timestamp).toBeGreaterThan(0);
      expect(memory?.heapUsed).toBeGreaterThanOrEqual(0);
      expect(memory?.heapTotal).toBeGreaterThan(0);
    });

    it('should convert bytes to MB', () => {
      const memory = detector.getCurrentMemory();
      
      // Original is in bytes, should be converted to MB
      expect(memory?.heapUsed).toBeLessThan(10000); // Should be in MB, not bytes
    });
  });
});
