import React, { createContext, useContext, useState } from 'react';

/**
 * Plugin Context for Visual Editor
 * 
 * Provides plugin injection capabilities directly in the visual editor
 * Allows right-click context menu to inject logic into components
 */

interface PluginInjection {
  elementId: string;
  pluginId: string;
  hookName: string;
  config: Record<string, any>;
}

interface PluginContextType {
  activeInjections: PluginInjection[];
  availablePlugins: any[];
  showPluginMenu: boolean;
  selectedElement: any;
  injectPlugin: (elementId: string, pluginId: string, hookName: string, config: any) => void;
  removeInjection: (elementId: string, pluginId: string) => void;
  openPluginMenu: (element: any, position: { x: number; y: number }) => void;
  closePluginMenu: () => void;
}

const PluginContext = createContext<PluginContextType | undefined>(undefined);

export const PluginProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeInjections, setActiveInjections] = useState<PluginInjection[]>([]);
  const [availablePlugins, setAvailablePlugins] = useState<any[]>([]);
  const [showPluginMenu, setShowPluginMenu] = useState(false);
  const [selectedElement, setSelectedElement] = useState<any>(null);
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });

  const injectPlugin = (elementId: string, pluginId: string, hookName: string, config: any) => {
    const injection: PluginInjection = {
      elementId,
      pluginId,
      hookName,
      config
    };

    setActiveInjections(prev => [...prev, injection]);

    // TODO: Call Logic-Bridge (ALB) to update AST
    console.log('Injecting plugin:', injection);
    
    // Trigger AST update via API
    fetch('/api/logic-bridge/inject', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        elementId,
        pluginId,
        hookName,
        config
      })
    })
      .then(res => res.json())
      .then(data => console.log('AST updated:', data))
      .catch(err => console.error('Failed to update AST:', err));
  };

  const removeInjection = (elementId: string, pluginId: string) => {
    setActiveInjections(prev =>
      prev.filter(inj => !(inj.elementId === elementId && inj.pluginId === pluginId))
    );

    // TODO: Call ALB to remove from AST
    console.log('Removing injection:', elementId, pluginId);
  };

  const openPluginMenu = (element: any, position: { x: number; y: number }) => {
    setSelectedElement(element);
    setMenuPosition(position);
    setShowPluginMenu(true);

    // Load available plugins
    fetch('/api/plugins?status=active')
      .then(res => res.json())
      .then(data => setAvailablePlugins(data.plugins || []))
      .catch(err => console.error('Failed to load plugins:', err));
  };

  const closePluginMenu = () => {
    setShowPluginMenu(false);
    setSelectedElement(null);
  };

  return (
    <PluginContext.Provider
      value={{
        activeInjections,
        availablePlugins,
        showPluginMenu,
        selectedElement,
        injectPlugin,
        removeInjection,
        openPluginMenu,
        closePluginMenu
      }}
    >
      {children}
      {showPluginMenu && (
        <PluginContextMenu position={menuPosition} />
      )}
    </PluginContext.Provider>
  );
};

export const usePlugin = () => {
  const context = useContext(PluginContext);
  if (!context) {
    throw new Error('usePlugin must be used within PluginProvider');
  }
  return context;
};

/**
 * Plugin Context Menu Component
 */
const PluginContextMenu: React.FC<{ position: { x: number; y: number } }> = ({ position }) => {
  const { availablePlugins, selectedElement, injectPlugin, closePluginMenu } = usePlugin();
  const [selectedPlugin, setSelectedPlugin] = useState<any>(null);
  const [selectedHook, setSelectedHook] = useState<string>('');

  const handleInject = () => {
    if (!selectedPlugin || !selectedHook) {
      alert('Please select a plugin and hook');
      return;
    }

    injectPlugin(
      selectedElement.id,
      selectedPlugin.id,
      selectedHook,
      {} // Config can be set later
    );

    closePluginMenu();
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40"
        onClick={closePluginMenu}
      />

      {/* Menu */}
      <div
        className="fixed z-50 bg-card border border-border rounded-lg shadow-xl min-w-80 max-w-md"
        style={{
          left: position.x,
          top: position.y
        }}
      >
        <div className="border-b border-border p-4">
          <h3 className="font-semibold text-foreground">Inject Logic Plugin</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Element: <span className="font-mono">{selectedElement?.tagName}</span>
          </p>
        </div>

        <div className="p-4 space-y-4">
          {/* Plugin Selection */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">
              Select Plugin
            </label>
            <div className="space-y-2 max-h-48 overflow-auto">
              {availablePlugins.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active plugins available</p>
              ) : (
                availablePlugins.map(plugin => (
                  <button
                    key={plugin.id}
                    onClick={() => {
                      setSelectedPlugin(plugin);
                      setSelectedHook('');
                    }}
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      selectedPlugin?.id === plugin.id
                        ? 'border-primary bg-primary/10'
                        : 'border-border bg-background hover:bg-muted'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{plugin.icon}</span>
                      <div className="flex-1">
                        <div className="font-medium text-foreground text-sm">{plugin.name}</div>
                        <div className="text-xs text-muted-foreground">{plugin.type}</div>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Hook Selection */}
          {selectedPlugin && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Select Hook
              </label>
              <select
                value={selectedHook}
                onChange={(e) => setSelectedHook(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary text-sm"
              >
                <option value="">-- Choose a hook --</option>
                {selectedPlugin.hooks?.map((hook: any) => (
                  <option key={hook.name} value={hook.name}>
                    {hook.name}
                  </option>
                ))}
              </select>
              {selectedHook && (
                <p className="text-xs text-muted-foreground mt-2">
                  {selectedPlugin.hooks?.find((h: any) => h.name === selectedHook)?.description}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-border p-4 flex justify-end gap-2">
          <button
            onClick={closePluginMenu}
            className="px-4 py-2 rounded-lg border border-border bg-background hover:bg-muted text-foreground text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleInject}
            disabled={!selectedPlugin || !selectedHook}
            className="px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-white text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Inject Plugin
          </button>
        </div>
      </div>
    </>
  );
};

export default PluginContext;
