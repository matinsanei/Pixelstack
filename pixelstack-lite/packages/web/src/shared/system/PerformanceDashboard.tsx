// ===========================================================================
// PERFORMANCE DASHBOARD - Enterprise Edition (Fully Synced With New apiClient)
// ===========================================================================

'use client';

import { useState, useEffect } from 'react';
import { useApiMetrics } from '@/shared/hooks/usePerformance';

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

  if (!metrics) return <div className="p-4">Loading metrics...</div>;

  const getStatusColor = (value: number, thresholds: [number, number]) => {
    if (value < thresholds[0]) return 'text-green-600';
    if (value < thresholds[1]) return 'text-yellow-600';
    return 'text-red-600';
  };

  const rate = metrics.api.rateLimiter;
  const queue = metrics.api.queue;

  const queueUtilization =
    (queue.active / queue.maxConcurrent) * 100;

  return (
    <div className="fixed bottom-4 right-4 w-96 bg-white shadow-2xl rounded-lg border border-gray-200 p-4 z-50 max-h-[600px] overflow-y-auto">
      
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-gray-800">⚡ Performance Monitor</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`text-xs px-2 py-1 rounded ${
              autoRefresh ? 'bg-green-500 text-white' : 'bg-gray-200'
            }`}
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

      {/* -------------------------------------- */}
      {/* WEB VITALS */}
      {/* -------------------------------------- */}
      <section className="mb-4">
        <h3 className="text-sm font-semibold mb-2 text-gray-700">🌐 Web Vitals</h3>
        <div className="space-y-2 text-xs">

          <div className="flex justify-between">
            <span>LCP:</span>
            <span className={getStatusColor(metrics.performance.lcp, [2500, 4000])}>
              {metrics.performance.lcp.toFixed(0)}ms
            </span>
          </div>

          <div className="flex justify-between">
            <span>FID:</span>
            <span className={getStatusColor(metrics.performance.fid, [100, 300])}>
              {metrics.performance.fid.toFixed(0)}ms
            </span>
          </div>

          <div className="flex justify-between">
            <span>CLS:</span>
            <span className={getStatusColor(metrics.performance.cls * 1000, [100, 250])}>
              {metrics.performance.cls.toFixed(3)}
            </span>
          </div>

          <div className="flex justify-between">
            <span>TTFB:</span>
            <span className={getStatusColor(metrics.performance.ttfb, [800, 1800])}>
              {metrics.performance.ttfb.toFixed(0)}ms
            </span>
          </div>

        </div>
      </section>

      {/* -------------------------------------- */}
      {/* API CLIENT STATS */}
      {/* -------------------------------------- */}
      <section className="mb-4">
        <h3 className="text-sm font-semibold mb-2 text-gray-700">🚀 API Client</h3>
        <div className="space-y-3 text-xs">

          {/* Rate Limiter */}
          <div>
            <div className="flex justify-between mb-1">
              <span>Rate Limiter:</span>
              <span>
                {rate.available}/{rate.capacity}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-500 h-2 rounded-full transition-all"
                style={{
                  width: `${100 - rate.utilizationPercent}%`
                }}
              />
            </div>
          </div>

          {/* Request Queue */}
          <div>
            <div className="flex justify-between mb-1">
              <span>Request Queue:</span>
              <span>
                {queue.active}/{queue.maxConcurrent}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-green-500 h-2 rounded-full transition-all"
                style={{
                  width: `${queueUtilization}%`
                }}
              />
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Queue: {queue.queued} pending
            </div>
          </div>

        </div>
      </section>

      {/* -------------------------------------- */}
      {/* CIRCUIT BREAKER */}
      {/* -------------------------------------- */}
      {metrics.circuitBreaker && (
        <section className="mb-4">
          <h3 className="text-sm font-semibold mb-2 text-gray-700">🔌 Circuit Breaker</h3>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span>State:</span>
              <span
                className={`font-bold ${
                  metrics.circuitBreaker.state === 'CLOSED'
                    ? 'text-green-600'
                    : metrics.circuitBreaker.state === 'OPEN'
                    ? 'text-red-600'
                    : 'text-yellow-600'
                }`}
              >
                {metrics.circuitBreaker.state}
              </span>
            </div>

            <div className="flex justify-between">
              <span>Failures:</span>
              <span>
                {metrics.circuitBreaker.failures}/5
              </span>
            </div>
          </div>
        </section>
      )}

      {/* -------------------------------------- */}
      {/* CACHE STATS */}
      {/* -------------------------------------- */}
      {metrics.cache && (
        <section className="mb-4">
          <h3 className="text-sm font-semibold mb-2 text-gray-700">💾 Cache</h3>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span>Size:</span>
              <span>
                {metrics.cache.size}/{metrics.cache.maxSize}
              </span>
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

      {/* -------------------------------------- */}
      {/* REQUEST STATS */}
      {/* -------------------------------------- */}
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