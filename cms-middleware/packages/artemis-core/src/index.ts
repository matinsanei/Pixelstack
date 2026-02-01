/**
 * @file index.ts
 * @description Main entry point for artemis-core package
 */

// Types
export * from './types';

// State Management
export { 
  useStore,
  useStoreEvent,
  useElements,
  useSelectedElements,
  useRootElements,
  useCanUndo,
  useCanRedo,
  StoreEventType
} from './store';
export type { StoreEvent, EventListener } from './store';

// Event System
export { EventType, eventBus } from './events';

// Utilities
export * from './utils';
export * from './utils/id';
