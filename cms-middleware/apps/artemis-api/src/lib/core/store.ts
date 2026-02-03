/**
 * @file store.ts
 * @description Global immutable state with full undo/redo history
 * @requirements
 * - Zustand with Immer middleware
 * - History stack (max 100 steps)
 * - Actions: add, update, delete, select, undo, redo
 * - Event emission on every change
 * - Batch updates for performance
 * - Devtools integration
 * - Type-safe with generics
 */

import { create } from 'zustand';
import { devtools, subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type { AnyElement, ElementId, CanvasState } from './types';
import { useEffect } from 'react';

/**
 * Maximum number of history steps to keep
 */
const MAX_HISTORY_SIZE = 100;

/**
 * Event types emitted by the store
 */
export enum StoreEventType {
  ELEMENT_ADDED = 'element:added',
  ELEMENT_UPDATED = 'element:updated',
  ELEMENT_DELETED = 'element:deleted',
  ELEMENT_MOVED = 'element:moved',
  SELECTION_CHANGED = 'selection:changed',
  HISTORY_CHANGED = 'history:changed',
  BATCH_UPDATE_START = 'batch:start',
  BATCH_UPDATE_END = 'batch:end',
  ELEMENTS_PASTED = 'elements:pasted',
}

/**
 * Event payload types for each event
 */
export type StoreEventPayload = {
  [StoreEventType.ELEMENT_ADDED]: { id: ElementId; element: AnyElement };
  [StoreEventType.ELEMENT_UPDATED]: { id: ElementId; updates: Partial<AnyElement> };
  [StoreEventType.ELEMENT_DELETED]: { id: ElementId };
  [StoreEventType.ELEMENT_MOVED]: { id: ElementId; parentId?: ElementId };
  [StoreEventType.SELECTION_CHANGED]: { selectedIds: readonly ElementId[] };
  [StoreEventType.HISTORY_CHANGED]: { canUndo: boolean; canRedo: boolean };
  [StoreEventType.BATCH_UPDATE_START]: Record<string, never>;
  [StoreEventType.BATCH_UPDATE_END]: Record<string, never>;
  [StoreEventType.ELEMENTS_PASTED]: { count: number; ids: ElementId[] };
};

/**
 * Event payload for store events with type safety
 */
export interface StoreEvent<T extends StoreEventType = StoreEventType> {
  type: T;
  timestamp: number;
  data: StoreEventPayload[T];
}

/**
 * Event listener callback with generic type
 */
export type EventListener<T extends StoreEventType = StoreEventType> = (
  event: StoreEvent<T>
) => void;

/**
 * Simple event bus for store events with type-safe generics
 */
class EventBus {
  private listeners: Map<StoreEventType, Set<EventListener<any>>> = new Map();

  subscribe<T extends StoreEventType>(
    eventType: T,
    listener: EventListener<T>
  ): () => void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    this.listeners.get(eventType)!.add(listener);

    // Return unsubscribe function
    return () => {
      this.listeners.get(eventType)?.delete(listener);
    };
  }

  emit<T extends StoreEventType>(eventType: T, data: StoreEventPayload[T]): void {
    const event: StoreEvent<T> = {
      type: eventType,
      timestamp: Date.now(),
      data,
    };

    this.listeners.get(eventType)?.forEach((listener) => {
      try {
        listener(event);
      } catch (error) {
        console.error(`Error in event listener for ${eventType}:`, error);
      }
    });
  }

  clear(): void {
    this.listeners.clear();
  }
}

/**
 * Global event bus instance
 */
export const eventBus = new EventBus();

/**
 * Snapshot of canvas state for history
 */
interface HistorySnapshot {
  elements: Record<ElementId, AnyElement>;
  rootElementIds: readonly ElementId[];
  selectedElementIds: readonly ElementId[];
  timestamp: number;
}

/**
 * Store state interface
 */
interface StoreState {
  // Canvas state
  elements: Record<ElementId, AnyElement>;
  rootElementIds: ElementId[];
  selectedElementIds: ElementId[];
  clipboard: AnyElement[];

  // History state
  history: HistorySnapshot[];
  historyIndex: number;
  isBatchUpdate: boolean;

  // Computed getters
  canUndo: () => boolean;
  canRedo: () => boolean;
  getElement: (id: ElementId) => AnyElement | undefined;
  getSelectedElements: () => AnyElement[];
  getChildren: (id: ElementId) => AnyElement[];
  getRootElements: () => AnyElement[];

  // Element actions
  addElement: (element: AnyElement, parentId?: ElementId) => void;
  updateElement: (id: ElementId, updates: Partial<AnyElement>) => void;
  deleteElement: (id: ElementId) => void;
  moveElement: (id: ElementId, newParentId?: ElementId, index?: number) => void;
  duplicateElement: (id: ElementId) => ElementId | undefined;

  // Selection actions
  selectElement: (id: ElementId, addToSelection?: boolean) => void;
  selectElements: (ids: ElementId[]) => void;
  clearSelection: () => void;
  selectAll: () => void;

  // Clipboard actions
  copy: () => void;
  cut: () => void;
  paste: () => void;

  // History actions
  undo: () => void;
  redo: () => void;
  clearHistory: () => void;
  pushToHistory: () => void;

  // Batch update actions
  startBatchUpdate: () => void;
  endBatchUpdate: () => void;
  batchUpdate: (fn: () => void) => void;

  // Utility actions
  reset: () => void;
  importState: (state: Partial<CanvasState>) => void;
  exportState: () => CanvasState;
}

/**
 * Create initial state
 */
const createInitialState = () => ({
  elements: {} as Record<ElementId, AnyElement>,
  rootElementIds: [] as ElementId[],
  selectedElementIds: [] as ElementId[],
  clipboard: [] as AnyElement[],
  history: [] as HistorySnapshot[],
  historyIndex: -1,
  isBatchUpdate: false,
});

/**
 * Create history snapshot from current state
 */
const createSnapshot = (state: StoreState): HistorySnapshot => ({
  elements: JSON.parse(JSON.stringify(state.elements)),
  rootElementIds: [...state.rootElementIds],
  selectedElementIds: [...state.selectedElementIds],
  timestamp: Date.now(),
});

/**
 * Restore state from history snapshot
 */
const restoreSnapshot = (state: StoreState, snapshot: HistorySnapshot): void => {
  state.elements = JSON.parse(JSON.stringify(snapshot.elements));
  state.rootElementIds = [...snapshot.rootElementIds];
  state.selectedElementIds = [...snapshot.selectedElementIds];
};

/**
 * Main Zustand store with Immer and devtools
 */
export const useStore = create<StoreState>()(
  devtools(
    subscribeWithSelector(
      immer((set, get) => ({
        ...createInitialState(),

        // Computed getters
        canUndo: () => get().historyIndex > 0,
        canRedo: () => get().historyIndex < get().history.length - 1,

        getElement: (id: ElementId) => get().elements[id],

        getSelectedElements: () => {
          const { elements, selectedElementIds } = get();
          return selectedElementIds
            .map((id) => elements[id])
            .filter((el): el is AnyElement => el !== undefined);
        },

        getChildren: (id: ElementId) => {
          const element = get().elements[id];
          if (!element) return [];
          return element.children
            .map((childId) => get().elements[childId])
            .filter((el) => el !== undefined) as AnyElement[];
        },

        getRootElements: () => {
          const { elements, rootElementIds } = get();
          return rootElementIds
            .map((id) => elements[id])
            .filter((el): el is AnyElement => el !== undefined);
        },

        // Element actions
        addElement: (element: AnyElement, parentId?: ElementId) =>
          set((state) => {
            (state.elements as any)[element.id] = element;

            if (parentId) {
              const parent = state.elements[parentId];
              if (parent) {
                (parent as any).children = [...parent.children, element.id];
              }
            } else {
              state.rootElementIds.push(element.id);
            }

            if (!state.isBatchUpdate) {
              state.pushToHistory();
            }

            eventBus.emit(StoreEventType.ELEMENT_ADDED, { id: element.id, element });
          }),

        updateElement: (id: ElementId, updates: Partial<AnyElement>) =>
          set((state) => {
            const element = state.elements[id];
            if (!element) return;

            Object.assign(element, updates);
            (element.metadata as any).updatedAt = Date.now();

            if (!state.isBatchUpdate) {
              state.pushToHistory();
            }

            eventBus.emit(StoreEventType.ELEMENT_UPDATED, { id, updates });
          }),

        deleteElement: (id: ElementId) =>
          set((state) => {
            const element = state.elements[id];
            if (!element) return;

            // Recursively delete children
            const deleteRecursive = (elementId: ElementId) => {
              const el = state.elements[elementId];
              if (!el) return;

              el.children.forEach((childId) => deleteRecursive(childId));
              delete state.elements[elementId];
            };

            deleteRecursive(id);

            // Remove from parent's children
            if (element.parentId) {
              const parent = state.elements[element.parentId];
              if (parent) {
                parent.children = parent.children.filter((childId) => childId !== id);
              }
            } else {
              state.rootElementIds = state.rootElementIds.filter((rootId) => rootId !== id);
            }

            // Remove from selection
            state.selectedElementIds = state.selectedElementIds.filter(
              (selectedId) => selectedId !== id
            );

            if (!state.isBatchUpdate) {
              state.pushToHistory();
            }

            eventBus.emit(StoreEventType.ELEMENT_DELETED, { id });
          }),

        moveElement: (id: ElementId, newParentId?: ElementId, index?: number) =>
          set((state) => {
            const element = state.elements[id];
            if (!element) return;

            // Remove from old parent
            if (element.parentId) {
              const oldParent = state.elements[element.parentId];
              if (oldParent) {
                oldParent.children = oldParent.children.filter((childId) => childId !== id);
              }
            } else {
              state.rootElementIds = state.rootElementIds.filter((rootId) => rootId !== id);
            }

            // Add to new parent
            if (newParentId) {
              const newParent = state.elements[newParentId];
              if (newParent) {
                const children = [...newParent.children];
                if (index !== undefined) {
                  children.splice(index, 0, id);
                } else {
                  children.push(id);
                }
                newParent.children = children;
                (element as any).parentId = newParentId;
              }
            } else {
              if (index !== undefined) {
                state.rootElementIds.splice(index, 0, id);
              } else {
                state.rootElementIds.push(id);
              }
              (element as any).parentId = undefined;
            }

            if (!state.isBatchUpdate) {
              state.pushToHistory();
            }

            eventBus.emit(StoreEventType.ELEMENT_MOVED, { id, parentId: newParentId });
          }),

        duplicateElement: (id: ElementId) => {
          const element = get().elements[id];
          if (!element) return undefined;

          const duplicated = JSON.parse(JSON.stringify(element)) as AnyElement;
          const newId = `${crypto.randomUUID()}` as ElementId;
          (duplicated as any).id = newId;

          get().addElement(duplicated, element.parentId);
          return newId;
        },

        // Selection actions
        selectElement: (id: ElementId, addToSelection = false) =>
          set((state) => {
            if (addToSelection) {
              if (!state.selectedElementIds.includes(id)) {
                state.selectedElementIds.push(id);
              }
            } else {
              state.selectedElementIds = [id];
            }

            eventBus.emit(StoreEventType.SELECTION_CHANGED, {
              selectedIds: state.selectedElementIds,
            });
          }),

        selectElements: (ids: ElementId[]) =>
          set((state) => {
            state.selectedElementIds = [...ids];

            eventBus.emit(StoreEventType.SELECTION_CHANGED, {
              selectedIds: state.selectedElementIds,
            });
          }),

        clearSelection: () =>
          set((state) => {
            state.selectedElementIds = [];

            eventBus.emit(StoreEventType.SELECTION_CHANGED, {
              selectedIds: [],
            });
          }),

        selectAll: () =>
          set((state) => {
            state.selectedElementIds = Object.keys(state.elements) as ElementId[];

            eventBus.emit(StoreEventType.SELECTION_CHANGED, {
              selectedIds: state.selectedElementIds,
            });
          }),

        // Clipboard actions
        copy: () =>
          set((state) => {
            const selectedElements = state.selectedElementIds
              .map((id) => state.elements[id])
              .filter((el) => el !== undefined) as AnyElement[];

            state.clipboard = JSON.parse(JSON.stringify(selectedElements));
          }),

        cut: () => {
          get().copy();
          get().selectedElementIds.forEach((id) => get().deleteElement(id));
        },

        paste: () =>
          set((state) => {
            if (state.clipboard.length === 0) return;

            const newIds: ElementId[] = [];
            const idMap = new Map<ElementId, ElementId>();

            // First pass: create new IDs
            state.clipboard.forEach((element) => {
              const newId = `${crypto.randomUUID()}` as ElementId;
              idMap.set(element.id, newId);
            });

            // Second pass: paste elements with updated IDs
            state.clipboard.forEach((element) => {
              const duplicated = JSON.parse(JSON.stringify(element)) as AnyElement;
              const newId = idMap.get(element.id)!;
              (duplicated as any).id = newId;

              // Update children IDs
              (duplicated as any).children = duplicated.children
                .map((childId) => idMap.get(childId))
                .filter((id): id is ElementId => id !== undefined);

              (state.elements as any)[newId] = duplicated;
              state.rootElementIds.push(newId);
              newIds.push(newId);
            });

            state.selectedElementIds = newIds;

            if (!state.isBatchUpdate) {
              state.pushToHistory();
            }

            eventBus.emit(StoreEventType.ELEMENTS_PASTED, { count: newIds.length, ids: newIds });
          }),

        // History actions
        pushToHistory: () =>
          set((state) => {
            if (state.isBatchUpdate) return;

            const snapshot = createSnapshot(state);

            // Remove future history if we're not at the end
            if (state.historyIndex < state.history.length - 1) {
              state.history = state.history.slice(0, state.historyIndex + 1);
            }

            // Add new snapshot
            (state.history as any).push(snapshot);

            // Limit history size
            if (state.history.length > MAX_HISTORY_SIZE) {
              state.history = state.history.slice(-MAX_HISTORY_SIZE);
            }

            state.historyIndex = state.history.length - 1;

            eventBus.emit(StoreEventType.HISTORY_CHANGED, {
              canUndo: state.historyIndex > 0,
              canRedo: false,
            });
          }),

        undo: () =>
          set((state) => {
            if (state.historyIndex <= 0) return;

            state.historyIndex--;
            const snapshot = state.history[state.historyIndex];
            if (snapshot) {
              restoreSnapshot(state, snapshot);
            }

            eventBus.emit(StoreEventType.HISTORY_CHANGED, {
              canUndo: state.historyIndex > 0,
              canRedo: state.historyIndex < state.history.length - 1,
            });
          }),

        redo: () =>
          set((state) => {
            if (state.historyIndex >= state.history.length - 1) return;

            state.historyIndex++;
            const snapshot = state.history[state.historyIndex];
            if (snapshot) {
              restoreSnapshot(state, snapshot);
            }

            eventBus.emit(StoreEventType.HISTORY_CHANGED, {
              canUndo: state.historyIndex > 0,
              canRedo: state.historyIndex < state.history.length - 1,
            });
          }),

        clearHistory: () =>
          set((state) => {
            state.history = [];
            state.historyIndex = -1;

            eventBus.emit(StoreEventType.HISTORY_CHANGED, {
              canUndo: false,
              canRedo: false,
            });
          }),

        // Batch update actions
        startBatchUpdate: () =>
          set((state) => {
            state.isBatchUpdate = true;
            eventBus.emit(StoreEventType.BATCH_UPDATE_START, {});
          }),

        endBatchUpdate: () =>
          set((state) => {
            state.isBatchUpdate = false;
            state.pushToHistory();
            eventBus.emit(StoreEventType.BATCH_UPDATE_END, {});
          }),

        batchUpdate: (fn: () => void) => {
          get().startBatchUpdate();
          try {
            fn();
          } finally {
            get().endBatchUpdate();
          }
        },

        // Utility actions
        reset: () =>
          set((state) => {
            Object.assign(state, createInitialState());
          }),

        importState: (importedState: Partial<CanvasState>) =>
          set((state) => {
            if (importedState.elements) {
              (state.elements as any) = { ...importedState.elements };
            }
            if (importedState.rootElementIds) {
              state.rootElementIds = [...importedState.rootElementIds];
            }
            if (importedState.selectedElementIds) {
              state.selectedElementIds = [...importedState.selectedElementIds];
            }
            if (importedState.clipboard) {
              (state.clipboard as any) = [...importedState.clipboard];
            }

            state.pushToHistory();
          }),

        exportState: (): CanvasState => {
          const state = get();
          return {
            elements: state.elements,
            rootElementIds: state.rootElementIds,
            selectedElementIds: state.selectedElementIds,
            clipboard: state.clipboard,
            history: {
              past: state.history.slice(0, state.historyIndex) as any,
              future: state.history.slice(state.historyIndex + 1) as any,
            },
          };
        },
      }))
    ),
    { name: 'ArtemisStore' }
  )
);

/**
 * Hook to subscribe to store events with type safety
 */
export const useStoreEvent = <T extends StoreEventType>(
  eventType: T,
  listener: EventListener<T>
): void => {
  useEffect(() => {
    const unsubscribe = eventBus.subscribe(eventType, listener);
    return unsubscribe;
  }, [eventType, listener]);
};

/**
 * Selector hooks for performance
 */
export const useElements = () => useStore((state) => state.elements);
export const useSelectedElements = () => useStore((state) => state.getSelectedElements());
export const useRootElements = () => useStore((state) => state.getRootElements());
export const useCanUndo = () => useStore((state) => state.canUndo());
export const useCanRedo = () => useStore((state) => state.canRedo());
