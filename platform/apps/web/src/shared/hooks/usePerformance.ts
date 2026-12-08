// ===========================================================================
// PERFORMANCE HOOKS — React Hooks for Runtime Performance Monitoring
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
} from '@/features/products/services/product.api.service';

// ===========================================================================
// usePerformanceMonitor
// ===========================================================================

/**
 * Tracks lifecycle performance metrics for a React component.
 *
 * Captures:
 * - Component mount duration
 * - Component total lifetime
 * - Custom action timings within the component
 *
 * Metrics are recorded via the centralized performance monitor.
 */
export function usePerformanceMonitor(componentName: string) {
  const mountTimestamp = useRef<number>(Date.now());

  useEffect(() => {
    const mountDuration = Date.now() - mountTimestamp.current;

    performanceMonitor.recordMetric(
      `component_mount_${componentName}`,
      mountDuration
    );

    const startTimestamp = mountTimestamp.current;

    return () => {
      const lifetime = Date.now() - startTimestamp;

      performanceMonitor.recordMetric(
        `component_lifetime_${componentName}`,
        lifetime
      );
    };
  }, [componentName]);

  const trackAction = useCallback(
    (actionName: string, duration: number) => {
      performanceMonitor.recordMetric(
        `action_${componentName}_${actionName}`,
        duration
      );
    },
    [componentName]
  );

  return { trackAction };
}

// ===========================================================================
// useTimedAction
// ===========================================================================

/**
 * Utility hook for measuring execution time of arbitrary actions.
 *
 * Usage pattern:
 * start(label)
 * ...perform action...
 * stop()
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
// useApiMetrics
// ===========================================================================

/**
 * Provides aggregated runtime metrics for operational monitoring.
 *
 * Includes:
 * - API client statistics
 * - Cache metrics
 * - Circuit breaker state
 * - Web Vitals averages
 * - Request-level performance data
 *
 * Intended primarily for diagnostics dashboards or internal tooling.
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
        ttfb: performanceMonitor.getAverageMetric('web_vitals_ttfb')
      },
      requests: performanceMonitor.getRequestStats()
    };
  }, []);

  const clearCache = useCallback(() => {
    clearProductCache();
    logger.log('Product cache cleared successfully');
  }, []);

  const exportMetrics = useCallback(() => {
    const data = performanceMonitor.exportMetrics();

    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `metrics-${Date.now()}.json`;
    link.click();

    URL.revokeObjectURL(url);
  }, []);

  const logSummary = useCallback(() => {
    performanceMonitor.logSummary();
  }, []);

  return {
    getMetrics,
    clearCache,
    exportMetrics,
    logSummary
  };
}

// ===========================================================================
// useApiRequest
// ===========================================================================

/**
 * Wrapper hook for executing HTTP requests with automatic
 * performance instrumentation.
 *
 * Captured metrics:
 * - Request duration
 * - HTTP method
 * - Status code
 * - Error information
 */
export function useApiRequest<T>(url: string, options?: RequestInit) {
  const executeRequest = useCallback(async (): Promise<T | null> => {
    const startTime = performance.now();

    try {
      const response = await fetch(url, options);
      const duration = performance.now() - startTime;

      performanceMonitor.recordRequest({
        url,
        method: options?.method || 'GET',
        status: response.status,
        duration,
        timestamp: Date.now()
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
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      logger.error('API request failed', {
        url,
        error
      });

      return null;
    }
  }, [url, options]);

  return executeRequest;
}

// ===========================================================================
// usePageLoadMetrics
// ===========================================================================

/**
 * Captures page-level load performance metrics using
 * the Navigation Timing API.
 *
 * Metrics recorded:
 * - Total page load time
 * - DOMContentLoaded timing
 * - Full load event timing
 */
export function usePageLoadMetrics(pageName: string) {
  useEffect(() => {
    if (typeof window === 'undefined' || !window.performance) return;

    const loadTime = performance.now();

    performanceMonitor.recordMetric(
      `page_load_${pageName}`,
      loadTime
    );

    const navigation =
      performance.getEntriesByType(
        'navigation'
      )[0] as PerformanceNavigationTiming;

    if (navigation) {
      performanceMonitor.recordMetric(
        `page_dom_content_loaded_${pageName}`,
        navigation.domContentLoadedEventEnd
      );

      performanceMonitor.recordMetric(
        `page_load_complete_${pageName}`,
        navigation.loadEventEnd
      );
    }
  }, [pageName]);
}