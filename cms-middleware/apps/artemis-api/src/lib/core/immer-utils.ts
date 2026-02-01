/**
 * @file immer-utils.ts
 * @description Immer utility functions for immutable state updates
 */

import { produce, enableMapSet, castDraft, current } from 'immer';
import type { Draft } from 'immer';

// Enable Map and Set support in Immer
enableMapSet();

/**
 * Create a new state with Immer producer
 */
export function createState<T>(initialState: T): T {
  return produce(initialState, () => {});
}

/**
 * Update state immutably with Immer
 */
export function updateState<T>(
  state: T,
  updater: (draft: Draft<T>) => void
): T {
  return produce(state, updater);
}

/**
 * Safely cast a value to Draft type
 */
export { castDraft, current };

/**
 * Batch update multiple operations
 */
export function batch<T>(
  state: T,
  operations: ((draft: Draft<T>) => void)[]
): T {
  return produce(state, (draft) => {
    operations.forEach((op) => op(draft));
  });
}

/**
 * Create a reducer with Immer
 */
export function createReducer<S, A>(
  initialState: S,
  handlers: Record<string, (draft: Draft<S>, action: A) => void>
) {
  return (state: S = initialState, action: A & { type: string }): S => {
    const handler = handlers[action.type];
    if (handler) {
      return produce(state, (draft) => handler(draft, action));
    }
    return state;
  };
}

// Re-export produce for direct use
export { produce };
