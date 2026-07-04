/**
 * @file GlobalTheme.jsx
 * @description Global Theme Configuration Panel
 * Live theme editor with WebSocket-based real-time preview
 * Part of Phase 24: Visual Theme-Switcher UI
 */

import React, { useState, useEffect } from 'react';
import {
  Palette, Save, RotateCcw, Eye, Code, Download,
  Layers, Type, Box, Zap, Check, AlertCircle
} from 'lucide-react';

/**
 * GlobalTheme Component
 */
export function GlobalTheme() {
  const [projectId] = useState('default'); // TODO: Get from context
  const [themes, setThemes] = useState([]);
  const [activeTheme, setActiveTheme] = useState(null);
  const [editingTokens, setEditingTokens] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const [livePreview, setLivePreview] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'success' | 'error'
  const [ws, setWs] = useState(null);

  // Load themes on mount
  useEffect(() => {
    loadThemes();
    loadActiveTheme();
    initWebSocket();

    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, []);

  /**
   * Initialize WebSocket for live preview
   */
  const initWebSocket = () => {
    try {
      const websocket = new WebSocket('ws://localhost:3001/ws/theme');
      
      websocket.onopen = () => {
        console.log('✅ WebSocket connected for live theme preview');
      };

      websocket.onerror = (error) => {
        console.error('WebSocket error:', error);
      };

      websocket.onclose = () => {
        console.log('WebSocket disconnected');
      };

      setWs(websocket);
    } catch (error) {
      console.error('Failed to initialize WebSocket:', error);
    }
  };

  /**
   * Load all themes
   */
  const loadThemes = async () => {
    try {
      const response = await fetch(`/api/themes/${projectId}`);
      const data = await response.json();
      
      if (data.success) {
        setThemes(data.data);
      }
    } catch (error) {
      console.error('Failed to load themes:', error);
    }
  };

  /**
   * Load active theme
   */
  const loadActiveTheme = async () => {
    try {
      const response = await fetch(`/api/themes/${projectId}/active`);
      const data = await response.json();
      
      if (data.success) {
        setActiveTheme(data.data);
        setEditingTokens(data.data.tokens);
      }
    } catch (error) {
      console.error('Failed to load active theme:', error);
    }
  };

  /**
   * Handle token change
   */
  const handleTokenChange = (category, key, value) => {
    const newTokens = {
      ...editingTokens,
      [category]: {
        ...editingTokens[category],
        [key]: value,
      },
    };

    setEditingTokens(newTokens);
    setIsDirty(true);

    // Send live preview update via WebSocket
    if (livePreview && ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'theme-update',
        projectId,
        tokens: newTokens,
      }));
    }
  };

  /**
   * Save theme
   */
  const handleSave = async () => {
    if (!activeTheme) return;

    setSaveStatus('saving');

    try {
      const response = await fetch(`/api/themes/${activeTheme.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tokens: editingTokens,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setActiveTheme(data.data);
        setIsDirty(false);
        setSaveStatus('success');

        setTimeout(() => setSaveStatus('idle'), 2000);
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error('Failed to save theme:', error);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 3000);
    }
  };

  /**
   * Reset to original
   */
  const handleReset = () => {
    if (activeTheme) {
      setEditingTokens(activeTheme.tokens);
      setIsDirty(false);
    }
  };

  /**
   * Export theme as CSS
   */
  const handleExportCSS = async () => {
    try {
      const response = await fetch(`/api/themes/${projectId}/css`);
      const css = await response.text();

      const blob = new Blob([css], { type: 'text/css' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `theme-${projectId}.css`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export CSS:', error);
    }
  };

  /**
   * Download theme provider
   */
  const handleDownloadProvider = async () => {
    try {
      const response = await fetch(`/api/themes/${projectId}/provider`);
      const component = await response.text();

      const blob = new Blob([component], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `theme-provider.tsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download provider:', error);
    }
  };

  if (!editingTokens) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Layers className="w-12 h-12 mx-auto mb-3 text-gray-400 animate-pulse" />
          <p className="text-gray-500">Loading theme...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <Palette className="w-6 h-6 text-blue-600" />
            <div>
              <h1 className="text-xl font-semibold text-gray-900">Global Theme</h1>
              <p className="text-sm text-gray-500">Design tokens for entire project</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Live Preview Toggle */}
            <label className="flex items-center gap-2 px-3 py-2 bg-gray-100 rounded-md cursor-pointer hover:bg-gray-200 transition">
              <input
                type="checkbox"
                checked={livePreview}
                onChange={(e) => setLivePreview(e.target.checked)}
                className="rounded"
              />
              <Eye className="w-4 h-4" />
              <span className="text-sm font-medium">Live Preview</span>
            </label>

            {/* Reset */}
            <button
              onClick={handleReset}
              disabled={!isDirty}
              className="p-2 text-gray-600 hover:bg-gray-100 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
              title="Reset"
            >
              <RotateCcw className="w-5 h-5" />
            </button>

            {/* Save */}
            <button
              onClick={handleSave}
              disabled={!isDirty || saveStatus === 'saving'}
              className={`flex items-center gap-2 px-4 py-2 rounded-md font-medium transition ${
                isDirty
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              {saveStatus === 'saving' ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Saving...
                </>
              ) : saveStatus === 'success' ? (
                <>
                  <Check className="w-4 h-4" />
                  Saved!
                </>
              ) : saveStatus === 'error' ? (
                <>
                  <AlertCircle className="w-4 h-4" />
                  Error
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Theme
                </>
              )}
            </button>
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex gap-2">
          <button
            onClick={handleExportCSS}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
          >
            <Code className="w-4 h-4" />
            Export CSS
          </button>
          <button
            onClick={handleDownloadProvider}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
          >
            <Download className="w-4 h-4" />
            Download Provider
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Colors Section */}
        <section className="bg-gray-50 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <Palette className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-gray-900">Colors</h2>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {Object.entries(editingTokens.colors).map(([key, value]) => (
              <div key={key} className="flex items-center gap-3">
                <input
                  type="color"
                  value={value}
                  onChange={(e) => handleTokenChange('colors', key, e.target.value)}
                  className="w-12 h-10 border border-gray-300 rounded cursor-pointer"
                />
                <div className="flex-1">
                  <label className="text-sm font-medium text-gray-700 capitalize block">
                    {key}
                  </label>
                  <input
                    type="text"
                    value={value}
                    onChange={(e) => handleTokenChange('colors', key, e.target.value)}
                    className="w-full text-xs text-gray-500 border-none bg-transparent focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Border Radius Section */}
        <section className="bg-gray-50 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <Box className="w-5 h-5 text-purple-600" />
            <h2 className="text-lg font-semibold text-gray-900">Border Radius</h2>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {Object.entries(editingTokens.radius).map(([key, value]) => (
              <div key={key} className="space-y-2">
                <label className="text-sm font-medium text-gray-700 capitalize">
                  {key}
                </label>
                <input
                  type="text"
                  value={value}
                  onChange={(e) => handleTokenChange('radius', key, e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Typography Section */}
        <section className="bg-gray-50 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <Type className="w-5 h-5 text-green-600" />
            <h2 className="text-lg font-semibold text-gray-900">Typography</h2>
          </div>
          
          {/* Font Family */}
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-2">Font Family</h3>
            <div className="space-y-2">
              {Object.entries(editingTokens.typography.fontFamily).map(([key, value]) => (
                <div key={key}>
                  <label className="text-sm text-gray-600 capitalize">{key}</label>
                  <input
                    type="text"
                    value={value}
                    onChange={(e) => handleTokenChange('typography', key, {
                      ...editingTokens.typography,
                      fontFamily: {
                        ...editingTokens.typography.fontFamily,
                        [key]: e.target.value,
                      },
                    })}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Shadows Section */}
        <section className="bg-gray-50 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-5 h-5 text-orange-600" />
            <h2 className="text-lg font-semibold text-gray-900">Shadows</h2>
          </div>
          <div className="space-y-3">
            {Object.entries(editingTokens.shadows).map(([key, value]) => (
              <div key={key} className="flex items-center gap-3">
                <span className="text-sm font-medium text-gray-700 capitalize w-16">
                  {key}
                </span>
                <input
                  type="text"
                  value={value}
                  onChange={(e) => handleTokenChange('shadows', key, e.target.value)}
                  className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-md"
                />
                <div
                  className="w-12 h-12 bg-white rounded-md border border-gray-200"
                  style={{ boxShadow: value }}
                />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default GlobalTheme;
