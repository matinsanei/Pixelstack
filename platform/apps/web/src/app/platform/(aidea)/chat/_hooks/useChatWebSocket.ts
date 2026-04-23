// _hooks/useChatWebSocket.ts
'use client';

import { useCallback, useRef } from 'react';

export function useChatWebSocket() {
  const isConnected = false;
  
  const sendMessage = useCallback((_type: string, _payload: any) => {
    // No-op for mock
  }, []);
  
  const reconnect = useCallback(() => {
    console.log('WebSocket disabled in mock mode');
  }, []);
  
  return {
    isConnected,
    sendMessage,
    reconnect,
  };
}