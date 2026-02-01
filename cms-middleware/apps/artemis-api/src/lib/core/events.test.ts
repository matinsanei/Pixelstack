/**
 * @file events.test.ts
 * @description Unit tests for EventBus
 */

import { describe, it, expect, vi } from 'vitest';
import { eventBus, EventType } from './events';

describe('EventBus', () => {
  it('should emit and listen to events', () => {
    const callback = vi.fn();
    
    eventBus.on(EventType.ELEMENT_ADDED, callback);
    eventBus.emit(EventType.ELEMENT_ADDED, {} as any);
    
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('should support multiple listeners for same event', () => {
    const callback1 = vi.fn();
    const callback2 = vi.fn();
    
    eventBus.on(EventType.ELEMENT_UPDATED, callback1);
    eventBus.on(EventType.ELEMENT_UPDATED, callback2);
    eventBus.emit(EventType.ELEMENT_UPDATED, {} as any);
    
    expect(callback1).toHaveBeenCalledTimes(1);
    expect(callback2).toHaveBeenCalledTimes(1);
  });

  it('should remove listener with off', () => {
    const callback = vi.fn();
    
    eventBus.on(EventType.ELEMENT_DELETED, callback);
    eventBus.off(EventType.ELEMENT_DELETED, callback);
    eventBus.emit(EventType.ELEMENT_DELETED, {} as any);
    
    expect(callback).not.toHaveBeenCalled();
  });

  it('should support once method', () => {
    const callback = vi.fn();
    
    eventBus.once(EventType.ELEMENT_SELECTED, callback);
    eventBus.emit(EventType.ELEMENT_SELECTED, {} as any);
    eventBus.emit(EventType.ELEMENT_SELECTED, {} as any);
    
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('should not throw error when emitting event with no listeners', () => {
    expect(() => {
      eventBus.emit(EventType.CANVAS_ZOOM, {} as any);
    }).not.toThrow();
  });

  it('should support multiple event types independently', () => {
    const callback1 = vi.fn();
    const callback2 = vi.fn();
    
    eventBus.on(EventType.HISTORY_UNDO, callback1);
    eventBus.on(EventType.HISTORY_REDO, callback2);
    
    eventBus.emit(EventType.HISTORY_UNDO, {} as any);
    eventBus.emit(EventType.HISTORY_REDO, {} as any);
    
    expect(callback1).toHaveBeenCalledTimes(1);
    expect(callback2).toHaveBeenCalledTimes(1);
  });
});
