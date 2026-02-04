/**
 * @fileoverview Example Frontend Implementation
 * @description Shows how to integrate the Reverse-Plugin Engine in your React/Next.js app
 */

import React, { useEffect, useState } from 'react';
import io, { Socket } from 'socket.io-client';

// ==========================================
// Types
// ==========================================

interface Plugin {
  id: string;
  manifest: {
    name: string;
    displayName: string;
    version: string;
    description?: string;
    category: string;
    tags?: string[];
  };
  path: string;
  status: 'active' | 'error' | 'loading';
  addedAt: string;
}

interface PluginEvent {
  type: 'PLUGIN_ADDED' | 'PLUGIN_REMOVED' | 'PLUGIN_UPDATED';
  plugin: {
    id: string;
    name: string;
    description?: string;
    category: string;
    version: string;
    path: string;
    status: string;
    timestamp: string;
  };
}

// ==========================================
// Custom Hook: usePluginRegistry
// ==========================================

export function usePluginRegistry() {
  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  // Fetch initial plugins
  useEffect(() => {
    async function fetchPlugins() {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/plugins/live-registry`
        );
        const data = await response.json();

        if (data.success) {
          setPlugins(data.plugins);
        } else {
          setError('Failed to fetch plugins');
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchPlugins();
  }, []);

  // Setup WebSocket connection
  useEffect(() => {
    const ws = io(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3100', {
      transports: ['websocket', 'polling'],
    });

    ws.on('connect', () => {
      console.log('[Artemis] WebSocket connected');
      setConnected(true);
    });

    ws.on('disconnect', () => {
      console.log('[Artemis] WebSocket disconnected');
      setConnected(false);
    });

    ws.on('plugin-event', (event: PluginEvent) => {
      console.log('[Artemis] Plugin event:', event);

      switch (event.type) {
        case 'PLUGIN_ADDED':
          // Add new plugin to list
          setPlugins((prev) => {
            // Avoid duplicates
            if (prev.some((p) => p.id === event.plugin.id)) {
              return prev;
            }

            // Convert event plugin to full Plugin type
            const newPlugin: Plugin = {
              id: event.plugin.id,
              manifest: {
                name: event.plugin.id,
                displayName: event.plugin.name,
                version: event.plugin.version,
                description: event.plugin.description,
                category: event.plugin.category,
              },
              path: event.plugin.path,
              status: event.plugin.status as any,
              addedAt: event.plugin.timestamp,
            };

            return [...prev, newPlugin];
          });
          break;

        case 'PLUGIN_REMOVED':
          // Remove plugin from list
          setPlugins((prev) => prev.filter((p) => p.id !== event.plugin.id));
          break;

        case 'PLUGIN_UPDATED':
          // Update existing plugin
          setPlugins((prev) =>
            prev.map((p) => {
              if (p.id === event.plugin.id) {
                return {
                  ...p,
                  manifest: {
                    ...p.manifest,
                    displayName: event.plugin.name,
                    version: event.plugin.version,
                    description: event.plugin.description,
                  },
                };
              }
              return p;
            })
          );
          break;
      }
    });

    setSocket(ws);

    return () => {
      ws.disconnect();
    };
  }, []);

  return {
    plugins,
    loading,
    error,
    socket,
    connected,
    refresh: async () => {
      setLoading(true);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/plugins/live-registry`
      );
      const data = await response.json();
      setPlugins(data.plugins);
      setLoading(false);
    },
  };
}

// ==========================================
// Component: ComponentSidebar
// ==========================================

export function ComponentSidebar() {
  const { plugins, loading, error, connected, refresh } = usePluginRegistry();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Filter plugins
  const filteredPlugins = plugins.filter((plugin) => {
    const matchesSearch =
      searchQuery === '' ||
      plugin.manifest.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      plugin.manifest.description?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory =
      selectedCategory === 'all' || plugin.manifest.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  // Get unique categories
  const categories = ['all', ...Array.from(new Set(plugins.map((p) => p.manifest.category)))];

  if (loading) {
    return (
      <div className="sidebar loading">
        <div className="spinner">Loading plugins...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="sidebar error">
        <p>Error loading plugins: {error}</p>
        <button onClick={refresh}>Retry</button>
      </div>
    );
  }

  return (
    <div className="sidebar">
      {/* Header */}
      <div className="sidebar-header">
        <h2>Components</h2>
        <div className="status-indicator">
          <span className={`dot ${connected ? 'connected' : 'disconnected'}`} />
          <span className="text">{connected ? 'Live' : 'Offline'}</span>
        </div>
      </div>

      {/* Search */}
      <div className="search-box">
        <input
          type="text"
          placeholder="Search components..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Category Filter */}
      <div className="category-tabs">
        {categories.map((category) => (
          <button
            key={category}
            className={`tab ${selectedCategory === category ? 'active' : ''}`}
            onClick={() => setSelectedCategory(category)}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Plugin List */}
      <div className="plugin-list">
        {filteredPlugins.length === 0 ? (
          <p className="empty-state">No plugins found</p>
        ) : (
          filteredPlugins.map((plugin) => (
            <PluginCard key={plugin.id} plugin={plugin} />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="sidebar-footer">
        <button onClick={refresh} className="btn-refresh">
          🔄 Refresh
        </button>
        <UploadButton />
      </div>
    </div>
  );
}

// ==========================================
// Component: PluginCard
// ==========================================

interface PluginCardProps {
  plugin: Plugin;
}

function PluginCard({ plugin }: PluginCardProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragStart = (e: React.DragEvent) => {
    setIsDragging(true);
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('application/json', JSON.stringify(plugin));
  };

  const handleDragEnd = () => {
    setIsDragging(false);
  };

  return (
    <div
      className={`plugin-card ${isDragging ? 'dragging' : ''} ${plugin.status}`}
      draggable
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="plugin-icon">
        {plugin.manifest.category === 'ui' && '🎨'}
        {plugin.manifest.category === 'layout' && '📐'}
        {plugin.manifest.category === 'form' && '📝'}
        {plugin.manifest.category === 'data' && '📊'}
        {plugin.manifest.category === 'feedback' && '💬'}
      </div>

      <div className="plugin-info">
        <h4 className="plugin-name">{plugin.manifest.displayName}</h4>
        {plugin.manifest.description && (
          <p className="plugin-description">{plugin.manifest.description}</p>
        )}
        <div className="plugin-meta">
          <span className="category">{plugin.manifest.category}</span>
          <span className="version">v{plugin.manifest.version}</span>
        </div>
      </div>

      {plugin.status === 'error' && <div className="error-badge">⚠️</div>}
    </div>
  );
}

// ==========================================
// Component: UploadButton
// ==========================================

function UploadButton() {
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string>('');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadStatus('Uploading...');

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('version', '1.0.0');
      formData.append('author', 'User');

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/plugins/upload`,
        {
          method: 'POST',
          body: formData,
        }
      );

      const data = await response.json();

      if (data.success) {
        setUploadStatus(`✅ ${data.plugin.name} added!`);
        setTimeout(() => setUploadStatus(''), 3000);
      } else {
        setUploadStatus(`❌ Upload failed`);
      }
    } catch (error: any) {
      setUploadStatus(`❌ ${error.message}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="upload-button">
      <label htmlFor="file-upload" className="btn-upload">
        {uploading ? '⏳' : '📤'} Upload Component
      </label>
      <input
        id="file-upload"
        type="file"
        accept=".tsx,.jsx,.ts,.js"
        onChange={handleFileUpload}
        style={{ display: 'none' }}
      />
      {uploadStatus && <p className="upload-status">{uploadStatus}</p>}
    </div>
  );
}

// ==========================================
// Component: Canvas (Drop Target)
// ==========================================

export function Canvas() {
  const [droppedPlugins, setDroppedPlugins] = useState<Plugin[]>([]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const data = e.dataTransfer.getData('application/json');
    const plugin: Plugin = JSON.parse(data);

    setDroppedPlugins((prev) => [...prev, plugin]);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  return (
    <div
      className="canvas"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      <h2>Visual Editor</h2>
      <div className="canvas-content">
        {droppedPlugins.length === 0 ? (
          <p className="empty-canvas">Drop components here</p>
        ) : (
          droppedPlugins.map((plugin, index) => (
            <div key={index} className="dropped-plugin">
              <h3>{plugin.manifest.displayName}</h3>
              <p>Plugin dropped from sidebar</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ==========================================
// Main App Layout
// ==========================================

export default function ArtemisEditor() {
  return (
    <div className="artemis-editor">
      <ComponentSidebar />
      <Canvas />
    </div>
  );
}

// ==========================================
// CSS (Tailwind or CSS Modules)
// ==========================================

/*
.artemis-editor {
  display: flex;
  height: 100vh;
}

.sidebar {
  width: 300px;
  border-right: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
}

.sidebar-header {
  padding: 16px;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.status-indicator {
  display: flex;
  align-items: center;
  gap: 6px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.dot.connected {
  background-color: #10b981;
}

.dot.disconnected {
  background-color: #ef4444;
}

.search-box {
  padding: 16px;
}

.search-box input {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
}

.category-tabs {
  display: flex;
  gap: 8px;
  padding: 0 16px;
  overflow-x: auto;
}

.tab {
  padding: 6px 12px;
  border: none;
  background: #f3f4f6;
  border-radius: 6px;
  cursor: pointer;
}

.tab.active {
  background: #3b82f6;
  color: white;
}

.plugin-list {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
}

.plugin-card {
  display: flex;
  gap: 12px;
  padding: 12px;
  margin-bottom: 8px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  cursor: grab;
  transition: all 0.2s;
}

.plugin-card:hover {
  border-color: #3b82f6;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.plugin-card.dragging {
  opacity: 0.5;
  cursor: grabbing;
}

.canvas {
  flex: 1;
  padding: 32px;
  background: #f9fafb;
}

.canvas-content {
  min-height: 400px;
  border: 2px dashed #d1d5db;
  border-radius: 8px;
  padding: 32px;
}

.empty-canvas {
  text-align: center;
  color: #9ca3af;
  font-size: 18px;
}
*/
