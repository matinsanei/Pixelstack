/**
 * usePluginWebSocket Hook
 * 
 * WebSocket hook for real-time plugin updates from Artemis API
 * Listens for PLUGIN_ADDED, PLUGIN_CHANGED, PLUGIN_DELETED events
 * 
 * Usage:
 * const { connected, plugins, error } = usePluginWebSocket();
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';

const WEBSOCKET_URL = import.meta.env.VITE_WEBSOCKET_URL || 'http://localhost:3100';

export const usePluginWebSocket = (options = {}) => {
  const {
    autoConnect = true,
    onPluginAdded = null,
    onPluginChanged = null,
    onPluginDeleted = null,
    onError = null
  } = options;

  const [connected, setConnected] = useState(false);
  const [plugins, setPlugins] = useState([]);
  const [error, setError] = useState(null);
  const [lastEvent, setLastEvent] = useState(null);
  const socketRef = useRef(null);

  // Refs for callbacks to prevent re-connection loops when parent re-renders
  const callbacksRef = useRef({
    onPluginAdded,
    onPluginChanged,
    onPluginDeleted,
    onError
  });

  // Update refs when options change
  useEffect(() => {
    callbacksRef.current = {
      onPluginAdded,
      onPluginChanged,
      onPluginDeleted,
      onError
    };
  }, [onPluginAdded, onPluginChanged, onPluginDeleted, onError]);

  // Connect to WebSocket
  const connect = useCallback(() => {
    if (socketRef.current?.connected) {
      console.log('WebSocket already connected');
      return;
    }

    console.log('Connecting to WebSocket:', WEBSOCKET_URL);
    
    const socket = io(WEBSOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 10000
    });

    // Connection events
    socket.on('connect', () => {
      console.log('✅ WebSocket connected:', socket.id);
      setConnected(true);
      setError(null);
    });

    socket.on('disconnect', (reason) => {
      console.log('❌ WebSocket disconnected:', reason);
      setConnected(false);
    });

    socket.on('connect_error', (err) => {
      console.error('WebSocket connection error:', err);
      setError(`Connection failed: ${err.message}`);
      // Use ref for error callback
      if (callbacksRef.current.onError) callbacksRef.current.onError(err);
    });

    // Plugin events
    socket.on('plugin-event', (event) => {
      console.log('🔌 Plugin event received:', event);
      setLastEvent(event);

      const { type, plugin } = event;

      switch (type) {
        case 'PLUGIN_ADDED':
          setPlugins((prev) => {
            // Avoid duplicates
            const exists = prev.find(p => p.id === plugin.id);
            if (exists) return prev;
            return [...prev, plugin];
          });
          if (callbacksRef.current.onPluginAdded) callbacksRef.current.onPluginAdded(plugin);
          break;

        case 'PLUGIN_CHANGED':
          setPlugins((prev) =>
            prev.map(p => p.id === plugin.id ? { ...p, ...plugin } : p)
          );
          if (callbacksRef.current.onPluginChanged) callbacksRef.current.onPluginChanged(plugin);
          break;

        case 'PLUGIN_DELETED':
          setPlugins((prev) =>
            prev.filter(p => p.id !== plugin.id)
          );
          if (callbacksRef.current.onPluginDeleted) callbacksRef.current.onPluginDeleted(plugin);
          break;

        default:
          console.warn('Unknown plugin event type:', type);
      }
    });

    socketRef.current = socket;
  }, []); // Empty dependencies ensures connection stable across renders

  // Disconnect from WebSocket
  const disconnect = useCallback(() => {
    if (socketRef.current) {
      console.log('Disconnecting WebSocket...');
      socketRef.current.disconnect();
      socketRef.current = null;
      setConnected(false);
    }
  }, []);

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, connect, disconnect]);

  return {
    connected,
    plugins,
    error,
    lastEvent,
    connect,
    disconnect,
    socket: socketRef.current
  };
};

export default usePluginWebSocket;
