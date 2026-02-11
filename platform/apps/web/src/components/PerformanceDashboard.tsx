// ===========================================================================
// PERFORMANCE DASHBOARD - Admin Component for Real-time Metrics
// ===========================================================================

'use client';

import { useState, useEffect } from 'react';
import { useApiMetrics } from '@/hooks/usePerformance';

export default function PerformanceDashboard() {
  const { getMetrics, clearCache, exportMetrics, logSummary } = useApiMetrics();
  const [metrics, setMetrics] = useState<ReturnType<typeof getMetrics> | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  useEffect(() => {
    const updateMetrics = () => {
      setMetrics(getMetrics());
    };

    updateMetrics();

    if (autoRefresh) {
      const interval = setInterval(updateMetrics, 2000);
      return () => clearInterval(interval);
    }
  }, [autoRefresh, getMetrics]);

  if (!metrics) return <div>Loading metrics...</div>;

  const getStatusColor = (value: number, thresholds: [number, number]) => {
    if (value < thresholds[0]) return 'text-green-600';
    if (value < thresholds[1]) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="fixed bottom-4 right-4 w-96 bg-white shadow-2xl rounded-lg border border-gray-200 p-4 z-50 max-h-[600px] overflow-y-auto">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-gray-800">⚡ Performance Monitor</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`text-xs px-2 py-1 rounded ${autoRefresh ? 'bg-green-500 text-white' : 'bg-gray-200'}`}
          >
            {autoRefresh ? '🔄 Auto' : '⏸️ Paused'}
          </button>
          <button
            onClick={logSummary}
            className="text-xs px-2 py-1 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            📊 Log
          </button>
          <button
            onClick={exportMetrics}
            className="text-xs px-2 py-1 bg-purple-500 text-white rounded hover:bg-purple-600"
          >
            💾 Export
          </button>
        </div>
      </div>

      {/* Web Vitals */}
      <section className="mb-4">
        <h3 className="text-sm font-semibold mb-2 text-gray-700">🌐 Web Vitals</h3>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between">
            <span>LCP (Largest Contentful Paint):</span>
            <span className={getStatusColor(metrics.performance.lcp, [2500, 4000])}>
              {metrics.performance.lcp.toFixed(0)}ms
            </span>
          </div>
          <div className="flex justify-between">
            <span>FID (First Input Delay):</span>
            <span className={getStatusColor(metrics.performance.fid, [100, 300])}>
              {metrics.performance.fid.toFixed(0)}ms
            </span>
          </div>
          <div className="flex justify-between">
            <span>CLS (Cumulative Layout Shift):</span>
            <span className={getStatusColor(metrics.performance.cls * 1000, [100, 250])}>
              {metrics.performance.cls.toFixed(3)}
            </span>
          </div>
          <div className="flex justify-between">
            <span>TTFB (Time to First Byte):</span>
            <span className={getStatusColor(metrics.performance.ttfb, [800, 1800])}>
              {metrics.performance.ttfb.toFixed(0)}ms
            </span>
          </div>
        </div>
      </section>

      {/* API Client Stats */}
      <section className="mb-4">
        <h3 className="text-sm font-semibold mb-2 text-gray-700">🚀 API Client</h3>
        <div className="space-y-2 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span>Rate Limiter:</span>
              <span>{metrics.api.rateLimiter.availableTokens}/{metrics.api.rateLimiter.maxTokens}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-500 h-2 rounded-full transition-all"
                style={{ width: `${100 - metrics.api.rateLimiter.utilizationPercent}%` }}
              />
            </div>
          </div>
          
          <div>
            <div className="flex justify-between mb-1">
              <span>Request Queue:</span>
              <span>{metrics.api.requestQueue.activeRequests}/{metrics.api.requestQueue.maxConcurrent}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-green-500 h-2 rounded-full transition-all"
                style={{ width: `${metrics.api.requestQueue.utilizationPercent}%` }}
              />
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Queue: {metrics.api.requestQueue.queueLength} pending
            </div>
          </div>
        </div>
      </section>

      {/* Circuit Breaker */}
      <section className="mb-4">
        <h3 className="text-sm font-semibold mb-2 text-gray-700">🔌 Circuit Breaker</h3>
        <div className="space-y-1 text-xs">
          <div className="flex justify-between">
            <span>State:</span>
            <span className={`font-bold ${
              metrics.circuitBreaker.state === 'CLOSED' ? 'text-green-600' :
              metrics.circuitBreaker.state === 'OPEN' ? 'text-red-600' :
              'text-yellow-600'
            }`}>
              {metrics.circuitBreaker.state}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Failures:</span>
            <span>{metrics.circuitBreaker.failures}/5</span>
          </div>
        </div>
      </section>

      {/* Cache Stats */}
      {metrics.cache && (
        <section className="mb-4">
          <h3 className="text-sm font-semibold mb-2 text-gray-700">💾 Cache</h3>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span>Size:</span>
              <span>{metrics.cache.size}/{metrics.cache.maxSize}</span>
            </div>
            <button
              onClick={clearCache}
              className="w-full text-xs px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600 mt-2"
            >
              🧹 Clear Cache
            </button>
          </div>
        </section>
      )}

      {/* Request Stats */}
      {metrics.requests && (
        <section className="mb-4">
          <h3 className="text-sm font-semibold mb-2 text-gray-700">📡 Requests</h3>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span>Total:</span>
              <span>{metrics.requests.total}</span>
            </div>
            <div className="flex justify-between">
              <span>Success Rate:</span>
              <span className={getStatusColor(100 - metrics.requests.successRate, [10, 30])}>
                {metrics.requests.successRate.toFixed(1)}%
              </span>
            </div>
            <div className="flex justify-between">
              <span>Avg Duration:</span>
              <span>{metrics.requests.avgDuration}ms</span>
            </div>
          </div>
        </section>
      )}

      <div className="text-xs text-gray-400 text-center mt-4">
        Updates every 2s
      </div>
    </div>
  );
}
