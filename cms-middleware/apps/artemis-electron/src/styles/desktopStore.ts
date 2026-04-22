// src/stores/desktopStore.ts
import { create } from 'zustand';
import { ComponentType } from 'react';

// Defines the structure for a single window instance
export interface WindowInstance {
  id: string; // Unique identifier for the window
  appId: string; // Identifier for the type of app (e.g., 'code-editor')
  title: string; // Window title
  position: { x: number; y: number };
  size: { width: number; height: number };
  zIndex: number;
  isMinimized: boolean;
  isMaximized: boolean;
  isFocused: boolean;
}

// Defines the state structure for the entire desktop environment
interface DesktopState {
  windows: WindowInstance[];
  nextZIndex: number;
  focusedWindowId: string | null;
  apps: Record<string, {
      name: string;
      component: ComponentType<any>; // The React component to render
      defaultSize?: { width: number; height: number };
  }>;
}

// Defines the actions that can be performed on the state
interface DesktopActions {
  registerApp: (appId: string, name: string, component: ComponentType<any>, defaultSize?: { width: number; height: number }) => void;
  openWindow: (appId: string, initialProps?: Partial<WindowInstance>) => void;
  closeWindow: (id: string) => void;
  focusWindow: (id: string) => void;
  updateWindow: (id: string, updates: Partial<WindowInstance>) => void;
  // ... other actions like minimize, maximize, etc.
}

let windowCounter = 0;

export const useDesktopStore = create<DesktopState & DesktopActions>((set, get) => ({
  windows: [],
  nextZIndex: 100, // Starting z-index
  focusedWindowId: null,
  apps: {},

  registerApp: (appId, name, component, defaultSize = { width: 800, height: 600 }) => {
    set((state) => ({
      apps: {
        ...state.apps,
        [appId]: { name, component, defaultSize },
      },
    }));
  },

  openWindow: (appId, initialProps) => {
    const { apps, nextZIndex } = get();
    const appConfig = apps[appId];
    if (!appConfig) {
      console.error(`App with ID "${appId}" not registered.`);
      return;
    }

    const newWindow: WindowInstance = {
      id: `window-${Date.now()}-${windowCounter++}`,
      appId: appId,
      title: appConfig.name,
      position: { x: 50 + (get().windows.length % 10) * 30, y: 50 + (get().windows.length % 10) * 30 },
      size: appConfig.defaultSize,
      zIndex: nextZIndex,
      isMinimized: false,
      isMaximized: false,
      isFocused: true,
      ...initialProps,
    };

    set((state) => ({
      windows: [
        // Unfocus all other windows
        ...state.windows.map(w => ({ ...w, isFocused: false })),
        newWindow,
      ],
      nextZIndex: state.nextZIndex + 1,
      focusedWindowId: newWindow.id,
    }));
  },

  closeWindow: (id) => {
    set((state) => ({
      windows: state.windows.filter((w) => w.id !== id),
      focusedWindowId: state.focusedWindowId === id ? null : state.focusedWindowId,
    }));
  },

  focusWindow: (id) => {
    const { windows, nextZIndex, focusedWindowId } = get();
    if (focusedWindowId === id) return; // Already focused

    set((state) => ({
      windows: state.windows.map((w) => ({
        ...w,
        isFocused: w.id === id,
        // Bring the focused window to the front
        zIndex: w.id === id ? nextZIndex : w.zIndex,
      })),
      nextZIndex: state.nextZIndex + 1,
      focusedWindowId: id,
    }));
  },

  updateWindow: (id, updates) => {
    set((state) => ({
      windows: state.windows.map((w) => (w.id === id ? { ...w, ...updates } : w)),
    }));
  },
}));
