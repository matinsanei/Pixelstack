/**
 * @file example-integration.tsx
 * @description Example of integrating KonvaCanvas into main visual editor
 * @usage Replace DesignCanvas.jsx with this component
 */

import React from 'react';
import { KonvaCanvas } from './KonvaCanvas';
import { useStore } from 'artemis-core/src/store';
import type { ElementId } from 'artemis-core/src/types';

/**
 * Example integration in main visual editor
 */
export const VisualEditorCanvas: React.FC = () => {
  const deleteElement = useStore((state) => state.deleteElement);
  const selectedElementIds = useStore((state) => state.selectedElementIds);
  
  /**
   * Handle element click - can trigger property panel updates
   */
  const handleElementClick = (id: ElementId) => {
    console.log('Element clicked:', id);
    // Property panel will update automatically via store subscription
  };
  
  /**
   * Handle canvas click - deselect all
   */
  const handleCanvasClick = () => {
    console.log('Canvas clicked - deselected all');
  };
  
  /**
   * Handle keyboard shortcuts globally
   */
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Delete selected elements
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementIds.length > 0) {
        e.preventDefault();
        selectedElementIds.forEach((id) => deleteElement(id));
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedElementIds, deleteElement]);
  
  return (
    <div className="flex-1 h-full bg-gray-100 dark:bg-gray-900">
      <KonvaCanvas
        config={{
          width: 1920,
          height: 1080,
          backgroundColor: '#ffffff',
          gridSize: 10,
          majorGridSize: 100,
          gridColor: 'rgba(0, 0, 0, 0.1)',
          majorGridColor: 'rgba(0, 0, 0, 0.2)',
          minZoom: 0.1,
          maxZoom: 5,
        }}
        className="w-full h-full"
        onElementClick={handleElementClick}
        onCanvasClick={handleCanvasClick}
      />
    </div>
  );
};

export default VisualEditorCanvas;
