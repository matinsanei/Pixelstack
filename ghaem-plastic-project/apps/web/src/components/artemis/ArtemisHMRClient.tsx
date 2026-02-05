/**
 * @fileoverview Artemis HMR Client Component for Next.js with Fast Refresh
 * @module components/ArtemisHMRClient
 * 
 * Drop this into your Next.js app for real-time component updates WITHOUT full page reload
 * Uses Next.js Fast Refresh and selective revalidation for seamless UX
 */

'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface HMREventPayload {
  componentName?: string;
  versionHash?: string;
  [key: string]: unknown;
}

interface HMREvent {
  type: 'COMPONENT_UPDATED' | 'REGISTRY_UPDATED' | 'BATCH_UPDATED' | 'COMPONENT_DELETED' | 'PONG';
  payload: HMREventPayload;
  timestamp: string;
}

export function ArtemisHMRClient({ 
  wsUrl = 'ws://localhost:3100/ws/hmr',
  enableFastRefresh = true,
  enableFullReload = false,
  onUpdate 
}: {
  wsUrl?: string;
  enableFastRefresh?: boolean;
  enableFullReload?: boolean;
  onUpdate?: (event: HMREvent) => void;
}) {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [lastUpdate, setLastUpdate] = useState<HMREvent | null>(null);
  const router = useRouter();

  /**
   * Trigger Fast Refresh without full page reload
   * Uses Next.js router.refresh() to revalidate current page data
   */
  const triggerFastRefresh = useCallback((event: HMREvent) => {
    console.log('[Artemis HMR] Triggering Fast Refresh for:', event.payload.componentName);

    try {
      // Method 1: Next.js router.refresh() - revalidates server components
      router.refresh();

      // Method 2: Broadcast custom event for client components
      window.dispatchEvent(new CustomEvent('artemis:component-updated', {
        detail: {
          componentName: event.payload.componentName,
          versionHash: event.payload.versionHash,
          timestamp: event.timestamp
        }
      }));

      // Method 3: Update localStorage cache bust
      const cacheBuster = Date.now();
      localStorage.setItem('artemis-cache-bust', cacheBuster.toString());

      console.log('[Artemis HMR] ✅ Fast Refresh triggered - No page reload needed!');
    } catch (error) {
      console.error('[Artemis HMR] Fast Refresh failed:', error);
      
      // Fallback to full reload if Fast Refresh fails
      if (enableFullReload) {
        console.log('[Artemis HMR] Fallback: Full page reload');
        window.location.reload();
      }
    }
  }, [router, enableFullReload]);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimeout: NodeJS.Timeout;
    let heartbeatInterval: NodeJS.Timeout;

    const connect = () => {
      try {
        ws = new WebSocket(wsUrl);

        ws.onopen = () => {
          console.log('[Artemis HMR] Connected to server');
          setStatus('connected');

          // Send heartbeat every 30 seconds to keep connection alive
          heartbeatInterval = setInterval(() => {
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'PING' }));
            }
          }, 30000);
        };

        ws.onmessage = (event) => {
          try {
            const data: HMREvent = JSON.parse(event.data);
            
            // Ignore heartbeat responses
            if (data.type === 'PONG') return;

            setLastUpdate(data);
            console.log('[Artemis HMR] Update received:', data.type, data.payload);

            // Call custom handler first
            if (onUpdate) {
              onUpdate(data);
            }

            // Handle different event types
            switch (data.type) {
              case 'COMPONENT_UPDATED':
                if (enableFastRefresh) {
                  triggerFastRefresh(data);
                } else if (enableFullReload) {
                  window.location.reload();
                }
                break;

              case 'REGISTRY_UPDATED':
                // Registry updates don't need immediate UI refresh
                console.log('[Artemis HMR] Registry updated, no action needed');
                break;

              case 'BATCH_UPDATED':
                // Multiple components updated, trigger single refresh
                if (enableFastRefresh) {
                  triggerFastRefresh(data);
                }
                break;

              case 'COMPONENT_DELETED':
                console.warn('[Artemis HMR] Component deleted:', data.payload.componentName);
                // Optionally trigger refresh to remove deleted component
                if (enableFastRefresh) {
                  router.refresh();
                }
                break;

              default:
                console.log('[Artemis HMR] Unknown event type:', data.type);
            }
          } catch (error) {
            console.error('[Artemis HMR] Failed to parse message:', error);
          }
        };

        ws.onerror = (error) => {
          console.error('[Artemis HMR] WebSocket error:', error);
        };

        ws.onclose = () => {
          console.log('[Artemis HMR] Connection closed');
          setStatus('disconnected');

          // Clear heartbeat interval
          if (heartbeatInterval) {
            clearInterval(heartbeatInterval);
          }

          // Attempt reconnect after 5 seconds
          reconnectTimeout = setTimeout(() => {
            console.log('[Artemis HMR] Attempting reconnect...');
            setStatus('connecting');
            connect();
          }, 5000);
        };
      } catch (error) {
        console.error('[Artemis HMR] Connection failed:', error);
        setStatus('disconnected');

        // Retry connection after 5 seconds
        reconnectTimeout = setTimeout(() => {
          setStatus('connecting');
          connect();
        }, 5000);
      }
    };

    connect();

    // Cleanup on unmount
    return () => {
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
      if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
      }
      if (ws) {
        ws.close();
      }
    };
  }, [wsUrl, enableFastRefresh, enableFullReload, onUpdate, triggerFastRefresh, router]);

  // Development mode only - show status indicator
  if (process.env.NODE_ENV === 'development') {
    return (
      <>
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
            gap: '8px',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
          onClick={() => {
            if (status === 'disconnected') {
              window.location.reload();
            }
          }}
          title={status === 'disconnected' ? 'Click to reload' : ''}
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
            <span style={{ marginLeft: '8px', opacity: 0.8, fontSize: '10px' }}>
              {lastUpdate.payload?.componentName || lastUpdate.type}
            </span>
          )}
        </div>

        <style jsx>{`
          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
          }
        `}</style>
      </>
    );
  }

  return null;
}

/**
 * Hook for components to react to HMR updates
 * Usage:
 * 
 * const { lastUpdate, refresh } = useArtemisHMR('HeroCampaign');
 * 
 * useEffect(() => {
 *   if (lastUpdate?.componentName === 'HeroCampaign') {
 *     // Component updated, optionally refetch data
 *   }
 * }, [lastUpdate]);
 */
interface ArtemisUpdateDetail {
  componentName: string;
  versionHash: string;
  timestamp: string;
}

export function useArtemisHMR(componentName?: string) {
  const [lastUpdate, setLastUpdate] = useState<ArtemisUpdateDetail | null>(null);
  const router = useRouter();

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<ArtemisUpdateDetail>).detail;
      
      // Filter by component name if provided
      if (componentName && detail.componentName !== componentName) {
        return;
      }

      setLastUpdate(detail);
    };

    window.addEventListener('artemis:component-updated', handler);

    return () => {
      window.removeEventListener('artemis:component-updated', handler);
    };
  }, [componentName]);

  const refresh = useCallback(() => {
    router.refresh();
  }, [router]);

  return { lastUpdate, refresh };
}

// Usage in Next.js app/layout.tsx:
// 
// import { ArtemisHMRClient } from '@/components/artemis/ArtemisHMRClient';
// 
// export default function RootLayout({ children }) {
//   return (
//     <html>
//       <body>
//         {children}
//         <ArtemisHMRClient enableFastRefresh={true} />
//       </body>
//     </html>
//   );
// }

//         {children}
//         <ArtemisHMRClient enableAutoReload />
//       </body>
//     </html>
//   );
// }
