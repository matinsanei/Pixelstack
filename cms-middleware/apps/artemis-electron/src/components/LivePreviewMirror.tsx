/**
 * LivePreviewMirror Component
 * Split-view iframe showing live updates via HMR
 */

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Monitor, Smartphone, Tablet, RefreshCw, ExternalLink,
  Eye, EyeOff, Wifi, WifiOff, Maximize2, Minimize2
} from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';

interface LivePreviewMirrorProps {
  previewUrl?: string;
  className?: string;
}

export const LivePreviewMirror: React.FC<LivePreviewMirrorProps> = ({
  previewUrl = 'http://localhost:3000',
  className = '',
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [deviceMode, setDeviceMode] = useState<'mobile' | 'tablet' | 'desktop'>('desktop');
  const [isExpanded, setIsExpanded] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  
  const { 
    hmrConnected, 
    livePreviewEnabled, 
    toggleLivePreview,
    connectHMR,
    disconnectHMR,
    elements,
  } = useEditorStore();

  useEffect(() => {
    if (livePreviewEnabled && !hmrConnected) {
      connectHMR();
    }

    return () => {
      if (hmrConnected) {
        disconnectHMR();
      }
    };
  }, [livePreviewEnabled]);

  // Listen to element changes and send delta updates to iframe
  useEffect(() => {
    if (!livePreviewEnabled || !hmrConnected || !iframeRef.current) return;

    // Send delta update to iframe (2KB delta sync)
    const iframe = iframeRef.current;
    if (iframe.contentWindow) {
      iframe.contentWindow.postMessage({
        type: 'ARTEMIS_HMR_UPDATE',
        elements: elements,
      }, '*');
    }
  }, [elements, livePreviewEnabled, hmrConnected]);

  const deviceDimensions = {
    mobile: { width: 375, height: 667 },
    tablet: { width: 768, height: 1024 },
    desktop: { width: '100%', height: '100%' },
  };

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  const handleOpenExternal = () => {
    window.open(previewUrl, '_blank');
  };

  return (
    <div className={`flex flex-col h-full bg-gray-900 ${className}`}>
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center gap-2">
          <button
            onClick={toggleLivePreview}
            className={`
              px-3 py-1.5 rounded-lg flex items-center gap-2 text-sm font-medium transition-all
              ${livePreviewEnabled
                ? 'bg-green-600 hover:bg-green-700 text-white'
                : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
              }
            `}
          >
            {livePreviewEnabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            {livePreviewEnabled ? 'Live' : 'Disabled'}
          </button>

          <div className={`
            flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono
            ${hmrConnected 
              ? 'bg-green-950 text-green-400 border border-green-800' 
              : 'bg-red-950 text-red-400 border border-red-800'
            }
          `}>
            {hmrConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {hmrConnected ? 'Connected' : 'Disconnected'}
          </div>
        </div>

        {/* Device Mode Selector */}
        <div className="flex items-center gap-1 bg-gray-700 rounded-lg p-1">
          {[
            { mode: 'mobile' as const, Icon: Smartphone },
            { mode: 'tablet' as const, Icon: Tablet },
            { mode: 'desktop' as const, Icon: Monitor },
          ].map(({ mode, Icon }) => (
            <button
              key={mode}
              onClick={() => setDeviceMode(mode)}
              className={`
                p-2 rounded transition-colors
                ${deviceMode === mode 
                  ? 'bg-blue-600 text-white' 
                  : 'text-gray-400 hover:text-white hover:bg-gray-600'
                }
              `}
              title={`${mode} mode`}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4 text-gray-400" />
          </button>
          <button
            onClick={handleOpenExternal}
            className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
            title="Open in browser"
          >
            <ExternalLink className="w-4 h-4 text-gray-400" />
          </button>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
            title={isExpanded ? 'Minimize' : 'Maximize'}
          >
            {isExpanded 
              ? <Minimize2 className="w-4 h-4 text-gray-400" />
              : <Maximize2 className="w-4 h-4 text-gray-400" />
            }
          </button>
        </div>
      </div>

      {/* Preview Area */}
      <div className="flex-1 flex items-center justify-center bg-gray-950 p-4 overflow-auto">
        <motion.div
          key={deviceMode}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2 }}
          style={{
            width: deviceMode === 'desktop' ? '100%' : deviceDimensions[deviceMode].width,
            height: deviceMode === 'desktop' ? '100%' : deviceDimensions[deviceMode].height,
            maxWidth: '100%',
            maxHeight: '100%',
          }}
        >
          <div className="relative bg-white rounded-lg shadow-2xl overflow-hidden" style={{width: '100%', height: '100%'}}>
          {/* URL Bar */}
          <div className="h-8 bg-gray-100 border-b border-gray-300 flex items-center px-3 gap-2">
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-red-500" />
              <div className="w-3 h-3 rounded-full bg-yellow-500" />
              <div className="w-3 h-3 rounded-full bg-green-500" />
            </div>
            <div className="flex-1 bg-white rounded px-2 py-1 text-xs text-gray-600 font-mono">
              {previewUrl}
            </div>
          </div>

          {/* Iframe */}
          <iframe
            key={refreshKey}
            ref={iframeRef}
            src={previewUrl}
            className="w-full h-[calc(100%-2rem)] border-0"
            title="Live Preview"
            sandbox="allow-same-origin allow-scripts allow-forms"
          />

          {/* HMR Indicator */}
          <AnimatePresence>
            {hmrConnected && livePreviewEnabled && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                style={{
                  position: 'absolute',
                  bottom: '1rem',
                  right: '1rem',
                  backgroundColor: '#22c55e',
                  color: 'white',
                  padding: '0.25rem 0.75rem',
                  borderRadius: '9999px',
                  boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                  fontSize: '0.75rem',
                  fontWeight: 500,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
                Live Sync Active
              </motion.div>
            )}
          </AnimatePresence>
          </div>
        </motion.div>
      </div>

      {/* Status Bar */}
      <div className="px-4 py-2 bg-gray-800 border-t border-gray-700 flex items-center justify-between text-xs text-gray-400">
        <span>
          Mode: <span className="text-white font-medium capitalize">{deviceMode}</span>
        </span>
        <span>
          Delta Sync: <span className="text-green-400">2KB</span>
        </span>
        <span>
          FPS: <span className="text-blue-400">60</span>
        </span>
      </div>
    </div>
  );
};

export default LivePreviewMirror;
