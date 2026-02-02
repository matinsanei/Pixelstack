/**
 * @fileoverview Visual Editor - Main Component
 * @module components/VisualEditor
 * 
 * World-class visual editor combining all designer tools:
 * - Property Inspector (context-aware Tailwind controls)
 * - State Style Editor (hover/focus/active states)
 * - Visual Canvas (rulers, grid, spacing overlays)
 * - Design Token Panel (Strapi integration)
 * - Component Library (drag-and-drop atoms)
 */

import React, { useState, useCallback } from 'react';
import { PropertyInspector } from './PropertyInspector';
import { StateStyleEditor } from './StateStyleEditor';
import { VisualCanvas } from './VisualCanvas';
import { DesignTokenPanel } from './DesignTokenPanel';
import { ComponentLibrary } from './ComponentLibrary';
import { generateClassNames, formatClassName, saveDraft, loadDraft, listDrafts } from '../services/classNameSurgeon';

interface CanvasElement {
  id: string;
  type: 'button' | 'text' | 'heading' | 'image' | 'container' | 'input' | 'div';
  x: number;
  y: number;
  width: number;
  height: number;
  styles: Record<string, any>;
  stateStyles?: Record<string, any>;
  children?: string;
  props?: Record<string, any>;
}

interface CanvasState {
  elements: CanvasElement[];
  selectedElementId: string | null;
}

export const VisualEditor: React.FC = () => {
  const [canvasState, setCanvasState] = useState<CanvasState>({
    elements: [],
    selectedElementId: null
  });

  const [activePanel, setActivePanel] = useState<'properties' | 'states' | 'tokens'>('properties');
  const [componentName, setComponentName] = useState('Untitled');
  const [isSaving, setIsSaving] = useState(false);
  const [savedDrafts, setSavedDrafts] = useState<any[]>([]);
  const [showDraftsList, setShowDraftsList] = useState(false);

  const selectedElement = canvasState.elements.find(
    el => el.id === canvasState.selectedElementId
  );

  // ==================
  // Element Operations
  // ==================

  const handleSelectElement = useCallback((elementId: string | null) => {
    setCanvasState(prev => ({
      ...prev,
      selectedElementId: elementId
    }));
  }, []);

  const handleUpdateElement = useCallback((elementId: string, updates: Partial<CanvasElement>) => {
    setCanvasState(prev => ({
      ...prev,
      elements: prev.elements.map(el =>
        el.id === elementId ? { ...el, ...updates } : el
      )
    }));
  }, []);

  const handleAddComponent = useCallback((component: any) => {
    const newElement: CanvasElement = {
      id: `el-${Date.now()}`,
      type: component.type || 'div',
      x: 100,
      y: 100,
      width: 200,
      height: 100,
      styles: component.defaultProps || {},
      children: component.defaultProps?.label || component.name
    };

    setCanvasState(prev => ({
      ...prev,
      elements: [...prev.elements, newElement],
      selectedElementId: newElement.id
    }));
  }, []);

  const handleDragStart = useCallback((component: any) => {
    console.log('Drag started:', component.name);
  }, []);

  // ==================
  // Design Token Application
  // ==================

  const handleApplyToken = useCallback((token: any, applyType: 'background' | 'text' | 'padding') => {
    if (!selectedElement) {
      console.warn('No element selected');
      return;
    }

    const updates: Partial<CanvasElement> = { styles: { ...selectedElement.styles } };

    switch (applyType) {
      case 'background':
        updates.styles!.backgroundColor = token.value;
        break;
      case 'text':
        updates.styles!.color = token.value;
        break;
      case 'padding':
        updates.styles!.padding = token.value;
        break;
    }

    handleUpdateElement(selectedElement.id, updates);
  }, [selectedElement, handleUpdateElement]);

  // ==================
  // Draft Management
  // ==================

  const handleSaveDraft = async () => {
    setIsSaving(true);
    try {
      const draftId = await saveDraft(componentName, canvasState);
      alert(`Draft saved! ID: ${draftId}`);
      // Refresh drafts list
      const drafts = await listDrafts(componentName);
      setSavedDrafts(drafts);
    } catch (error) {
      console.error('Failed to save draft:', error);
      alert('Failed to save draft');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadDraft = async (draftId: string) => {
    try {
      const draft = await loadDraft(draftId);
      setCanvasState(draft.canvasState);
      setComponentName(draft.componentName);
      setShowDraftsList(false);
      alert('Draft loaded!');
    } catch (error) {
      console.error('Failed to load draft:', error);
      alert('Failed to load draft');
    }
  };

  const handleListDrafts = async () => {
    try {
      const drafts = await listDrafts();
      setSavedDrafts(drafts);
      setShowDraftsList(true);
    } catch (error) {
      console.error('Failed to list drafts:', error);
      alert('Failed to list drafts');
    }
  };

  const handlePublishDraft = async () => {
    if (!confirm('Publish component to live?')) return;
    
    try {
      const response = await fetch('http://localhost:3100/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ componentName, canvasState })
      });

      if (response.ok) {
        alert('Component published!');
      } else {
        throw new Error('Publish failed');
      }
    } catch (error) {
      console.error('Failed to publish:', error);
      alert('Failed to publish component');
    }
  };

  // ==================
  // Code Generation
  // ==================

  const handleExportCode = useCallback(() => {
    const code = canvasState.elements.map(el => {
      const className = formatClassName(
        generateClassNames(el.styles, {})
      );

      return `<${el.type} className="${className}">${el.children || ''}</${el.type}>`;
    }).join('\n');

    console.log('Generated Code:');
    console.log(code);
    
    // Copy to clipboard
    navigator.clipboard.writeText(code);
    alert('Code copied to clipboard!');
  }, [canvasState]);

  return (
    <div className="h-screen flex flex-col bg-gray-900 text-white">
      {/* Top Toolbar */}
      <div className="h-16 bg-gray-800 border-b border-gray-700 flex items-center justify-between px-6">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold">✨ Artemis Visual Editor</h1>
          <input
            type="text"
            value={componentName}
            onChange={(e) => setComponentName(e.target.value)}
            className="px-3 py-1 bg-gray-700 border border-gray-600 rounded text-sm"
            placeholder="Component name..."
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleListDrafts}
            className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded text-sm transition"
          >
            📁 Drafts
          </button>
          <button
            onClick={handleSaveDraft}
            disabled={isSaving}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 rounded text-sm transition disabled:opacity-50"
          >
            {isSaving ? '⏳ Saving...' : '💾 Save Draft'}
          </button>
          <button
            onClick={handleExportCode}
            className="px-3 py-1.5 bg-green-600 hover:bg-green-700 rounded text-sm transition"
          >
            📄 Export Code
          </button>
          <button
            onClick={handlePublishDraft}
            className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 rounded text-sm transition"
          >
            🚀 Publish
          </button>
        </div>
      </div>

      {/* Main Editor Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - Component Library */}
        <ComponentLibrary
          onDragStart={handleDragStart}
          onAddComponent={handleAddComponent}
        />

        {/* Center - Canvas */}
        <div className="flex-1 overflow-auto bg-gray-850">
          <VisualCanvas
            elements={canvasState.elements}
            selectedElementId={canvasState.selectedElementId}
            onSelectElement={handleSelectElement}
            onUpdateElement={handleUpdateElement}
          />
        </div>

        {/* Right Sidebar - Inspector Panels */}
        <div className="w-96 bg-gray-800 border-l border-gray-700 flex flex-col">
          {/* Panel Tabs */}
          <div className="flex border-b border-gray-700">
            <button
              onClick={() => setActivePanel('properties')}
              className={`flex-1 py-3 text-sm font-medium transition ${
                activePanel === 'properties'
                  ? 'bg-gray-700 border-b-2 border-blue-500'
                  : 'hover:bg-gray-750'
              }`}
            >
              🎨 Properties
            </button>
            <button
              onClick={() => setActivePanel('states')}
              className={`flex-1 py-3 text-sm font-medium transition ${
                activePanel === 'states'
                  ? 'bg-gray-700 border-b-2 border-blue-500'
                  : 'hover:bg-gray-750'
              }`}
            >
              ⚡ States
            </button>
            <button
              onClick={() => setActivePanel('tokens')}
              className={`flex-1 py-3 text-sm font-medium transition ${
                activePanel === 'tokens'
                  ? 'bg-gray-700 border-b-2 border-blue-500'
                  : 'hover:bg-gray-750'
              }`}
            >
              🎯 Tokens
            </button>
          </div>

          {/* Panel Content */}
          <div className="flex-1 overflow-y-auto">
            {!selectedElement && activePanel !== 'tokens' ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-400 text-center p-8">
                <div className="text-6xl mb-4">👆</div>
                <p className="text-lg font-medium mb-2">No Element Selected</p>
                <p className="text-sm">Select an element on the canvas or drag a component from the library</p>
              </div>
            ) : (
              <>
                {activePanel === 'properties' && selectedElement && (
                  <PropertyInspector
                    selectedElement={selectedElement}
                    onUpdate={(updates) => handleUpdateElement(selectedElement.id, updates)}
                  />
                )}

                {activePanel === 'states' && selectedElement && (
                  <StateStyleEditor
                    selectedElement={selectedElement}
                    onUpdate={(updates) => handleUpdateElement(selectedElement.id, updates)}
                  />
                )}

                {activePanel === 'tokens' && (
                  <DesignTokenPanel onApplyToken={handleApplyToken} />
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Drafts Modal */}
      {showDraftsList && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-lg w-2xl max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b border-gray-700 flex items-center justify-between">
              <h2 className="text-xl font-bold">📁 Saved Drafts</h2>
              <button
                onClick={() => setShowDraftsList(false)}
                className="text-gray-400 hover:text-white text-2xl leading-none"
              >
                ×
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {savedDrafts.length === 0 ? (
                <div className="text-center text-gray-400 py-12">
                  <div className="text-4xl mb-4">📭</div>
                  <p>No drafts found</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {savedDrafts.map((draft) => (
                    <div
                      key={draft.id}
                      className="bg-gray-700 p-4 rounded-lg hover:bg-gray-650 transition cursor-pointer"
                      onClick={() => handleLoadDraft(draft.id)}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-medium">{draft.componentName}</h3>
                        <span className="text-xs text-gray-400">
                          {new Date(draft.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="text-sm text-gray-400">
                        {draft.canvasState?.elements?.length || 0} elements
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VisualEditor;
