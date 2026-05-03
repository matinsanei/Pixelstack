/**
 * @fileoverview WebSocket HMR Service with Socket.IO
 * @module services/websocket
 * 
 * Real-time Hot Module Replacement notifications
 * Broadcasts component updates and plugin events to connected clients
 * Phase 26: Socket.IO integration for plugin hot-sync
 */

import { WebSocketServer, WebSocket } from 'ws';
import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { logger } from '../config/logger.js';

export interface ComponentUpdateEvent {
  type: 'COMPONENT_UPDATED';
  componentName: string;
  timestamp: string;
  delta?: {
    size: number;
    operations: string[];
  };
}

export interface HMRMessage {
  type: 'COMPONENT_UPDATED' | 'REGISTRY_UPDATED' | 'BATCH_UPDATED' | 'COMPONENT_DELETED' | 'PLUGIN_ADDED' | 'PLUGIN_CHANGED' | 'PLUGIN_REMOVED' | 'REGISTRY_REFRESHED';
  payload: any;
  timestamp: string;
}

export class WebSocketService {
  private wss: WebSocketServer | null = null;
  private io: SocketIOServer | null = null;
  private clients: Set<WebSocket> = new Set();
  private messageQueue: HMRMessage[] = [];
  private readonly MAX_QUEUE_SIZE = 100;

  /**
   * Initialize WebSocket server (both native WS and Socket.IO)
   */
  initialize(server: HttpServer): void {
    try {
      // Phase 27: Temporarily disable native WS to prevent upgrade conflicts with Socket.IO
      /*
      // Initialize native WebSocket for HMR
      this.wss = new WebSocketServer({
        server,
        path: '/ws/hmr'
      });

      this.wss.on('connection', (ws: WebSocket) => {
        this.handleConnection(ws);
      });

      this.wss.on('error', (error) => {
        logger.error({ error }, 'WebSocket server error');
      });
      */

      // Initialize Socket.IO for plugin events
      this.io = new SocketIOServer(server, {
        cors: {
          // Phase 27: Explicit origins required for credentials: true
          origin: [
            'http://localhost:5173',
            'http://localhost:3100',
            'http://localhost:3000',
            'http://localhost:4173',
            'http://127.0.0.1:5173',
            'http://127.0.0.1:3000',
          ],
          methods: ['GET', 'POST'],
          credentials: true,
        },
        transports: ['websocket', 'polling'], // Allow implicit upgrade
        path: '/socket.io/',
      });

      this.io.on('connection', (socket) => {
        logger.info({ socketId: socket.id }, '🔌 Socket.IO client connected');

        socket.on('disconnect', (reason) => {
          logger.info({ socketId: socket.id, reason }, '🔌 Socket.IO client disconnected');
        });

        socket.on('error', (error) => {
          logger.error({ socketId: socket.id, error }, '🔌 Socket.IO error');
        });

        // Send initial connection confirmation
        socket.emit('connected', {
          message: 'Connected to Artemis Plugin Service',
          timestamp: new Date().toISOString(),
        });
      });

      logger.info({
        wsPath: '/ws/hmr',
        socketPath: '/socket.io/',
      }, '✅ WebSocket services initialized (WS + Socket.IO)');
    } catch (error) {
      logger.error({ error }, 'Failed to initialize WebSocket service');
    }
  }

  /**
   * Handle new client connection
   */
  private handleConnection(ws: WebSocket): void {
    this.clients.add(ws);
    
    logger.info({
      clientCount: this.clients.size
    }, 'New HMR client connected');

    // Send welcome message
    this.sendToClient(ws, {
      type: 'COMPONENT_UPDATED',
      payload: {
        message: 'Connected to Artemis HMR',
        clientId: this.generateClientId()
      },
      timestamp: new Date().toISOString()
    });

    // Send queued messages to new client
    if (this.messageQueue.length > 0) {
      this.messageQueue.forEach(msg => {
        this.sendToClient(ws, msg);
      });
    }

    // Handle client messages
    ws.on('message', (data) => {
      this.handleClientMessage(ws, data);
    });

    // Handle disconnection
    ws.on('close', () => {
      this.clients.delete(ws);
      logger.info({
        clientCount: this.clients.size
      }, 'HMR client disconnected');
    });

    // Handle errors
    ws.on('error', (error) => {
      logger.error({ error }, 'WebSocket client error');
      this.clients.delete(ws);
    });
  }

  /**
   * Handle incoming client messages
   */
  private handleClientMessage(ws: WebSocket, data: any): void {
    try {
      const message = JSON.parse(data.toString());
      logger.debug({ message }, 'Received client message');
      
      if (message.type === 'PING') {
        this.sendToClient(ws, {
          type: 'COMPONENT_UPDATED',
          payload: { type: 'PONG' },
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      logger.warn({ error }, 'Failed to parse client message');
    }
  }

  /**
   * Broadcast component update to all clients
   */
  notifyComponentUpdate(componentName: string, options?: {
    code?: string;
    delta?: any;
  }): void {
    const message: HMRMessage = {
      type: 'COMPONENT_UPDATED',
      payload: {
        componentName,
        code: options?.code,
        delta: options?.delta,
        size: options?.code ? Buffer.byteLength(options.code, 'utf-8') : 0
      },
      timestamp: new Date().toISOString()
    };
    
    this.broadcast(message);
    
    logger.info({
      componentName,
      clientCount: this.clients.size
    }, 'Component update broadcasted');
  }

  /**
   * Notify registry update
   */
  notifyRegistryUpdate(componentsCount: number): void {
    const message: HMRMessage = {
      type: 'REGISTRY_UPDATED',
      payload: {
        componentsCount,
        message: 'Component registry regenerated'
      },
      timestamp: new Date().toISOString()
    };
    this.broadcast(message);
  }

  /**
   * Notify batch update
   */
  notifyBatchUpdate(componentNames: string[]): void {
    const message: HMRMessage = {
      type: 'BATCH_UPDATED',
      payload: {
        componentNames,
        count: componentNames.length
      },
      timestamp: new Date().toISOString()
    };
    this.broadcast(message);
  }

  /**
   * Notify component deletion
   */
  notifyComponentDeleted(componentName: string): void {
    const message: HMRMessage = {
      type: 'COMPONENT_DELETED',
      payload: {
        componentName
      },
      timestamp: new Date().toISOString()
    };
    this.broadcast(message);
  }

  /**
   * Broadcast message to all connected clients
   */
  private broadcast(message: HMRMessage): void {
    // Add to queue for new clients
    this.addToQueue(message);

    // Send to all connected clients
    const deadClients: WebSocket[] = [];
    
    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        this.sendToClient(client, message);
      } else {
        deadClients.push(client);
      }
    });

    // Clean up dead connections
    deadClients.forEach(client => {
      this.clients.delete(client);
    });

    // Emit to Socket.IO clients for plugin events
    if (this.io && message.type.includes('PLUGIN')) {
      this.emitPluginEvent(message);
    }
  }

  /**
   * Emit plugin event to Socket.IO clients
   */
  private emitPluginEvent(message: HMRMessage): void {
    if (!this.io) return;

    const eventData = {
      type: message.type,
      plugin: message.payload,
      timestamp: message.timestamp,
    };

    this.io.emit('plugin-event', eventData);
    
    logger.info(
      { type: message.type, connectedClients: this.io.sockets.sockets.size },
      '🔌 Plugin event emitted to Socket.IO clients'
    );
  }

  /**
   * Emit plugin event (public method for hot-watcher)
   */
  emitPluginAdded(plugin: any): void {
    this.broadcast({
      type: 'PLUGIN_ADDED',
      payload: plugin,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Emit plugin changed event
   */
  emitPluginChanged(plugin: any): void {
    this.broadcast({
      type: 'PLUGIN_CHANGED',
      payload: plugin,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Emit plugin removed event
   */
  emitPluginRemoved(pluginId: string): void {
    this.broadcast({
      type: 'PLUGIN_REMOVED',
      payload: { id: pluginId },
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Send message to specific client
   */
  private sendToClient(client: WebSocket, message: HMRMessage): void {
    try {
      client.send(JSON.stringify(message));
    } catch (error) {
      logger.error({ error }, 'Failed to send message to client');
    }
  }

  /**
   * Add message to queue for new clients
   */
  private addToQueue(message: HMRMessage): void {
    this.messageQueue.push(message);
    
    // Limit queue size
    if (this.messageQueue.length > this.MAX_QUEUE_SIZE) {
      this.messageQueue.shift();
    }
  }

  /**
   * Generate unique client ID
   */
  private generateClientId(): string {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get connection statistics
   */
  getStats() {
    return {
      connectedClients: this.clients.size,
      queuedMessages: this.messageQueue.length,
      isRunning: this.wss !== null
    };
  }
  
  /**
 * Get service status for readiness check
 */
getStatus() {
  return {
    initialized: this.io !== null,
    connections: this.io ? this.io.sockets.sockets.size : 0,
    wsConnections: this.clients.size,
  };
}

  /**
   * Close all connections and shutdown
   */
  async shutdown(): Promise<void> {
    logger.info('Shutting down WebSocket service...');
    
    // Close all client connections
    this.clients.forEach(client => {
      try {
        client.close(1000, 'Server shutting down');
      } catch (error) {
        logger.error({ error }, 'Error closing client connection');
      }
    });
    
    this.clients.clear();

    // Close server
    if (this.wss) {
      await new Promise<void>((resolve) => {
        this.wss!.close(() => {
          logger.info('WebSocket server closed');
          resolve();
        });
      });
    }
  }
}

/**
 * Singleton instance
 */
export const websocketService = new WebSocketService();
