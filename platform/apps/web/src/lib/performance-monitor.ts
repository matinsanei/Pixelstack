// ===========================================================================
// PERFORMANCE MONITORING - Real-time Performance Tracking
// For 1M+ concurrent users
// ===========================================================================

import { logger } from './logger';

// ===========================================================================
// METRICS COLLECTION
// ===========================================================================

interface PerformanceMetric {
  name: string;
  value: number;
  timestamp: number;
  tags?: Record<string, string>;
}

interface RequestMetrics {
  url: string;
  method: string;
  status: number;
  duration: number;
  timestamp: number;
  error?: string;
}

interface CacheMetrics {
  hits: number;
  misses: number;
  size: number;
  hitRate: number;
}

class PerformanceMonitor {
  private static instance: PerformanceMonitor;
  private metrics: PerformanceMetric[] = [];
  private requestMetrics: RequestMetrics[] = [];
  private maxMetrics = 1000; // max metrics kept in memory

  private constructor() {
    this.initializeObservers();
  }

  static getInstance(): PerformanceMonitor {
    if (!PerformanceMonitor.instance) {
      PerformanceMonitor.instance = new PerformanceMonitor();
    }
    return PerformanceMonitor.instance;
  }

  // ===========================================================================
  // WEB VITALS TRACKING
  // ===========================================================================

  private initializeObservers(): void {
    if (typeof window === 'undefined') return;

    // Performance Observer for Core Web Vitals
    try {
      // Largest Contentful Paint (LCP)
      this.observeLCP();
      
      // First Input Delay (FID)
      this.observeFID();
      
      // Cumulative Layout Shift (CLS)
      this.observeCLS();
      
      // Time to First Byte (TTFB)
      this.observeTTFB();
    } catch (error) {
      console.error('❌ [Monitor] Failed to initialize observers:', error);
    }
  }

  private observeLCP(): void {
    if (typeof window === 'undefined' || !('PerformanceObserver' in window)) return;

    try {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const lastEntry = entries[entries.length - 1] as PerformanceEntry & { renderTime?: number; loadTime?: number };
        
        const lcpValue = lastEntry.renderTime || lastEntry.loadTime || 0;
        
        this.recordMetric('web_vitals_lcp', lcpValue, {
          rating: lcpValue < 2500 ? 'good' : lcpValue < 4000 ? 'needs-improvement' : 'poor'
        });
        
        logger.log('📊 [LCP]', lcpValue.toFixed(0), 'ms');
      });

      observer.observe({ entryTypes: ['largest-contentful-paint'] });
    } catch (error) {
      console.warn('⚠️ [Monitor] LCP observer failed:', error);
    }
  }

  private observeFID(): void {
    if (typeof window === 'undefined' || !('PerformanceObserver' in window)) return;

    try {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach((entry: PerformanceEntry & { processingStart?: number }) => {
          const fidValue = entry.processingStart ? entry.processingStart - entry.startTime : 0;
          
          this.recordMetric('web_vitals_fid', fidValue, {
            rating: fidValue < 100 ? 'good' : fidValue < 300 ? 'needs-improvement' : 'poor'
          });
          
          logger.log('📊 [FID]', fidValue.toFixed(0), 'ms');
        });
      });

      observer.observe({ entryTypes: ['first-input'] });
    } catch (error) {
      console.warn('⚠️ [Monitor] FID observer failed:', error);
    }
  }

  private observeCLS(): void {
    if (typeof window === 'undefined' || !('PerformanceObserver' in window)) return;

    try {
      let clsValue = 0;
      
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach((entry: PerformanceEntry & { value?: number; hadRecentInput?: boolean }) => {
          if (!entry.hadRecentInput && entry.value) {
            clsValue += entry.value;
          }
        });
        
        this.recordMetric('web_vitals_cls', clsValue, {
          rating: clsValue < 0.1 ? 'good' : clsValue < 0.25 ? 'needs-improvement' : 'poor'
        });
        
        logger.log('📊 [CLS]', clsValue.toFixed(3));
      });

      observer.observe({ entryTypes: ['layout-shift'] });
    } catch (error) {
      console.warn('⚠️ [Monitor] CLS observer failed:', error);
    }
  }

  private observeTTFB(): void {
    if (typeof window === 'undefined' || !window.performance) return;

    try {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      if (navigation) {
        const ttfb = navigation.responseStart - navigation.requestStart;
        
        this.recordMetric('web_vitals_ttfb', ttfb, {
          rating: ttfb < 800 ? 'good' : ttfb < 1800 ? 'needs-improvement' : 'poor'
        });
        
        logger.log('📊 [TTFB]', ttfb.toFixed(0), 'ms');
      }
    } catch (error) {
      console.warn('⚠️ [Monitor] TTFB observer failed:', error);
    }
  }

  // ===========================================================================
  // CUSTOM METRICS
  // ===========================================================================

  recordMetric(name: string, value: number, tags?: Record<string, string>): void {
    const metric: PerformanceMetric = {
      name,
      value,
      timestamp: Date.now(),
      tags,
    };

    this.metrics.push(metric);

    // Cap the number of stored metrics
    if (this.metrics.length > this.maxMetrics) {
      this.metrics = this.metrics.slice(-this.maxMetrics);
    }
  }

  recordRequest(metrics: RequestMetrics): void {
    this.requestMetrics.push(metrics);

    if (this.requestMetrics.length > this.maxMetrics) {
      this.requestMetrics = this.requestMetrics.slice(-this.maxMetrics);
    }

    // Log slow requests
    if (metrics.duration > 3000) {
      console.warn('🐌 [Slow Request]', {
        url: metrics.url,
        duration: `${metrics.duration}ms`,
        status: metrics.status,
      });
    }
  }

  // ===========================================================================
  // TIMING UTILITIES
  // ===========================================================================

  startTimer(label: string): () => void {
    const start = performance.now();
    
    return () => {
      const duration = performance.now() - start;
      this.recordMetric(`timer_${label}`, duration);
      logger.log(`⏱️ [${label}]`, duration.toFixed(2), 'ms');
    };
  }

  // ===========================================================================
  // ANALYTICS & REPORTING
  // ===========================================================================

  getMetrics(name?: string): PerformanceMetric[] {
    if (name) {
      return this.metrics.filter(m => m.name === name);
    }
    return this.metrics;
  }

  getRequestMetrics(): RequestMetrics[] {
    return this.requestMetrics;
  }

  getAverageMetric(name: string): number {
    const metrics = this.getMetrics(name);
    if (metrics.length === 0) return 0;
    
    const sum = metrics.reduce((acc, m) => acc + m.value, 0);
    return sum / metrics.length;
  }

  getRequestStats() {
    const total = this.requestMetrics.length;
    if (total === 0) return null;

    const successful = this.requestMetrics.filter(r => r.status < 400).length;
    const failed = total - successful;
    const avgDuration = this.requestMetrics.reduce((sum, r) => sum + r.duration, 0) / total;

    return {
      total,
      successful,
      failed,
      successRate: (successful / total) * 100,
      avgDuration: avgDuration.toFixed(2),
    };
  }

  getCacheStats(): CacheMetrics | null {
    // We can pull this from the product service
    return null; // Placeholder
  }

  // ===========================================================================
  // EXPORT & REPORTING
  // ===========================================================================

  exportMetrics(): string {
    return JSON.stringify({
      timestamp: new Date().toISOString(),
      metrics: this.metrics,
      requests: this.requestMetrics,
      stats: {
        avgLCP: this.getAverageMetric('web_vitals_lcp'),
        avgFID: this.getAverageMetric('web_vitals_fid'),
        avgCLS: this.getAverageMetric('web_vitals_cls'),
        avgTTFB: this.getAverageMetric('web_vitals_ttfb'),
        requests: this.getRequestStats(),
      },
    }, null, 2);
  }

  logSummary(): void {
    console.group('📊 Performance Summary');
    logger.log('LCP (Largest Contentful Paint):', this.getAverageMetric('web_vitals_lcp').toFixed(0), 'ms');
    logger.log('FID (First Input Delay):', this.getAverageMetric('web_vitals_fid').toFixed(0), 'ms');
    logger.log('CLS (Cumulative Layout Shift):', this.getAverageMetric('web_vitals_cls').toFixed(3));
    logger.log('TTFB (Time to First Byte):', this.getAverageMetric('web_vitals_ttfb').toFixed(0), 'ms');
    logger.log('Request Stats:', this.getRequestStats());
    console.groupEnd();
  }

  clear(): void {
    this.metrics = [];
    this.requestMetrics = [];
    logger.log('🧹 [Monitor] Cleared all metrics');
  }
}

// ===========================================================================
// EXPORTS
// ===========================================================================

export const performanceMonitor = PerformanceMonitor.getInstance();

// Auto-log summary every 60 seconds in development
if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
  setInterval(() => {
    performanceMonitor.logSummary();
  }, 60000);
}

// Export metrics before page unload
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    const metrics = performanceMonitor.exportMetrics();
    // Forward this to your backend here
    logger.log('📤 [Monitor] Exporting metrics:', metrics);
  });
}

export default performanceMonitor;
