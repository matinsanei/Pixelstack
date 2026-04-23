'use client';

import { createContext, useContext, ReactNode, useState, useCallback, useEffect } from 'react';
import { useWebSocket } from '../../_hooks/use-websocket';
import type { User, PresenceData } from '../../_types';

interface CollaborationContextValue {
  activeUsers: Map<string, User & { location: string; lastSeen: Date }>;
  isConnected: boolean;
  sendPresence: (data: Partial<PresenceData>) => void;
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
}

const CollaborationContext = createContext<CollaborationContextValue | null>(null);

interface CollaborationProviderProps {
  children: ReactNode;
}

export function CollaborationProvider({ children }: CollaborationProviderProps) {
  const [activeUsers, setActiveUsers] = useState<Map<string, User & { location: string; lastSeen: Date }>>(new Map());
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const handleMessage = useCallback((data: any) => {
    if (data.type === 'presence') {
      const presenceData = data.payload as PresenceData & { user: User };
      setActiveUsers((prev) => {
        const updated = new Map(prev);
        updated.set(presenceData.userId, {
          ...presenceData.user,
          location: presenceData.location,
          lastSeen: new Date(presenceData.timestamp),
        });
        return updated;
      });
    } else if (data.type === 'user_left') {
      setActiveUsers((prev) => {
        const updated = new Map(prev);
        updated.delete(data.userId);
        return updated;
      });
    }
  }, []);

  const { isConnected, send } = useWebSocket({
    url: process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3001',
    onMessage: handleMessage,
    onConnect: () => {
      console.log('WebSocket connected');
    },
    onDisconnect: () => {
      console.log('WebSocket disconnected');
    },
  });

  const sendPresence = useCallback(
    (data: Partial<PresenceData>) => {
      if (currentUser) {
        send({
          type: 'presence',
          payload: {
            userId: currentUser.id,
            location: data.location || '/',
            action: data.action,
            timestamp: new Date(),
          },
        });
      }
    },
    [currentUser, send]
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveUsers((prev) => {
        const updated = new Map(prev);
        const now = new Date();
        updated.forEach((user, userId) => {
          const timeDiff = now.getTime() - user.lastSeen.getTime();
          if (timeDiff > 300000) {
            updated.delete(userId);
          }
        });
        return updated;
      });
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  return (
    <CollaborationContext.Provider
      value={{
        activeUsers,
        isConnected,
        sendPresence,
        currentUser,
        setCurrentUser,
      }}
    >
      {children}
    </CollaborationContext.Provider>
  );
}

export function useCollaboration() {
  const context = useContext(CollaborationContext);
  if (!context) {
    throw new Error('useCollaboration must be used within CollaborationProvider');
  }
  return context;
}
