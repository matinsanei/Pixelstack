import React, { useEffect, useRef, useState } from 'react';

interface LogLine {
  containerName: string;
  timestamp: string;
  message: string;
  type: 'stdout' | 'stderr' | 'error' | 'info' | 'warning';
}

interface Props {
  containerName: string;
}

export const RealTimeLogs: React.FC<Props> = ({ containerName }) => {
  const [lines, setLines] = useState<LogLine[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [lineCount, setLineCount] = useState(0);
  const [debugInfo, setDebugInfo] = useState<string>('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const evtRef = useRef<EventSource | null>(null);

  useEffect(() => {
    // Close prior connection
    if (evtRef.current) {
      evtRef.current.close();
      evtRef.current = null;
    }
    setLines([]);
    setConnected(false);
    setError(null);
    setLineCount(0);

    // When behind nginx at /, API is available at /api/docker
    const base = window.location.origin;
    const url = `${base}/api/docker/logs/${encodeURIComponent(containerName)}/stream`;

    console.log(`Connecting to EventSource: ${url}`);
    
    const es = new EventSource(url);
    evtRef.current = es;

    let retryCount = 0;
    const maxRetries = 3;

    es.onopen = () => {
      console.log(`EventSource connected to ${containerName}`);
      setConnected(true);
      setError(null);
      setDebugInfo('Connection opened');
      retryCount = 0;
    };

    es.onerror = (event) => {
      console.error(`EventSource error for ${containerName}:`, event);
      console.error(`EventSource readyState: ${es.readyState}`);
      console.error(`EventSource URL: ${url}`);
      
      setConnected(false);
      setDebugInfo(`Error: ${event.type}, ReadyState: ${es.readyState}`);
      
      if (retryCount < maxRetries) {
        retryCount++;
        setError(`Connection lost (${event.type}). Retrying... (${retryCount}/${maxRetries})`);
        
        // Add a small delay before retry
        setTimeout(() => {
          if (retryCount <= maxRetries) {
            console.log(`Retrying connection for ${containerName} in 2 seconds...`);
          }
        }, 2000);
      } else {
        setError('Connection failed after multiple attempts. Please refresh or try a different container.');
        es.close();
      }
    };

    es.onmessage = (e) => {
      if (isPaused) return;
      
      console.log(`[${containerName}] Received message:`, e.data);
      setDebugInfo(`Last message: ${new Date().toLocaleTimeString()}`);
      
      try {
        const payload: LogLine = JSON.parse(e.data);
        console.log(`[${containerName}] Parsed payload:`, payload);
        
        setLines((prev) => {
          const next = [...prev, payload];
          // Keep last 1000 lines to cap memory
          if (next.length > 1000) next.splice(0, next.length - 1000);
          return next;
        });
        setLineCount(c => c + 1);
      } catch (err) {
        console.error(`Parse error for ${containerName}:`, err, 'Data:', e.data);
        setDebugInfo(`Parse error: ${err}`);
        // Add the raw message as an error log line
        const errorLine: LogLine = {
          containerName,
          timestamp: new Date().toISOString(),
          message: `Parse error: ${e.data}`,
          type: 'error'
        };
        setLines((prev) => [...prev, errorLine]);
        setLineCount(c => c + 1);
      }
    };

    return () => {
      es.close();
    };
  }, [containerName, isPaused]);

  useEffect(() => {
    if (!isPaused) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [lines.length, isPaused]);

  const clearLogs = () => {
    setLines([]);
    setLineCount(0);
  };

  const getTypeIcon = (type: LogLine['type']) => {
    switch (type) {
      case 'stderr': return '⚠️';
      case 'error': return '❌';
      case 'info': return 'ℹ️';
      case 'warning': return '⚠️';
      default: return '📝';
    }
  };

  const getTypeColor = (type: LogLine['type']) => {
    switch (type) {
      case 'stderr': return 'text-orange-300';
      case 'error': return 'text-red-300';
      case 'info': return 'text-blue-300';
      case 'warning': return 'text-yellow-300';
      default: return 'text-gray-200';
    }
  };

  return (
    <div className="flex flex-col h-full bg-black rounded-lg border border-gray-700 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`}></div>
            <span className="text-xs text-gray-400 font-medium">
              {connected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <span className="text-xs text-gray-500">|</span>
          <span className="text-xs text-gray-400">
            Lines: <span className="text-white font-mono">{lineCount}</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPaused(!isPaused)}
            className={`px-2 py-1 text-xs rounded ${isPaused ? 'bg-yellow-600 text-white' : 'bg-gray-600 text-gray-300'} hover:opacity-80 transition-opacity`}
          >
            {isPaused ? '▶️ Resume' : '⏸️ Pause'}
          </button>
          <button
            onClick={clearLogs}
            className="px-2 py-1 text-xs rounded bg-gray-600 text-gray-300 hover:bg-gray-500 transition-colors"
          >
            🗑️ Clear
          </button>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="px-4 py-2 bg-red-900/30 border-b border-red-700 text-red-300 text-xs">
          {error}
        </div>
      )}

      {/* Logs Area */}
      <div className="flex-1 overflow-y-auto p-3 font-mono text-xs leading-relaxed">
        {lines.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-500 text-sm">
            <div className="text-center">
              <div className="text-2xl mb-2">📋</div>
              <div>Waiting for logs from {containerName}...</div>
              <div className="text-xs mt-1 text-gray-600">
                {connected ? 'Connected and ready' : 'Connecting...'}
              </div>
              {debugInfo && (
                <div className="text-xs mt-2 text-yellow-600 bg-yellow-900/20 p-2 rounded">
                  Debug: {debugInfo}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {lines.map((l, idx) => (
              <div key={idx} className={`mb-1 ${getTypeColor(l.type)} break-all`}>
                <div className="flex gap-2 items-start">
                  <span className="text-gray-500 flex-shrink-0 text-xs">
                    {new Date(l.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="flex-shrink-0 text-xs">{getTypeIcon(l.type)}</span>
                  <span className="flex-1 min-w-0 break-words whitespace-pre-wrap">
                    {l.message}
                  </span>
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2 bg-gray-800 border-t border-gray-700 text-xs text-gray-500">
        <div className="flex items-center justify-between">
          <span>Container: {containerName}</span>
          <span className="hidden sm:block">Scroll to see history • Use controls above to manage</span>
        </div>
      </div>
    </div>
  );
};