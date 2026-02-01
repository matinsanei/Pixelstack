/**
 * Memory Leak Detector - Automatic detection and prevention
 * Month 3 Week 1-2: Runtime Optimization
 */

export interface MemorySnapshot {
  timestamp: number;
  heapUsed: number;
  heapTotal: number;
  external: number;
  arrayBuffers: number;
}

export interface LeakReport {
  detected: boolean;
  severity: 'low' | 'medium' | 'high' | 'critical';
  leakRate: number; // MB per second
  snapshots: MemorySnapshot[];
  issues: LeakIssue[];
  recommendations: string[];
}

export interface LeakIssue {
  type: 'event-listener' | 'timer' | 'closure' | 'dom-reference' | 'cache' | 'unknown';
  description: string;
  impact: 'low' | 'medium' | 'high';
  fix?: string;
}

export interface DetectorConfig {
  snapshotInterval?: number; // milliseconds
  maxSnapshots?: number;
  leakThreshold?: number; // MB
  autoCleanup?: boolean;
}

export interface TrackedResource {
  id: string;
  type: 'event' | 'timer' | 'observer' | 'cache';
  target: any;
  created: number;
}

export interface GeneratedDetector {
  detectorCode: string;
  reactHook?: string;
  utilityCode?: string;
}

export class MemoryLeakDetector {
  private config: Required<DetectorConfig>;
  private snapshots: MemorySnapshot[] = [];
  private trackedResources: Map<string, TrackedResource> = new Map();
  private intervalId?: ReturnType<typeof setInterval>;
  private leakDetected = false;

  constructor(config: DetectorConfig = {}) {
    this.config = {
      snapshotInterval: config.snapshotInterval ?? 5000, // 5 seconds
      maxSnapshots: config.maxSnapshots ?? 20,
      leakThreshold: config.leakThreshold ?? 50, // 50 MB
      autoCleanup: config.autoCleanup ?? true,
    };
  }

  /**
   * Start monitoring memory
   */
  start(): void {
    if (this.intervalId) {
      return; // Already running
    }

    this.intervalId = setInterval(() => {
      this.takeSnapshot();
      this.analyze();
    }, this.config.snapshotInterval);

    // Take initial snapshot
    this.takeSnapshot();
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
  }

  /**
   * Take memory snapshot
   */
  private takeSnapshot(): void {
    if (typeof performance === 'undefined' || !(performance as any).memory) {
      return;
    }

    const memory = (performance as any).memory;
    const snapshot: MemorySnapshot = {
      timestamp: Date.now(),
      heapUsed: memory.usedJSHeapSize / 1024 / 1024, // Convert to MB
      heapTotal: memory.totalJSHeapSize / 1024 / 1024,
      external: 0,
      arrayBuffers: 0,
    };

    this.snapshots.push(snapshot);

    // Keep only recent snapshots
    if (this.snapshots.length > this.config.maxSnapshots) {
      this.snapshots.shift();
    }
  }

  /**
   * Analyze memory patterns
   */
  private analyze(): void {
    if (this.snapshots.length < 3) {
      return; // Need at least 3 snapshots
    }

    const report = this.generateReport();
    
    if (report.detected && this.config.autoCleanup && !this.leakDetected) {
      this.leakDetected = true;
      console.warn('Memory leak detected!', report);
      this.cleanup();
    }
  }

  /**
   * Generate leak report
   */
  generateReport(): LeakReport {
    const issues: LeakIssue[] = [];
    const recommendations: string[] = [];

    // Handle empty snapshots
    if (this.snapshots.length === 0) {
      return {
        detected: false,
        severity: 'low',
        leakRate: 0,
        snapshots: [],
        issues: [],
        recommendations: [],
      };
    }

    // Calculate leak rate
    const firstSnapshot = this.snapshots[0];
    const lastSnapshot = this.snapshots[this.snapshots.length - 1];
    const timeDiff = (lastSnapshot.timestamp - firstSnapshot.timestamp) / 1000; // seconds
    const memoryDiff = lastSnapshot.heapUsed - firstSnapshot.heapUsed;
    const leakRate = memoryDiff / timeDiff;

    // Check for consistent growth
    let consistentGrowth = true;
    for (let i = 1; i < this.snapshots.length; i++) {
      if (this.snapshots[i].heapUsed < this.snapshots[i - 1].heapUsed) {
        consistentGrowth = false;
        break;
      }
    }

    // Detect leak
    const detected = consistentGrowth && memoryDiff > this.config.leakThreshold;

    // Determine severity
    let severity: 'low' | 'medium' | 'high' | 'critical' = 'low';
    if (leakRate > 10) {
      severity = 'critical';
    } else if (leakRate > 5) {
      severity = 'high';
    } else if (leakRate > 1) {
      severity = 'medium';
    }

    // Check tracked resources
    const now = Date.now();
    for (const [id, resource] of this.trackedResources) {
      const age = now - resource.created;
      
      if (age > 300000) { // 5 minutes
        issues.push({
          type: resource.type === 'event' ? 'event-listener' : 
                resource.type === 'timer' ? 'timer' : 'unknown',
          description: `Long-lived ${resource.type}: ${id} (${Math.round(age / 1000)}s)`,
          impact: 'medium',
          fix: `Clean up ${resource.type} when no longer needed`,
        });
      }
    }

    // Add recommendations
    if (detected) {
      recommendations.push('Review and remove unused event listeners');
      recommendations.push('Clear intervals and timeouts when components unmount');
      recommendations.push('Implement proper cleanup in useEffect hooks');
      recommendations.push('Use WeakMap/WeakSet for caching when possible');
      recommendations.push('Avoid circular references in closures');
    }

    return {
      detected,
      severity,
      leakRate,
      snapshots: this.snapshots,
      issues,
      recommendations,
    };
  }

  /**
   * Track event listener
   */
  trackEventListener(
    target: EventTarget,
    event: string,
    handler: EventListener
  ): () => void {
    const id = `event-${Date.now()}-${Math.random()}`;
    
    this.trackedResources.set(id, {
      id,
      type: 'event',
      target,
      created: Date.now(),
    });

    // Add listener
    target.addEventListener(event, handler);

    // Return cleanup function
    return () => {
      target.removeEventListener(event, handler);
      this.trackedResources.delete(id);
    };
  }

  /**
   * Track timer
   */
  trackTimer(callback: () => void, delay: number, isInterval = false): number {
    const id = `timer-${Date.now()}-${Math.random()}`;
    
    const timerId = isInterval
      ? setInterval(callback, delay)
      : setTimeout(callback, delay);

    this.trackedResources.set(id, {
      id,
      type: 'timer',
      target: timerId,
      created: Date.now(),
    });

    // Auto-cleanup for timeouts
    if (!isInterval) {
      setTimeout(() => {
        this.trackedResources.delete(id);
      }, delay + 100);
    }

    return timerId as unknown as number;
  }

  /**
   * Clear tracked timer
   */
  clearTimer(timerId: number, isInterval = false): void {
    if (isInterval) {
      clearInterval(timerId as any);
    } else {
      clearTimeout(timerId as any);
    }

    // Remove from tracking
    for (const [id, resource] of this.trackedResources) {
      if (resource.target === timerId) {
        this.trackedResources.delete(id);
        break;
      }
    }
  }

  /**
   * Track cache entry
   */
  trackCache(key: string, value: any): void {
    const id = `cache-${key}`;
    
    this.trackedResources.set(id, {
      id,
      type: 'cache',
      target: value,
      created: Date.now(),
    });
  }

  /**
   * Clear cache entry
   */
  clearCache(key: string): void {
    const id = `cache-${key}`;
    this.trackedResources.delete(id);
  }

  /**
   * Cleanup all tracked resources
   */
  cleanup(): void {
    for (const [id, resource] of this.trackedResources) {
      try {
        if (resource.type === 'event') {
          // Event listeners need manual cleanup by caller
          console.warn(`Event listener not cleaned up: ${id}`);
        } else if (resource.type === 'timer') {
          clearInterval(resource.target);
          clearTimeout(resource.target);
        }
      } catch (error) {
        console.error(`Error cleaning up ${resource.type}:`, error);
      }
    }

    this.trackedResources.clear();
    this.leakDetected = false;
  }

  /**
   * Get current memory usage
   */
  getCurrentMemory(): MemorySnapshot | null {
    if (typeof performance === 'undefined' || !(performance as any).memory) {
      return null;
    }

    const memory = (performance as any).memory;
    return {
      timestamp: Date.now(),
      heapUsed: memory.usedJSHeapSize / 1024 / 1024,
      heapTotal: memory.totalJSHeapSize / 1024 / 1024,
      external: 0,
      arrayBuffers: 0,
    };
  }

  /**
   * Get tracked resources count
   */
  getTrackedResourcesCount(): number {
    return this.trackedResources.size;
  }

  /**
   * Generate detector code
   */
  static generateDetector(): GeneratedDetector {
    const detectorCode = `
import { MemoryLeakDetector } from './MemoryLeakDetector';

// Initialize detector
const detector = new MemoryLeakDetector({
  snapshotInterval: 5000,
  maxSnapshots: 20,
  leakThreshold: 50,
  autoCleanup: true,
});

// Start monitoring
detector.start();

// Track resources
export function trackEventListener(
  target: EventTarget,
  event: string,
  handler: EventListener
): () => void {
  return detector.trackEventListener(target, event, handler);
}

export function trackTimer(
  callback: () => void,
  delay: number,
  isInterval = false
): number {
  return detector.trackTimer(callback, delay, isInterval);
}

export function clearTimer(timerId: number, isInterval = false): void {
  detector.clearTimer(timerId, isInterval);
}

// Generate report
export function getMemoryReport() {
  return detector.generateReport();
}

// Cleanup
export function cleanup() {
  detector.cleanup();
}

// Stop monitoring
export function stopMonitoring() {
  detector.stop();
}

// Check memory periodically
if (typeof window !== 'undefined') {
  setInterval(() => {
    const report = detector.generateReport();
    if (report.detected) {
      console.warn('Memory leak detected:', report);
    }
  }, 30000); // Check every 30 seconds
}
`.trim();

    const reactHook = `
import { useEffect, useRef, useCallback } from 'react';
import { MemoryLeakDetector } from './MemoryLeakDetector';

export function useMemoryLeakDetector(config?: {
  snapshotInterval?: number;
  leakThreshold?: number;
}) {
  const detectorRef = useRef<MemoryLeakDetector>();

  useEffect(() => {
    const detector = new MemoryLeakDetector(config);
    detectorRef.current = detector;
    detector.start();

    return () => {
      detector.stop();
      detector.cleanup();
    };
  }, []);

  const getReport = useCallback(() => {
    return detectorRef.current?.generateReport();
  }, []);

  const getCurrentMemory = useCallback(() => {
    return detectorRef.current?.getCurrentMemory();
  }, []);

  return {
    getReport,
    getCurrentMemory,
  };
}

export function useTrackedEventListener(
  target: EventTarget | null,
  event: string,
  handler: EventListener
) {
  const detectorRef = useRef<MemoryLeakDetector>();
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!detectorRef.current) {
      detectorRef.current = new MemoryLeakDetector();
    }

    if (target) {
      cleanupRef.current = detectorRef.current.trackEventListener(
        target,
        event,
        handler
      );
    }

    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, [target, event, handler]);
}

export function useTrackedTimer(
  callback: () => void,
  delay: number | null,
  isInterval = false
) {
  const detectorRef = useRef<MemoryLeakDetector>();
  const timerIdRef = useRef<number>();

  useEffect(() => {
    if (!detectorRef.current) {
      detectorRef.current = new MemoryLeakDetector();
    }

    if (delay !== null) {
      timerIdRef.current = detectorRef.current.trackTimer(
        callback,
        delay,
        isInterval
      );
    }

    return () => {
      if (timerIdRef.current !== undefined) {
        detectorRef.current?.clearTimer(timerIdRef.current, isInterval);
        timerIdRef.current = undefined;
      }
    };
  }, [callback, delay, isInterval]);
}
`.trim();

    const utilityCode = `
// Utility functions for preventing memory leaks

/**
 * Create a safe event listener that auto-cleans up
 */
export function safeEventListener(
  target: EventTarget,
  event: string,
  handler: EventListener,
  options?: AddEventListenerOptions
): () => void {
  target.addEventListener(event, handler, options);
  
  return () => {
    target.removeEventListener(event, handler, options);
  };
}

/**
 * Create a safe interval that auto-cleans up
 */
export function safeInterval(
  callback: () => void,
  delay: number
): () => void {
  const id = setInterval(callback, delay);
  
  return () => {
    clearInterval(id);
  };
}

/**
 * Create a safe timeout that auto-cleans up
 */
export function safeTimeout(
  callback: () => void,
  delay: number
): () => void {
  const id = setTimeout(callback, delay);
  
  return () => {
    clearTimeout(id);
  };
}

/**
 * Create a WeakMap-based cache to prevent memory leaks
 */
export class WeakCache<K extends object, V> {
  private cache = new WeakMap<K, V>();

  set(key: K, value: V): void {
    this.cache.set(key, value);
  }

  get(key: K): V | undefined {
    return this.cache.get(key);
  }

  has(key: K): boolean {
    return this.cache.has(key);
  }

  delete(key: K): boolean {
    return this.cache.delete(key);
  }
}

/**
 * Create an LRU cache with size limit
 */
export class LRUCache<K, V> {
  private cache = new Map<K, V>();
  private maxSize: number;

  constructor(maxSize = 100) {
    this.maxSize = maxSize;
  }

  set(key: K, value: V): void {
    // Delete if exists (to update order)
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }

    // Add new entry
    this.cache.set(key, value);

    // Evict oldest if over limit
    if (this.cache.size > this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
  }

  get(key: K): V | undefined {
    const value = this.cache.get(key);
    
    if (value !== undefined) {
      // Move to end (most recently used)
      this.cache.delete(key);
      this.cache.set(key, value);
    }

    return value;
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }
}

/**
 * Debounce function to prevent excessive calls
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;

  return function (this: any, ...args: Parameters<T>) {
    const context = this;

    if (timeout) {
      clearTimeout(timeout);
    }

    timeout = setTimeout(() => {
      func.apply(context, args);
      timeout = null;
    }, wait);
  };
}

/**
 * Throttle function to limit call rate
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false;

  return function (this: any, ...args: Parameters<T>) {
    const context = this;

    if (!inThrottle) {
      func.apply(context, args);
      inThrottle = true;

      setTimeout(() => {
        inThrottle = false;
      }, limit);
    }
  };
}
`.trim();

    return {
      detectorCode,
      reactHook,
      utilityCode,
    };
  }
}
