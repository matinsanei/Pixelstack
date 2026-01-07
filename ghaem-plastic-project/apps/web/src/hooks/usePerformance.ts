// ===========================================================================
// PERFORMANCE HOOKS - React Hooks for Performance Monitoring
// ===========================================================================

'use client';

import { useEffect, useCallback, useRef } from 'react';
import { logger } from '@/lib/logger';
import { performanceMonitor } from '@/lib/performance-monitor';
import { getApiClientStats } from '@/lib/api-client';
import { 
  getCacheStats, 
  getCircuitBreakerStatus, 
  clearProductCache 
} from '@/services/product.api.service';

// ===========================================================================
// usePerformanceMonitor Hook
// ===========================================================================

/**
 * Hook برای track کردن performance یک component
 */
export function usePerformanceMonitor(componentName: string) {
  const mountTime = useRef<number>(Date.now());

  useEffect(() => {
    const mountDuration = Date.now() - mountTime.current;
    performanceMonitor.recordMetric(`component_mount_${componentName}`, mountDuration);

    const startTime = mountTime.current; // Capture the current value
    return () => {
      const lifetime = Date.now() - startTime;
      performanceMonitor.recordMetric(`component_lifetime_${componentName}`, lifetime);
    };
  }, [componentName]);

  const trackAction = useCallback((actionName: string, duration: number) => {
    performanceMonitor.recordMetric(`action_${componentName}_${actionName}`, duration);
  }, [componentName]);

  return { trackAction };
}

// ===========================================================================
// useTimedAction Hook
// ===========================================================================

/**
 * Hook برای اندازه‌گیری زمان یک action
 */
export function useTimedAction() {
  const timerRef = useRef<(() => void) | null>(null);

  const start = useCallback((label: string) => {
    timerRef.current = performanceMonitor.startTimer(label);
  }, []);

  const stop = useCallback(() => {
    if (timerRef.current) {
      timerRef.current();
      timerRef.current = null;
    }
  }, []);

  return { start, stop };
}

// ===========================================================================
// useApiMetrics Hook
// ===========================================================================

/**
 * Hook برای نمایش metrics در real-time
 */
export function useApiMetrics() {
  const getMetrics = useCallback(() => {
    const apiStats = getApiClientStats();
    const cacheStats = getCacheStats();
    const circuitBreaker = getCircuitBreakerStatus();

    return {
      api: apiStats,
      cache: cacheStats,
      circuitBreaker,
      performance: {
        lcp: performanceMonitor.getAverageMetric('web_vitals_lcp'),
        fid: performanceMonitor.getAverageMetric('web_vitals_fid'),
        cls: performanceMonitor.getAverageMetric('web_vitals_cls'),
        ttfb: performanceMonitor.getAverageMetric('web_vitals_ttfb'),
      },
      requests: performanceMonitor.getRequestStats(),
    };
  }, []);

  const clearCache = useCallback(() => {
    clearProductCache();
    logger.log('✅ Cache cleared');
  }, []);

  const exportMetrics = useCallback(() => {
    const data = performanceMonitor.exportMetrics();
    
    // دانلود به صورت JSON
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `metrics-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const logSummary = useCallback(() => {
    performanceMonitor.logSummary();
  }, []);

  return {
    getMetrics,
    clearCache,
    exportMetrics,
    logSummary,
  };
}

// ===========================================================================
// useApiRequest Hook (با automatic tracking)
// ===========================================================================

/**
 * Hook برای ساخت API request با automatic performance tracking
 */
export function useApiRequest<T>(url: string, options?: RequestInit) {
  const executeRequest = useCallback(async (): Promise<T | null> => {
    const startTime = performance.now();
    
    try {
      const response = await fetch(url, options);
      const duration = performance.now() - startTime;
      
      // ثبت metrics
      performanceMonitor.recordRequest({
        url,
        method: options?.method || 'GET',
        status: response.status,
        duration,
        timestamp: Date.now(),
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      const duration = performance.now() - startTime;
      
      performanceMonitor.recordRequest({
        url,
        method: options?.method || 'GET',
        status: 0,
        duration,
        timestamp: Date.now(),
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      
      console.error('❌ [API Request] Failed:', error);
      return null;
    }
  }, [url, options]);

  return executeRequest;
}

// ===========================================================================
// usePageLoadMetrics Hook
// ===========================================================================

/**
 * Hook برای track کردن page load metrics
 */
export function usePageLoadMetrics(pageName: string) {
  useEffect(() => {
    // بعد از اینکه page load شد
    if (typeof window !== 'undefined' && window.performance) {
      const loadTime = performance.now();
      performanceMonitor.recordMetric(`page_load_${pageName}`, loadTime);
      
      // Navigation Timing API
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      if (navigation) {
        performanceMonitor.recordMetric(`page_dom_content_loaded_${pageName}`, navigation.domContentLoadedEventEnd);
        performanceMonitor.recordMetric(`page_load_complete_${pageName}`, navigation.loadEventEnd);
      }
    }
  }, [pageName]);
}
