/**
 * @fileoverview usePluginWebSocket Hook Tests
 * @module src/hooks/__tests__/usePluginWebSocket.test
 *
 * Tests:
 * - initial state: connected=false, plugins=[], error=null
 * - socket.on('connect') → connected becomes true
 * - socket.on('disconnect') → connected becomes false
 * - plugin-event PLUGIN_ADDED → plugin appended to plugins
 * - plugin-event PLUGIN_CHANGED → plugin updated in list
 * - plugin-event PLUGIN_DELETED → plugin removed from list
 * - connect_error → error state is set
 * - onPluginAdded callback is invoked
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePluginWebSocket } from '../usePluginWebSocket';

// ─── Mock socket.io-client ────────────────────────────────────────────────────

type EventHandler = (...args: any[]) => void;

class MockSocket {
  public connected = false;
  private handlers: Map<string, EventHandler[]> = new Map();
  public id = 'mock-socket-id';

  on(event: string, handler: EventHandler) {
    const list = this.handlers.get(event) || [];
    list.push(handler);
    this.handlers.set(event, list);
  }

  off(event: string, handler?: EventHandler) {
    if (!handler) {
      this.handlers.delete(event);
    } else {
      const list = (this.handlers.get(event) || []).filter((h) => h !== handler);
      this.handlers.set(event, list);
    }
  }

  emit(event: string, ...args: any[]) {
    const list = this.handlers.get(event) || [];
    list.forEach((h) => h(...args));
  }

  disconnect() {
    this.connected = false;
    this.emit('disconnect', 'io client disconnect');
  }

  // Test helper — simulate a server-triggered event
  trigger(event: string, ...args: any[]) {
    this.emit(event, ...args);
  }
}

let mockSocket: MockSocket;

vi.mock('socket.io-client', () => ({
  io: vi.fn(() => {
    mockSocket = new MockSocket();
    return mockSocket;
  }),
}));

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('usePluginWebSocket', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('has correct initial state before connection', () => {
    const { result } = renderHook(() => usePluginWebSocket({ autoConnect: false }));

    expect(result.current.connected).toBe(false);
    expect(result.current.plugins).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('sets connected=true when socket emits "connect"', () => {
    const { result } = renderHook(() => usePluginWebSocket());

    act(() => {
      mockSocket.trigger('connect');
    });

    expect(result.current.connected).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it('sets connected=false when socket emits "disconnect"', () => {
    const { result } = renderHook(() => usePluginWebSocket());

    act(() => {
      mockSocket.trigger('connect');
    });
    expect(result.current.connected).toBe(true);

    act(() => {
      mockSocket.trigger('disconnect', 'transport close');
    });
    expect(result.current.connected).toBe(false);
  });

  it('appends a plugin when PLUGIN_ADDED event is received', () => {
    const { result } = renderHook(() => usePluginWebSocket());
    const newPlugin = { id: 'plugin-1', name: 'Test Plugin', version: '1.0.0' };

    act(() => {
      mockSocket.trigger('plugin-event', { type: 'PLUGIN_ADDED', plugin: newPlugin });
    });

    expect(result.current.plugins).toHaveLength(1);
    expect(result.current.plugins[0].id).toBe('plugin-1');
  });

  it('does not add duplicate plugins on repeated PLUGIN_ADDED', () => {
    const { result } = renderHook(() => usePluginWebSocket());
    const plugin = { id: 'plugin-dup', name: 'Dup Plugin', version: '1.0.0' };

    act(() => {
      mockSocket.trigger('plugin-event', { type: 'PLUGIN_ADDED', plugin });
      mockSocket.trigger('plugin-event', { type: 'PLUGIN_ADDED', plugin }); // duplicate
    });

    expect(result.current.plugins).toHaveLength(1);
  });

  it('updates a plugin when PLUGIN_CHANGED event is received', () => {
    const { result } = renderHook(() => usePluginWebSocket());
    const plugin = { id: 'plugin-1', name: 'Old Name', version: '1.0.0' };

    act(() => {
      mockSocket.trigger('plugin-event', { type: 'PLUGIN_ADDED', plugin });
    });
    act(() => {
      mockSocket.trigger('plugin-event', {
        type: 'PLUGIN_CHANGED',
        plugin: { ...plugin, name: 'New Name', version: '2.0.0' },
      });
    });

    expect(result.current.plugins).toHaveLength(1);
    expect(result.current.plugins[0].name).toBe('New Name');
    expect(result.current.plugins[0].version).toBe('2.0.0');
  });

  it('removes a plugin when PLUGIN_DELETED event is received', () => {
    const { result } = renderHook(() => usePluginWebSocket());
    const plugin = { id: 'plugin-1', name: 'Test Plugin', version: '1.0.0' };

    act(() => {
      mockSocket.trigger('plugin-event', { type: 'PLUGIN_ADDED', plugin });
    });
    expect(result.current.plugins).toHaveLength(1);

    act(() => {
      mockSocket.trigger('plugin-event', { type: 'PLUGIN_DELETED', plugin });
    });
    expect(result.current.plugins).toHaveLength(0);
  });

  it('sets error state on connect_error', () => {
    const { result } = renderHook(() => usePluginWebSocket());

    act(() => {
      mockSocket.trigger('connect_error', new Error('ECONNREFUSED'));
    });

    expect(result.current.error).toBeTruthy();
    expect(result.current.error).toContain('Connection failed');
  });

  it('invokes onPluginAdded callback when a plugin is added', () => {
    const onPluginAdded = vi.fn();
    renderHook(() => usePluginWebSocket({ onPluginAdded }));

    const plugin = { id: 'plugin-1', name: 'CB Plugin', version: '1.0.0' };

    act(() => {
      mockSocket.trigger('plugin-event', { type: 'PLUGIN_ADDED', plugin });
    });

    expect(onPluginAdded).toHaveBeenCalledOnce();
    expect(onPluginAdded).toHaveBeenCalledWith(plugin);
  });

  it('invokes onPluginDeleted callback when a plugin is removed', () => {
    const onPluginDeleted = vi.fn();
    renderHook(() => usePluginWebSocket({ onPluginDeleted }));

    const plugin = { id: 'plugin-del', name: 'Del Plugin', version: '1.0.0' };

    act(() => {
      mockSocket.trigger('plugin-event', { type: 'PLUGIN_ADDED', plugin });
      mockSocket.trigger('plugin-event', { type: 'PLUGIN_DELETED', plugin });
    });

    expect(onPluginDeleted).toHaveBeenCalledOnce();
    expect(onPluginDeleted).toHaveBeenCalledWith(plugin);
  });
});
