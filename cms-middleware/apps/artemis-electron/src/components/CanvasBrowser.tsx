/**
 * CanvasBrowser Component
 * Phase 12: Universal Canvas & DOM Interceptor
 * 
 * A live browser-in-browser that can load any URL via proxy
 * and allow real-time DOM manipulation
 */

import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { Globe, RefreshCw, ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react';

interface DOMNode {
  id: string;
  tag: string;
  classes: string[];
  attributes: Record<string, string>;
  text: string;
  bounds: DOMRect;
  visible: boolean;
  children: DOMNode[];
}

interface CanvasBrowserProps {
  onDOMTreeUpdate?: (tree: DOMNode) => void;
  onElementSelected?: (element: any) => void;
  onElementHovered?: (element: any) => void;
}

const CanvasBrowser = forwardRef(({ 
  onDOMTreeUpdate, 
  onElementSelected,
  onElementHovered 
}: CanvasBrowserProps, ref) => {
  const [url, setUrl] = useState('');
  const [currentURL, setCurrentURL] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageTitle, setPageTitle] = useState('');
  
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Handle URL submission
  const handleNavigate = () => {
    if (!url) return;

    setLoading(true);
    setError(null);

    // Ensure URL has protocol
    let targetURL = url;
    if (!targetURL.startsWith('http://') && !targetURL.startsWith('https://')) {
      targetURL = 'https://' + targetURL;
    }

    // Set iframe source to our proxy (using relative path to use Vite proxy)
    // Pass current origin to allow dynamic postMessage validation
    // const origin = window.location.origin;
    // const proxyURL = `/api/proxy?url=${encodeURIComponent(targetURL)}&parentOrigin=${encodeURIComponent(origin)}`;
    
    // Always set current URL to trigger re-render and show iframe
    setCurrentURL(targetURL);
    
    // We don't rely on imperative src assignment anymore because iframe might not be mounted
  };
  
  // Helper to generate Proxy URL
  const getProxyURL = (target: string) => {
    if (!target) return '';
    const origin = window.location.origin;
    return `/api/proxy?url=${encodeURIComponent(target)}&parentOrigin=${encodeURIComponent(origin)}`;
  };

  // Handle messages from iframe (interceptor script)
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // LOG EVERYTHING for debugging
      console.log('PostMessage received:', event.data, 'Origin:', event.origin);

      // Only accept messages from our iframe
      if (event.source !== iframeRef.current?.contentWindow) {
        // console.warn('Message ignored: Source mismatch'); // Frequent for extensions, ignore
        return;
      }
      
      const { source, type, data } = event.data;
      
      if (source !== 'artemis-interceptor') return;

      console.log('📨 Artemis Interceptor Message:', type, data);

      switch (type) {
        case 'page-loaded':
          setLoading(false);
          setPageTitle(data.title || 'Untitled');
          console.log('✅ Page loaded:', data.url);
          break;

        case 'dom-tree':
        case 'dom-tree-updated':
          if (onDOMTreeUpdate) {
            onDOMTreeUpdate(data);
          }
          break;

        case 'element-selected':
          if (onElementSelected) {
            onElementSelected(data);
          }
          break;

        case 'element-hovered':
          if (onElementHovered) {
            onElementHovered(data);
          }
          break;

        case 'element-updated':
          console.log('Element updated:', data);
          break;

        default:
          console.log('Unknown message type:', type);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onDOMTreeUpdate, onElementSelected, onElementHovered]);

  // Send command to iframe
  const sendCommand = (type: string, data?: any) => {
    if (!iframeRef.current?.contentWindow) {
      console.error('❌ Cannot send command: iframe not ready');
      return;
    }

    const message = {
      source: 'artemis-admin',
      type,
      data,
      timestamp: Date.now()
    };
    
    console.log('📤 Sending to iframe:', message);
    
    iframeRef.current.contentWindow.postMessage(message, '*');
  };

  // Request DOM tree
  const requestDOMTree = () => {
    sendCommand('request-dom-tree');
  };

  // Select element in iframe
  const selectElement = (elementId: string) => {
    sendCommand('select-element', { id: elementId });
  };

  // Update element style
  const updateElementStyle = (elementId: string, styles: Record<string, string>) => {
    console.log('📤 Sending update-element-style command:', elementId, styles);
    sendCommand('update-element-style', { id: elementId, styles });
  };

  // Expose methods via useImperativeHandle (for parent component)
  useImperativeHandle(ref, () => ({
    sendCommand,
    selectElement,
    updateElementStyle,
    requestDOMTree
  }));

  return (
    <div ref={containerRef} className="h-full flex flex-col bg-gray-900">
      {/* URL Bar */}
      <div className="h-14 bg-gray-800 border-b border-gray-700 flex items-center gap-2 px-4">
        {/* Navigation Buttons */}
        <button
          disabled
          className="p-2 rounded hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title="Back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          disabled
          className="p-2 rounded hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title="Forward"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          onClick={() => {
            if (currentURL) {
              setUrl(currentURL);
              handleNavigate();
            }
          }}
          disabled={!currentURL}
          className="p-2 rounded hover:bg-gray-700 disabled:opacity-30 transition-colors"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>

        {/* URL Input */}
        <div className="flex-1 flex items-center gap-2 bg-gray-900 rounded px-3 py-2">
          <Globe className="w-4 h-4 text-gray-500" />
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleNavigate()}
            placeholder="Enter URL (e.g., google.com)"
            className="flex-1 bg-transparent outline-none text-sm text-gray-200 placeholder-gray-500"
          />
        </div>

        {/* Go Button */}
        <button
          onClick={handleNavigate}
          disabled={!url || loading}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded text-sm font-medium transition-colors"
        >
          Go
        </button>

        {/* Open in New Tab */}
        {currentURL && (
          <button
            onClick={() => window.open(currentURL, '_blank')}
            className="p-2 rounded hover:bg-gray-700 transition-colors"
            title="Open in new tab"
          >
            <ExternalLink className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Page Info Bar */}
      {currentURL && (
        <div className="h-8 bg-gray-850 border-b border-gray-700 flex items-center justify-between px-4 text-xs text-gray-400">
          <span>{pageTitle}</span>
          <span className="text-gray-600">{currentURL}</span>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="bg-red-900/20 border-b border-red-800 px-4 py-2 text-sm text-red-400">
          ❌ {error}
        </div>
      )}

      {/* Canvas/Iframe */}
      <div className="flex-1 relative overflow-hidden bg-white">
        {!currentURL ? (
          <div className="h-full flex items-center justify-center text-gray-500">
            <div className="text-center">
              <Globe className="w-16 h-16 mx-auto mb-4 opacity-20" />
              <p className="text-lg font-medium mb-2">Enter a URL to start</p>
              <p className="text-sm">Try: google.com, github.com, or any website</p>
            </div>
          </div>
        ) : (
          <iframe
            ref={iframeRef}
            src={getProxyURL(currentURL)}
            className="w-full h-full border-0"
            sandbox="allow-forms allow-modals allow-popups allow-presentation allow-scripts allow-same-origin"
            onLoad={() => {
              setLoading(false);
              console.log('🎯 Iframe loaded');
            }}
            onError={(e) => {
              setLoading(false);
              setError('Failed to load page');
              console.error('Iframe error:', e);
            }}
          />
        )}

        {/* Loading Overlay */}
        {loading && (
          <div className="absolute inset-0 bg-gray-900/50 flex items-center justify-center">
            <div className="text-center text-white">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2" />
              <p>Loading page...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

CanvasBrowser.displayName = 'CanvasBrowser';

export default CanvasBrowser;
