/**
 * @fileoverview Artemis HMR Client Component for Next.js
 * @module components/ArtemisHMRClient
 * 
 * Drop this into your Next.js app for real-time component updates
 */

'use client';

import { useEffect, useState } from 'react';

interface HMREvent {
  type: 'COMPONENT_UPDATED' | 'REGISTRY_UPDATED' | 'BATCH_UPDATED' | 'COMPONENT_DELETED';
  payload: any;
  timestamp: string;
}

export function ArtemisHMRClient({ 
  wsUrl = 'ws://localhost:3100/ws/hmr',
  enableAutoReload = false,
  onUpdate 
}: {
  wsUrl?: string;
  enableAutoReload?: boolean;
  onUpdate?: (event: HMREvent) => void;
}) {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [lastUpdate, setLastUpdate] = useState<HMREvent | null>(null);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimeout: NodeJS.Timeout;

    const connect = () => {
      try {
        ws = new WebSocket(wsUrl);

        ws.onopen = () => {
          console.log('[Artemis HMR] Connected');
          setStatus('connected');
        };

        ws.onmessage = (event) => {
          try {
            const data: HMREvent = JSON.parse(event.data);
            setLastUpdate(data);

            console.log('[Artemis HMR] Update received:', data);

            // Call custom handler
            if (onUpdate) {
              onUpdate(data);
            }

            // Auto-reload if enabled
            if (enableAutoReload && data.type === 'COMPONENT_UPDATED') {
              console.log('[Artemis HMR] Triggering reload...');
              window.location.reload();
            }
          } catch (error) {
            console.error('[Artemis HMR] Failed to parse message:', error);
          }
        };

        ws.onerror = (error) => {
          console.error('[Artemis HMR] Error:', error);
        };

        ws.onclose = () => {
          console.log('[Artemis HMR] Disconnected');
          setStatus('disconnected');

          // Attempt reconnect after 5 seconds
          reconnectTimeout = setTimeout(() => {
            console.log('[Artemis HMR] Reconnecting...');
            connect();
          }, 5000);
        };
      } catch (error) {
        console.error('[Artemis HMR] Connection failed:', error);
        setStatus('disconnected');
      }
    };

    connect();

    // Cleanup
    return () => {
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
      if (ws) {
        ws.close();
      }
    };
  }, [wsUrl, enableAutoReload, onUpdate]);

  // Development mode only - show status indicator
  if (process.env.NODE_ENV === 'development') {
    return (
      <div 
        style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          padding: '8px 12px',
          background: status === 'connected' ? '#10b981' : status === 'connecting' ? '#f59e0b' : '#ef4444',
          color: 'white',
          borderRadius: '8px',
          fontSize: '12px',
          fontFamily: 'monospace',
          zIndex: 9999,
          boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}
      >
        <div 
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: 'white',
            animation: status === 'connecting' ? 'pulse 1.5s infinite' : 'none'
          }}
        />
        <span>
          Artemis HMR: {status}
        </span>
        {lastUpdate && (
          <span style={{ marginLeft: '8px', opacity: 0.8 }}>
            {lastUpdate.type}
          </span>
        )}
      </div>
    );
  }

  return null;
}

// Usage in Next.js app/layout.tsx:
// 
// import { ArtemisHMRClient } from '@/components/ArtemisHMRClient';
// 
// export default function RootLayout({ children }) {
//   return (
//     <html>
//       <body>
//         {children}
//         <ArtemisHMRClient enableAutoReload />
//       </body>
//     </html>
//   );
// }
