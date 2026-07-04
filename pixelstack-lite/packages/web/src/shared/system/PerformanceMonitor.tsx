'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Pulse as Activity, X, CaretUp as ChevronUp, CaretDown as ChevronDown, WarningCircle as AlertCircle } from '@phosphor-icons/react';

interface ResourceEntry extends PerformanceResourceTiming {
  name: string;
  initiatorType: string;
  transferSize: number;
  decodedBodySize: number;
}

interface WebVitalsMetrics {
  LCP: number | null;
  FCP: number | null;
  CLS: number | null;
  INP: number | null;
}

const useWebVitals = (): WebVitalsMetrics => {
  const [metrics, setMetrics] = useState<WebVitalsMetrics>({
    LCP: null,
    FCP: null,
    CLS: null,
    INP: null,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const supportedTypes: string[] = [];
    try {
      if (PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint')) {
        supportedTypes.push('largest-contentful-paint');
      }
      if (PerformanceObserver.supportedEntryTypes.includes('first-contentful-paint')) {
        supportedTypes.push('first-contentful-paint');
      }
      if (PerformanceObserver.supportedEntryTypes.includes('layout-shift')) {
        supportedTypes.push('layout-shift');
      }
      if (PerformanceObserver.supportedEntryTypes.includes('event')) {
        supportedTypes.push('event');
      }
    } catch {}

    if (supportedTypes.length === 0) return;

    const observer = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      entries.forEach((entry) => {
        if (entry.entryType === 'largest-contentful-paint') {
          setMetrics((prev) => ({ ...prev, LCP: Math.round(entry.startTime) }));
        } else if (entry.entryType === 'first-contentful-paint') {
          setMetrics((prev) => ({ ...prev, FCP: Math.round(entry.startTime) }));
        } else if (entry.entryType === 'layout-shift') {
          const lsEntry = entry as any;
          if (!lsEntry.hadRecentInput) {
            setMetrics((prev) => ({
              ...prev,
              CLS: Math.round((prev.CLS || 0) + lsEntry.value * 1000),
            }));
          }
        } else if (entry.entryType === 'event') {
          setMetrics((prev) => ({ ...prev, INP: Math.round(entry.duration || 0) }));
        }
      });
    });

    observer.observe({ entryTypes: supportedTypes });

    return () => observer.disconnect();
  }, []);

  return metrics;
};

const formatKB = (bytes: number): string => {
  return (bytes / 1024).toFixed(1) + ' KB';
};

const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

export const PerformanceMonitor: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [resources, setResources] = useState<ResourceEntry[]>([]);
  const [fonts, setFonts] = useState<ResourceEntry[]>([]);
  const [iconCount, setIconCount] = useState(0);
  const [totalRequests, setTotalRequests] = useState(0);
  const [totalSize, setTotalSize] = useState(0);
  const [isExpanded, setIsExpanded] = useState(true);
  const webVitals = useWebVitals();

  const collectData = useCallback(() => {
    if (typeof window === 'undefined' || !performance) return;

    const entries = performance.getEntriesByType('resource') as ResourceEntry[];

    const jsChunks = entries.filter(
      (entry) =>
        entry.initiatorType === 'script' &&
        entry.name.includes('/_next/static/chunks/')
    );

    const fontEntries = entries.filter(
      (entry) =>
        entry.initiatorType === 'font' ||
        entry.name.match(/\.(woff2|woff|ttf|otf|eot)/i)
    );

    const svgElements = document.querySelectorAll('svg');
    let count = 0;
    svgElements.forEach((svg) => {
      const isIcon =
        svg.hasAttribute('data-icon') ||
        svg.classList.toString().includes('lucide') ||
        svg.getAttribute('role') === 'img' ||
        svg.closest('[data-icon]') !== null;
      if (isIcon) count++;
    });

    let totalSizeBytes = 0;
    entries.forEach((entry) => {
      totalSizeBytes += entry.transferSize || entry.decodedBodySize || 0;
    });

    setResources(jsChunks);
    setFonts(fontEntries);
    setIconCount(count);
    setTotalRequests(entries.length);
    setTotalSize(totalSizeBytes);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    collectData();
    const interval = setInterval(collectData, 3000);
    return () => clearInterval(interval);
  }, [isOpen, collectData]);

  if (process.env.NODE_ENV !== 'development') return null;

  return (
    <>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-4 right-4 z-[9999] bg-purple-600 hover:bg-purple-700 text-white p-3 rounded-full shadow-lg transition-all duration-200 hover:scale-110"
        aria-label="Performance Monitor"
      >
        <Activity className="w-6 h-6" />
        {!isOpen && (
          <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full animate-pulse" />
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[9998] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#1a1a2e] text-gray-200 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col border border-purple-500/20">
            <div className="flex items-center justify-between p-4 border-b border-gray-700/50 bg-[#16213e]">
              <div className="flex items-center gap-3">
                <Activity className="w-5 h-5 text-purple-400" />
                <h2 className="text-lg font-bold text-white">Performance Monitor</h2>
                <span className="text-xs text-gray-400 bg-gray-700/50 px-2 py-1 rounded-full">
                  Dev Mode
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="p-1 hover:bg-gray-700/50 rounded transition-colors"
                >
                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1 hover:bg-gray-700/50 rounded transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {isExpanded && (
              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#0f0f1a]">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-[#1a1a2e] rounded-lg p-3 border border-gray-700/30">
                    <div className="text-xs text-gray-400">Total Requests</div>
                    <div className="text-lg font-bold text-white">{totalRequests}</div>
                  </div>
                  <div className="bg-[#1a1a2e] rounded-lg p-3 border border-gray-700/30">
                    <div className="text-xs text-gray-400">Total Size</div>
                    <div className="text-lg font-bold text-white">{formatBytes(totalSize)}</div>
                  </div>
                  <div className="bg-[#1a1a2e] rounded-lg p-3 border border-gray-700/30">
                    <div className="text-xs text-gray-400">SVG Icons</div>
                    <div className="text-lg font-bold text-purple-400">{iconCount}</div>
                    <div className="text-[10px] text-gray-500">~{(iconCount / 100 * 10).toFixed(1)} KB estimated</div>
                  </div>
                  <div className="bg-[#1a1a2e] rounded-lg p-3 border border-gray-700/30">
                    <div className="text-xs text-gray-400">Fonts</div>
                    <div className="text-lg font-bold text-white">{fonts.length}</div>
                  </div>
                </div>

                <div className="bg-[#1a1a2e] rounded-lg p-3 border border-gray-700/30">
                  <h3 className="text-sm font-semibold text-gray-300 mb-2">Web Vitals</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: 'LCP', value: webVitals.LCP, threshold: 2500, unit: 'ms' },
                      { label: 'FCP', value: webVitals.FCP, threshold: 1800, unit: 'ms' },
                      { label: 'CLS', value: webVitals.CLS, threshold: 100, unit: '' },
                      { label: 'INP', value: webVitals.INP, threshold: 200, unit: 'ms' },
                    ].map(({ label, value, threshold, unit }) => {
                      const isGood = value === null || value <= threshold;
                      return (
                        <div key={label} className="flex items-center gap-2">
                          <span className="text-xs text-gray-400 w-8">{label}</span>
                          <span
                            className={`font-mono text-sm font-bold ${
                              isGood ? 'text-green-400' : 'text-red-400'
                            }`}
                          >
                            {value !== null ? `${value}${unit}` : '—'}
                          </span>
                          {!isGood && <AlertCircle className="w-3 h-3 text-red-400" />}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-[#1a1a2e] rounded-lg p-3 border border-gray-700/30">
                  <h3 className="text-sm font-semibold text-gray-300 mb-2">
                    Largest JS Chunks ({resources.length} total)
                  </h3>
                  {resources.length === 0 ? (
                    <div className="text-xs text-gray-500">No chunks detected yet. Reload the page.</div>
                  ) : (
                    <div className="space-y-1 max-h-48 overflow-y-auto">
                      {resources
                        .sort((a, b) => (b.transferSize || b.decodedBodySize || 0) - (a.transferSize || a.decodedBodySize || 0))
                        .slice(0, 10)
                        .map((chunk, index) => {
                          const size = chunk.transferSize || chunk.decodedBodySize || 0;
                          const fileName = chunk.name.split('/').pop() || chunk.name;
                          return (
                            <div key={index} className="flex items-center justify-between text-xs py-1 border-b border-gray-700/20">
                              <span className="text-gray-300 truncate max-w-[60%] font-mono">
                                {fileName}
                              </span>
                              <span className="text-purple-300 font-mono font-bold">
                                {formatKB(size)}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>

                <div className="bg-[#1a1a2e] rounded-lg p-3 border border-gray-700/30">
                  <h3 className="text-sm font-semibold text-gray-300 mb-2">
                    Fonts Loaded ({fonts.length})
                  </h3>
                  {fonts.length === 0 ? (
                    <div className="text-xs text-gray-500">No fonts detected.</div>
                  ) : (
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {fonts.map((font, index) => {
                        const size = font.transferSize || font.decodedBodySize || 0;
                        const fileName = font.name.split('/').pop() || font.name;
                        return (
                          <div key={index} className="flex items-center justify-between text-xs py-1 border-b border-gray-700/20">
                            <span className="text-gray-300 truncate max-w-[60%] font-mono">
                              {fileName}
                            </span>
                            <span className="text-blue-300 font-mono font-bold">
                              {formatKB(size)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-lg p-3">
                  <h4 className="text-xs font-semibold text-yellow-400 mb-1">Quick Tips</h4>
                  <ul className="text-xs text-gray-400 space-y-1">
                    <li>• <span className="text-purple-300">{iconCount}</span> SVG icons detected. Consider using individual imports instead of barrel imports.</li>
                    <li>• Largest chunk: {resources.length > 0 ? formatKB(Math.max(...resources.map(r => r.transferSize || r.decodedBodySize || 0))) : 'N/A'}</li>
                    <li>• {fonts.length} font(s) loaded. Each font adds to network delay.</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default PerformanceMonitor;
