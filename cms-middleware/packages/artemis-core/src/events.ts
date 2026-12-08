/**
 * @file events.ts
 * @description Zero-coupling event system between panels
 * @requirements
 * - Singleton EventBus
 * - Type-safe event types with generics
 * - on(), off(), emit(), once()
 * - No direct imports between panels
 * - Support for payload and cancellation
 * - Debug mode with logging
 */

import type { ElementId, AnyElement } from './types';

/**
 * Event types for the application
 */
export enum EventType {
  // Element events
  ELEMENT_ADDED = 'element:added',
  ELEMENT_UPDATED = 'element:updated',
  ELEMENT_DELETED = 'element:deleted',
  ELEMENT_SELECTED = 'element:selected',
  ELEMENT_DESELECTED = 'element:deselected',
  ELEMENT_MOVED = 'element:moved',
  ELEMENT_DUPLICATED = 'element:duplicated',
  
  // Selection events
  SELECTION_CHANGED = 'selection:changed',
  SELECTION_CLEARED = 'selection:cleared',
  
  // History events
  HISTORY_UNDO = 'history:undo',
  HISTORY_REDO = 'history:redo',
  HISTORY_CHANGED = 'history:changed',
  
  // Canvas events
  CANVAS_ZOOM = 'canvas:zoom',
  CANVAS_PAN = 'canvas:pan',
  CANVAS_RESET = 'canvas:reset',
  CANVAS_CLICK = 'canvas:click',
  CANVAS_DOUBLE_CLICK = 'canvas:doubleClick',
  
  // Clipboard events
  CLIPBOARD_COPY = 'clipboard:copy',
  CLIPBOARD_CUT = 'clipboard:cut',
  CLIPBOARD_PASTE = 'clipboard:paste',
  
  // Panel events
  PANEL_OPENED = 'panel:opened',
  PANEL_CLOSED = 'panel:closed',
  PANEL_FOCUSED = 'panel:focused',
  
  // Component library events
  COMPONENT_DRAG_START = 'component:dragStart',
  COMPONENT_DRAG_END = 'component:dragEnd',
  COMPONENT_DROP = 'component:drop',
  
  // Property panel events
  PROPERTY_CHANGED = 'property:changed',
  PROPERTY_BATCH_UPDATE_START = 'property:batchUpdateStart',
  PROPERTY_BATCH_UPDATE_END = 'property:batchUpdateEnd',
  
  // Preview events
  PREVIEW_MODE_ENTER = 'preview:enter',
  PREVIEW_MODE_EXIT = 'preview:exit',
  PREVIEW_REFRESH = 'preview:refresh',
  
  // Project events
  PROJECT_SAVED = 'project:saved',
  PROJECT_LOADED = 'project:loaded',
  PROJECT_EXPORTED = 'project:exported',
  
  // Error events
  ERROR_OCCURRED = 'error:occurred',
  WARNING_OCCURRED = 'warning:occurred',
  
  // Custom events
  CUSTOM = 'custom',
}

/**
 * Type-safe event payload map for each event type
 */
export type EventPayloadMap = {
  // Element events
  [EventType.ELEMENT_ADDED]: { element: AnyElement; parentId?: ElementId };
  [EventType.ELEMENT_UPDATED]: { elementId: ElementId; updates: Partial<AnyElement> };
  [EventType.ELEMENT_DELETED]: { elementId: ElementId };
  [EventType.ELEMENT_SELECTED]: { elementId: ElementId };
  [EventType.ELEMENT_DESELECTED]: { elementId: ElementId };
  [EventType.ELEMENT_MOVED]: { elementId: ElementId; newParentId?: ElementId; index?: number };
  [EventType.ELEMENT_DUPLICATED]: { originalId: ElementId; duplicateId: ElementId };
  
  // Selection events
  [EventType.SELECTION_CHANGED]: { selectedIds: readonly ElementId[] };
  [EventType.SELECTION_CLEARED]: Record<string, never>;
  
  // History events
  [EventType.HISTORY_UNDO]: { canUndo: boolean; canRedo: boolean };
  [EventType.HISTORY_REDO]: { canUndo: boolean; canRedo: boolean };
  [EventType.HISTORY_CHANGED]: { canUndo: boolean; canRedo: boolean };
  
  // Canvas events
  [EventType.CANVAS_ZOOM]: { zoom: number; deltaZoom: number };
  [EventType.CANVAS_PAN]: { panX: number; panY: number; deltaX: number; deltaY: number };
  [EventType.CANVAS_RESET]: Record<string, never>;
  [EventType.CANVAS_CLICK]: { x: number; y: number; element?: AnyElement };
  [EventType.CANVAS_DOUBLE_CLICK]: { x: number; y: number; element?: AnyElement };
  
  // Clipboard events
  [EventType.CLIPBOARD_COPY]: { elementIds: readonly ElementId[] };
  [EventType.CLIPBOARD_CUT]: { elementIds: readonly ElementId[] };
  [EventType.CLIPBOARD_PASTE]: { elements: readonly AnyElement[] };
  
  // Panel events
  [EventType.PANEL_OPENED]: { panelId: string };
  [EventType.PANEL_CLOSED]: { panelId: string };
  [EventType.PANEL_FOCUSED]: { panelId: string };
  
  // Component library events
  [EventType.COMPONENT_DRAG_START]: { componentType: string };
  [EventType.COMPONENT_DRAG_END]: { componentType: string; dropped: boolean };
  [EventType.COMPONENT_DROP]: { componentType: string; x: number; y: number };
  
  // Property panel events
  [EventType.PROPERTY_CHANGED]: { propertyName: string; propertyValue: unknown; elementId: ElementId };
  [EventType.PROPERTY_BATCH_UPDATE_START]: { elementId: ElementId };
  [EventType.PROPERTY_BATCH_UPDATE_END]: { elementId: ElementId };
  
  // Preview events
  [EventType.PREVIEW_MODE_ENTER]: Record<string, never>;
  [EventType.PREVIEW_MODE_EXIT]: Record<string, never>;
  [EventType.PREVIEW_REFRESH]: Record<string, never>;
  
  // Project events
  [EventType.PROJECT_SAVED]: { projectId: string; timestamp: number };
  [EventType.PROJECT_LOADED]: { projectId: string };
  [EventType.PROJECT_EXPORTED]: { format: string; filename: string };
  
  // Error events
  [EventType.ERROR_OCCURRED]: { error: Error; context?: string };
  [EventType.WARNING_OCCURRED]: { message: string; context?: string };
  
  // Custom events
  [EventType.CUSTOM]: Record<string, unknown>;
};

/**
 * Legacy event payload interface (deprecated, use EventPayloadMap instead)
 * @deprecated Use EventPayloadMap with generic EventType for type safety
 */
export interface EventPayload {
  // Element payloads
  element?: AnyElement;
  elementId?: ElementId;
  elementIds?: ElementId[];
  
  // Property payloads
  propertyName?: string;
  propertyValue?: unknown;
  properties?: Record<string, unknown>;
  
  // Canvas payloads
  zoom?: number;
  pan?: { x: number; y: number };
  position?: { x: number; y: number };
  
  // Panel payloads
  panelId?: string;
  panelName?: string;
  
  // History payloads
  canUndo?: boolean;
  canRedo?: boolean;
  
  // Error payloads
  error?: Error;
  message?: string;
  severity?: 'info' | 'warning' | 'error';
  
  // Generic payload
  data?: unknown;
  
  // Event metadata
  timestamp?: number;
  source?: string;
  
  // Cancellation flag
}

/**
 * Event callback function type with generic payload
 */
export type EventCallback<T extends EventType = EventType> = (
  payload: EventPayloadMap[T]
) => void | boolean;

/**
 * Event listener interface with generic type
 */
interface EventListener<T extends EventType = EventType> {
  callback: EventCallback<T>;
  once: boolean;
  source?: string;
}

/**
 * Event bus configuration
 */
interface EventBusConfig {
  debug: boolean;
  maxListeners: number;
  warnOnMaxListeners: boolean;
}

/**
 * Singleton Event Bus for decoupled communication with type-safe generics
 */
class EventBus {
  private static instance: EventBus;
  private listeners: Map<EventType, Set<EventListener<any>>> = new Map();
  private config: EventBusConfig = {
    debug: false,
    maxListeners: 100,
    warnOnMaxListeners: true,
  };
  
  /**
   * Private constructor for singleton
   */
  private constructor() {
    if (typeof window !== 'undefined' && (window as any).__ARTEMIS_DEBUG__) {
      this.config.debug = true;
    }
  }
  
  /**
   * Get singleton instance
   */
  public static getInstance(): EventBus {
    if (!EventBus.instance) {
      EventBus.instance = new EventBus();
    }
    return EventBus.instance;
  }
  
  /**
   * Configure event bus
   */
  public configure(config: Partial<EventBusConfig>): void {
    this.config = { ...this.config, ...config };
  }
  
  /**
   * Enable debug mode
   */
  public enableDebug(): void {
    this.config.debug = true;
    this.log('Debug mode enabled');
  }
  
  /**
   * Disable debug mode
   */
  public disableDebug(): void {
    this.config.debug = false;
  }
  
  /**
   * Subscribe to an event with type-safe payload
   */
  public on<T extends EventType>(
    eventType: T,
    callback: EventCallback<T>,
    source?: string
  ): () => void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    
    const listeners = this.listeners.get(eventType)!;
    
    // Check max listeners
    if (
      this.config.warnOnMaxListeners &&
      listeners.size >= this.config.maxListeners
    ) {
      console.warn(
        `EventBus: Max listeners (${this.config.maxListeners}) reached for event "${eventType}"`
      );
    }
    
    const listener: EventListener<T> = {
      callback,
      once: false,
      source,
    };
    
    listeners.add(listener);
    
    this.log(`Subscribed to "${eventType}"`, { source, listenersCount: listeners.size });
    
    // Return unsubscribe function
    return () => {
      const listenersSet = this.listeners.get(eventType);
      if (listenersSet) {
        for (const l of listenersSet) {
          if (l.callback === callback) {
            listenersSet.delete(l);
            break;
          }
        }
      }
    };
  }
  
  /**
   * Subscribe to an event once with type-safe payload
   */
  public once<T extends EventType>(
    eventType: T,
    callback: EventCallback<T>,
    source?: string
  ): () => void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    
    const listeners = this.listeners.get(eventType)!;
    
    const listener: EventListener<T> = {
      callback,
      once: true,
      source,
    };
    
    listeners.add(listener);
    
    this.log(`Subscribed (once) to "${eventType}"`, { source });
    
    // Return unsubscribe function
    return () => {
      const listenersSet = this.listeners.get(eventType);
      if (listenersSet) {
        for (const l of listenersSet) {
          if (l.callback === callback) {
            listenersSet.delete(l);
            break;
          }
        }
      }
    };
  }
  
  /**
   * Unsubscribe from an event
   */
  public off<T extends EventType>(eventType: T, callback: EventCallback<T>): void {
    const listeners = this.listeners.get(eventType);
    if (!listeners) return;
    
    // Find and remove the listener
    for (const listener of listeners) {
      if (listener.callback === callback) {
        listeners.delete(listener);
        this.log(`Unsubscribed from "${eventType}"`, { listenersCount: listeners.size });
        break;
      }
    }
    
    // Clean up empty event type
    if (listeners.size === 0) {
      this.listeners.delete(eventType);
    }
  }
  
  /**
   * Unsubscribe all listeners for an event type
   */
  public offAll(eventType: EventType): void {
    const listeners = this.listeners.get(eventType);
    if (listeners) {
      const count = listeners.size;
      this.listeners.delete(eventType);
      this.log(`Unsubscribed all (${count}) listeners from "${eventType}"`);
    }
  }
  
  /**
   * Emit an event with type-safe payload
   * @returns true if event was cancelled, false otherwise
   */
  public emit<T extends EventType>(eventType: T, payload: EventPayloadMap[T]): boolean {
    const listeners = this.listeners.get(eventType);
    
    this.log(`Emitting "${eventType}"`, payload);
    
    if (!listeners || listeners.size === 0) {
      this.log(`No listeners for "${eventType}"`);
      return false;
    }
    
    let cancelled = false;
    const listenersToRemove: EventListener<T>[] = [];
    
    // Call all listeners
    for (const listener of listeners) {
      try {
        const result = listener.callback(payload);
        
        // Check if event was cancelled
        if (result === false) {
          cancelled = true;
          this.log(`Event "${eventType}" cancelled by listener`, { source: listener.source });
        }
        
        // Mark once listeners for removal
        if (listener.once) {
          listenersToRemove.push(listener);
        }
      } catch (error) {
        console.error(
          `EventBus: Error in listener for "${eventType}"`,
          error,
          { source: listener.source }
        );
      }
    }
    
    // Remove once listeners
    for (const listener of listenersToRemove) {
      listeners.delete(listener);
    }
    
    return cancelled;
  }
  
  /**
   * Emit an event asynchronously with type-safe payload
   */
  public async emitAsync<T extends EventType>(
    eventType: T,
    payload: EventPayloadMap[T]
  ): Promise<boolean> {
    return new Promise((resolve) => {
      setTimeout(() => {
        const cancelled = this.emit(eventType, payload);
        resolve(cancelled);
      }, 0);
    });
  }
  
  /**
   * Check if event has listeners
   */
  public hasListeners(eventType: EventType): boolean {
    const listeners = this.listeners.get(eventType);
    return listeners ? listeners.size > 0 : false;
  }
  
  /**
   * Get listener count for event
   */
  public listenerCount(eventType: EventType): number {
    const listeners = this.listeners.get(eventType);
    return listeners ? listeners.size : 0;
  }
  
  /**
   * Get all registered event types
   */
  public getEventTypes(): EventType[] {
    return Array.from(this.listeners.keys());
  }
  
  /**
   * Clear all listeners
   */
  public clearAll(): void {
    const totalListeners = Array.from(this.listeners.values()).reduce(
      (sum, set) => sum + set.size,
      0
    );
    this.listeners.clear();
    this.log(`Cleared all listeners (${totalListeners} total)`);
  }
  
  /**
   * Get debug info
   */
  public getDebugInfo(): {
    eventTypes: EventType[];
    listenerCounts: Record<string, number>;
    totalListeners: number;
    config: EventBusConfig;
  } {
    const listenerCounts: Record<string, number> = {};
    let totalListeners = 0;
    
    for (const [eventType, listeners] of this.listeners) {
      listenerCounts[eventType] = listeners.size;
      totalListeners += listeners.size;
    }
    
    return {
      eventTypes: this.getEventTypes(),
      listenerCounts,
      totalListeners,
      config: this.config,
    };
  }
  
  /**
   * Log debug message
   */
  private log(message: string, data?: unknown): void {
    if (this.config.debug) {
      console.log(`[EventBus] ${message}`, data || '');
    }
  }
}

/**
 * Singleton instance
 */
export const eventBus = EventBus.getInstance();

/**
 * React hook for event subscription
 * Note: Implementation will be in React integration layer
 */
export const useEventBus = (
  _eventType: EventType,
  _callback: EventCallback,
  _deps: unknown[] = []
): void => {
  // This will be implemented in the React integration file
  // Placeholder for type exports
};

/**
 * Helper to create typed event emitter with type-safe payload
 */
export const createEventEmitter = <T extends EventType>(
  eventType: T
) => {
  return (payload: EventPayloadMap[T]): boolean => {
    return eventBus.emit(eventType, payload);
  };
};

/**
 * Helper to create typed event listener with type-safe payload
 */
export const createEventListener = <T extends EventType>(
  eventType: T,
  callback: EventCallback<T>,
  source?: string
): (() => void) => {
  return eventBus.on(eventType, callback, source);
};

/**
 * Batch event emitter - collects events and emits them together
 * @deprecated Use type-safe emit methods directly
 */
export class BatchEventEmitter {
  private events: Array<{ type: EventType; payload: any }> = [];
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private delay: number;
  
  constructor(delay = 0) {
    this.delay = delay;
  }
  
  /**
   * Add event to batch
   */
  public add(eventType: EventType, payload: EventPayload = {}): void {
    this.events.push({ type: eventType, payload });
    
    if (this.delay > 0) {
      this.scheduleFlush();
    }
  }
  
  /**
   * Schedule batch flush
   */
  private scheduleFlush(): void {
    if (this.timeout) {
      clearTimeout(this.timeout);
    }
    
    this.timeout = setTimeout(() => {
      this.flush();
    }, this.delay);
  }
  
  /**
   * Flush all batched events
   */
  public flush(): void {
    if (this.timeout) {
      clearTimeout(this.timeout);
      this.timeout = null;
    }
    
    const events = [...this.events];
    this.events = [];
    
    for (const { type, payload } of events) {
      eventBus.emit(type, payload);
    }
  }
  
  /**
   * Clear all batched events without emitting
   */
  public clear(): void {
    if (this.timeout) {
      clearTimeout(this.timeout);
      this.timeout = null;
    }
    this.events = [];
  }
}

/**
 * Event aggregator - combines multiple events into one
 */
export class EventAggregator {
  private eventTypes: EventType[];
  private aggregatedCallback: EventCallback;
  private unsubscribers: Array<() => void> = [];
  
  constructor(eventTypes: EventType[], callback: EventCallback) {
    this.eventTypes = eventTypes;
    this.aggregatedCallback = callback;
  }
  
  /**
   * Start listening to all events
   */
  public start(): void {
    this.stop(); // Clean up any existing listeners
    
    for (const eventType of this.eventTypes) {
      const unsubscribe = eventBus.on(eventType, this.aggregatedCallback);
      this.unsubscribers.push(unsubscribe);
    }
  }
  
  /**
   * Stop listening to all events
   */
  public stop(): void {
    for (const unsubscribe of this.unsubscribers) {
      unsubscribe();
    }
    this.unsubscribers = [];
  }
}

/**
 * Event filter - only emit events that match a condition
 * @deprecated Use type-safe listeners with conditional logic inside
 */
export const createEventFilter = <T extends EventType>(
  eventType: T,
  predicate: (payload: EventPayloadMap[T]) => boolean,
  callback: EventCallback<T>
): (() => void) => {
  return eventBus.on(eventType, (payload) => {
    if (predicate(payload)) {
      return callback(payload);
    }
  });
};

/**
 * Event debouncer - debounce event emissions
 * @deprecated Use type-safe listeners with debounce logic inside
 */
export const createDebouncedListener = <T extends EventType>(
  eventType: T,
  callback: EventCallback<T>,
  delay: number
): (() => void) => {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  
  return eventBus.on(eventType, (payload) => {
    if (timeout) {
      clearTimeout(timeout);
    }
    
    timeout = setTimeout(() => {
      callback(payload);
    }, delay);
  });
};

/**
 * Event throttler - throttle event emissions
 */
export const createThrottledListener = (
  eventType: EventType,
  callback: EventCallback,
  limit: number
): (() => void) => {
  let inThrottle = false;
  
  return eventBus.on(eventType, (payload) => {
    if (!inThrottle) {
      callback(payload);
      inThrottle = true;
      setTimeout(() => {
        inThrottle = false;
      }, limit);
    }
  });
};

/**
 * Export default instance
 */
export default eventBus;
