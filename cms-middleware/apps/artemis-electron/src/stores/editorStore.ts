/**
 * Artemis Editor Store
 * Zustand store for managing editor state with backend synchronization
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { devtools } from 'zustand/middleware';
import { artemisAPI } from '../services/api';

interface Element {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  props: Record<string, any>;
  children?: Element[];
  styles?: Record<string, any>;
  classes?: string[];
  eventLogic?: Record<string, any>;
}

interface SnapGuide {
  type: 'horizontal' | 'vertical';
  position: number;
  elementIds: string[];
}

interface SnappingState {
  enabled: boolean;
  threshold: number;
  guides: SnapGuide[];
  activeSnap: {
    x: number | null;
    y: number | null;
  } | null;
}

interface PublishStatus {
  isPublishing: boolean;
  progress: number;
  stage: 'idle' | 'codegen' | 'disk-write' | 'registry' | 'hmr' | 'complete' | 'error';
  message: string;
  warnings: string[];
  errors: string[];
}

interface EditorState {
  // Canvas State
  elements: Element[];
  selectedElements: string[];
  clipboard: Element[];
  
  // History
  history: {
    past: Element[][];
    present: Element[];
    future: Element[][];
  };
  canUndo: boolean;
  canRedo: boolean;
  
  // Snapping & Guides
  snapping: SnappingState;
  
  // Property Inspector
  inspectorOpen: boolean;
  inspectorElement: Element | null;
  availableProperties: Record<string, any>;
  
  // Logic Binding
  logicPanelOpen: boolean;
  availablePlugins: any[];
  
  // Publish Status
  publishStatus: PublishStatus;
  
  // HMR
  hmrConnected: boolean;
  livePreviewEnabled: boolean;
  
  // UI State
  zoomLevel: number;
  gridVisible: boolean;
  deviceMode: 'mobile' | 'tablet' | 'desktop';
  
  // Loading
  isLoading: boolean;
  error: string | null;
}

interface EditorActions {
  // Element Management
  addElement: (element: Element) => Promise<void>;
  updateElement: (id: string, updates: Partial<Element>) => Promise<void>;
  deleteElement: (id: string) => Promise<void>;
  selectElements: (ids: string[]) => void;
  moveElement: (id: string, x: number, y: number) => Promise<void>;
  resizeElement: (id: string, width: number, height: number) => Promise<void>;
  
  // History
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  addToHistory: () => void;
  
  // Snapping
  enableSnapping: (enabled: boolean) => void;
  updateSnapGuides: (elementId: string, x: number, y: number) => Promise<void>;
  clearSnapGuides: () => void;
  
  // Property Inspector
  openInspector: (element: Element) => Promise<void>;
  closeInspector: () => void;
  updateProperty: (property: string, value: any) => Promise<void>;
  
  // Logic Binding
  openLogicPanel: (element: Element) => Promise<void>;
  closeLogicPanel: () => void;
  bindAction: (eventType: string, pluginId: string, config: any) => Promise<void>;
  
  // Publish
  publish: () => Promise<void>;
  preview: () => Promise<void>;
  
  // HMR
  connectHMR: () => void;
  disconnectHMR: () => void;
  toggleLivePreview: () => void;
  
  // Canvas State
  loadCanvas: () => Promise<void>;
  saveCanvas: () => Promise<void>;
  clearCanvas: () => Promise<void>;
  
  // UI
  setZoom: (level: number) => void;
  toggleGrid: () => void;
  setDeviceMode: (mode: 'mobile' | 'tablet' | 'desktop') => void;
}

export const useEditorStore = create<EditorState & EditorActions>()(
  devtools(
    immer((set, get) => ({
      // Initial State
      elements: [],
      selectedElements: [],
      clipboard: [],
      
      history: {
        past: [],
        present: [],
        future: [],
      },
      canUndo: false,
      canRedo: false,
      
      snapping: {
        enabled: true,
        threshold: 8,
        guides: [],
        activeSnap: null,
      },
      
      inspectorOpen: false,
      inspectorElement: null,
      availableProperties: {},
      
      logicPanelOpen: false,
      availablePlugins: [],
      
      publishStatus: {
        isPublishing: false,
        progress: 0,
        stage: 'idle',
        message: '',
        warnings: [],
        errors: [],
      },
      
      hmrConnected: false,
      livePreviewEnabled: false,
      
      zoomLevel: 100,
      gridVisible: true,
      deviceMode: 'desktop',
      
      isLoading: false,
      error: null,
      
      // Actions
      addElement: async (element) => {
        try {
          const result = await artemisAPI.addElement(element);
          set((state) => {
            state.elements.push(result.element);
          });
        } catch (error: any) {
          set({ error: error.message });
        }
      },
      
      updateElement: async (id, updates) => {
        try {
          await artemisAPI.updateElement(id, updates);
          set((state) => {
            const index = state.elements.findIndex((el) => el.id === id);
            if (index !== -1) {
              state.elements[index] = { ...state.elements[index], ...updates };
            }
          });
        } catch (error: any) {
          set({ error: error.message });
        }
      },
      
      deleteElement: async (id) => {
        try {
          await artemisAPI.deleteElement(id);
          set((state) => {
            state.elements = state.elements.filter((el) => el.id !== id);
            state.selectedElements = state.selectedElements.filter((elId) => elId !== id);
          });
        } catch (error: any) {
          set({ error: error.message });
        }
      },
      
      selectElements: (ids) => {
        set({ selectedElements: ids });
      },
      
      moveElement: async (id, x, y) => {
        const { snapping, updateElement } = get();
        
        // Apply snapping if enabled
        let finalX = x;
        let finalY = y;
        
        if (snapping.enabled && snapping.activeSnap) {
          if (snapping.activeSnap.x !== null) finalX = snapping.activeSnap.x;
          if (snapping.activeSnap.y !== null) finalY = snapping.activeSnap.y;
        }
        
        await updateElement(id, { x: finalX, y: finalY });
      },
      
      resizeElement: async (id, width, height) => {
        await get().updateElement(id, { width, height });
      },
      
      undo: async () => {
        set((state) => {
          if (state.history.past.length > 0) {
            const previous = state.history.past[state.history.past.length - 1];
            state.history.future.unshift(state.history.present);
            state.history.present = previous;
            state.history.past.pop();
            state.elements = previous;
            state.canUndo = state.history.past.length > 0;
            state.canRedo = true;
          }
        });
      },
      
      redo: async () => {
        set((state) => {
          if (state.history.future.length > 0) {
            const next = state.history.future[0];
            state.history.past.push(state.history.present);
            state.history.present = next;
            state.history.future.shift();
            state.elements = next;
            state.canUndo = true;
            state.canRedo = state.history.future.length > 0;
          }
        });
      },
      
      addToHistory: () => {
        set((state) => {
          state.history.past.push(state.history.present);
          state.history.present = JSON.parse(JSON.stringify(state.elements));
          state.history.future = [];
          state.canUndo = true;
          state.canRedo = false;
        });
      },
      
      enableSnapping: (enabled) => {
        set((state) => {
          state.snapping.enabled = enabled;
        });
      },
      
      updateSnapGuides: async (elementId, x, y) => {
        const { snapping, elements } = get();
        
        if (!snapping.enabled) return;
        
        try {
          // Call backend snap-realtime endpoint
          const response = await artemisAPI.request('/api/canvas/snap-realtime', {
            method: 'POST',
            body: JSON.stringify({
              elementId,
              position: { x, y },
              elements: elements.filter((el) => el.id !== elementId),
              threshold: snapping.threshold,
            }),
          });
          
          set((state) => {
            state.snapping.guides = response.guides || [];
            state.snapping.activeSnap = response.snappedPosition || null;
          });
        } catch (error: any) {
          console.error('Snap update failed:', error);
        }
      },
      
      clearSnapGuides: () => {
        set((state) => {
          state.snapping.guides = [];
          state.snapping.activeSnap = null;
        });
      },
      
      openInspector: async (element) => {
        try {
          // Fetch available properties from backend registry
          const response = await artemisAPI.request(`/api/components/registry/${element.type}`);
          
          set({
            inspectorOpen: true,
            inspectorElement: element,
            availableProperties: response.properties || {},
          });
        } catch (error: any) {
          set({ error: error.message });
        }
      },
      
      closeInspector: () => {
        set({
          inspectorOpen: false,
          inspectorElement: null,
          availableProperties: {},
        });
      },
      
      updateProperty: async (property, value) => {
        const { inspectorElement, updateElement } = get();
        
        if (!inspectorElement) return;
        
        const updates: Record<string, any> = {};
        
        // Handle different property types
        if (property.startsWith('style.')) {
          const styleKey = property.replace('style.', '');
          updates.styles = {
            ...(inspectorElement.styles || {}),
            [styleKey]: value,
          };
        } else if (property.startsWith('class.')) {
          const className = property.replace('class.', '');
          const classes = inspectorElement.classes || [];
          updates.classes = classes.includes(className)
            ? classes.filter((c) => c !== className)
            : [...classes, className];
        } else {
          updates.props = {
            ...(inspectorElement.props || {}),
            [property]: value,
          };
        }
        
        await updateElement(inspectorElement.id, updates);
        
        // Update inspector element
        set((state) => {
          if (state.inspectorElement) {
            state.inspectorElement = {
              ...state.inspectorElement,
              ...updates,
            };
          }
        });
      },
      
      openLogicPanel: async (element) => {
        try {
          // Fetch available logic plugins
          const response = await artemisAPI.request('/api/plugins/logic');
          
          set({
            logicPanelOpen: true,
            inspectorElement: element,
            availablePlugins: response.plugins || [],
          });
        } catch (error: any) {
          set({ error: error.message });
        }
      },
      
      closeLogicPanel: () => {
        set({
          logicPanelOpen: false,
          availablePlugins: [],
        });
      },
      
      bindAction: async (eventType, pluginId, config) => {
        const { inspectorElement, updateElement } = get();
        
        if (!inspectorElement) return;
        
        const eventLogic = {
          ...(inspectorElement.eventLogic || {}),
          [eventType]: {
            pluginId,
            config,
          },
        };
        
        await updateElement(inspectorElement.id, { eventLogic });
        
        set((state) => {
          if (state.inspectorElement) {
            state.inspectorElement.eventLogic = eventLogic;
          }
        });
      },
      
      publish: async () => {
        set((state) => {
          state.publishStatus.isPublishing = true;
          state.publishStatus.progress = 0;
          state.publishStatus.stage = 'codegen';
          state.publishStatus.message = 'Starting build...';
        });
        
        try {
          const { elements } = get();
          
          // Call publish endpoint with progress tracking
          const response = await artemisAPI.request('/api/publish/publish', {
            method: 'POST',
            body: JSON.stringify({ elements }),
          });
          
          // Simulate progress updates (in real scenario, use WebSocket or polling)
          set((state) => {
            state.publishStatus.progress = 25;
            state.publishStatus.stage = 'disk-write';
            state.publishStatus.message = 'Writing files to disk...';
          });
          
          await new Promise(resolve => setTimeout(resolve, 500));
          
          set((state) => {
            state.publishStatus.progress = 50;
            state.publishStatus.stage = 'registry';
            state.publishStatus.message = 'Updating component registry...';
          });
          
          await new Promise(resolve => setTimeout(resolve, 500));
          
          set((state) => {
            state.publishStatus.progress = 75;
            state.publishStatus.stage = 'hmr';
            state.publishStatus.message = 'Broadcasting HMR updates...';
          });
          
          await new Promise(resolve => setTimeout(resolve, 500));
          
          set((state) => {
            state.publishStatus.progress = 100;
            state.publishStatus.stage = 'complete';
            state.publishStatus.message = 'Build complete!';
            state.publishStatus.warnings = response.warnings || [];
            state.publishStatus.errors = response.errors || [];
          });
          
          // Check for memory leak warnings
          if (response.memoryLeakDetected) {
            set((state) => {
              state.publishStatus.warnings.push(
                `⚠️ Memory Leak Detected: ${response.memoryLeakDetails}`
              );
            });
          }
          
          setTimeout(() => {
            set((state) => {
              state.publishStatus.isPublishing = false;
            });
          }, 2000);
          
        } catch (error: any) {
          set((state) => {
            state.publishStatus.stage = 'error';
            state.publishStatus.message = error.message;
            state.publishStatus.errors.push(error.message);
            state.publishStatus.isPublishing = false;
          });
        }
      },
      
      preview: async () => {
        try {
          const { elements } = get();
          await artemisAPI.request('/api/publish/preview', {
            method: 'POST',
            body: JSON.stringify({ elements }),
          });
        } catch (error: any) {
          set({ error: error.message });
        }
      },
      
      connectHMR: () => {
        // Connect to HMR WebSocket
        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${wsProtocol}//${window.location.host}/hmr`);
        
        ws.onopen = () => {
          set({ hmrConnected: true });
        };
        
        ws.onmessage = (event) => {
          const data = JSON.parse(event.data);
          
          if (data.type === 'component-updated') {
            // Handle component update
            set((state) => {
              const index = state.elements.findIndex((el) => el.id === data.componentId);
              if (index !== -1) {
                state.elements[index] = { ...state.elements[index], ...data.updates };
              }
            });
          }
        };
        
        ws.onclose = () => {
          set({ hmrConnected: false });
        };
      },
      
      disconnectHMR: () => {
        set({ hmrConnected: false });
      },
      
      toggleLivePreview: () => {
        set((state) => {
          state.livePreviewEnabled = !state.livePreviewEnabled;
        });
      },
      
      loadCanvas: async () => {
        try {
          set({ isLoading: true });
          const response = await artemisAPI.getCanvasState();
          set({
            elements: response.elements || [],
            isLoading: false,
          });
        } catch (error: any) {
          set({ error: error.message, isLoading: false });
        }
      },
      
      saveCanvas: async () => {
        try {
          const { elements } = get();
          await artemisAPI.updateCanvasState({ elements });
        } catch (error: any) {
          set({ error: error.message });
        }
      },
      
      clearCanvas: async () => {
        try {
          await artemisAPI.clearCanvas();
          set({ elements: [], selectedElements: [] });
        } catch (error: any) {
          set({ error: error.message });
        }
      },
      
      setZoom: (level) => {
        set({ zoomLevel: level });
      },
      
      toggleGrid: () => {
        set((state) => {
          state.gridVisible = !state.gridVisible;
        });
      },
      
      setDeviceMode: (mode) => {
        set({ deviceMode: mode });
      },
    })),
    { name: 'ArtemisEditorStore' }
  )
);
