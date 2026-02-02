/**
 * @fileoverview Component Library Drawer with Drag-and-Drop
 * @module components/ComponentLibrary
 * 
 * Visual drawer showing PixelStack atoms with thumbnails
 * Supports drag-and-drop onto canvas
 */

import React, { useState, useEffect } from 'react';

interface ComponentAtom {
  id: string;
  name: string;
  category: 'basic' | 'form' | 'layout' | 'media' | 'interactive';
  thumbnail: string;
  defaultProps: any;
  icon: string;
}

interface ComponentLibraryProps {
  onDragStart: (component: ComponentAtom) => void;
  onAddComponent: (component: ComponentAtom) => void;
}

export function ComponentLibrary({ onDragStart, onAddComponent }: ComponentLibraryProps) {
  const [activeCategory, setActiveCategory] = useState<'basic' | 'form' | 'layout' | 'media' | 'interactive'>('basic');
  const [searchQuery, setSearchQuery] = useState('');
  const [components, setComponents] = useState<ComponentAtom[]>([]);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    fetchComponents();
  }, []);

  const fetchComponents = async () => {
    // In production, fetch from Artemis Component Registry
    setComponents(getDefaultComponents());
  };

  const filteredComponents = components
    .filter(c => c.category === activeCategory)
    .filter(c => !searchQuery || c.name.toLowerCase().includes(searchQuery.toLowerCase()));

  const categories = [
    { id: 'basic' as const, label: 'Basic', icon: '◼' },
    { id: 'form' as const, label: 'Forms', icon: '📝' },
    { id: 'layout' as const, label: 'Layout', icon: '⊞' },
    { id: 'media' as const, label: 'Media', icon: '🖼️' },
    { id: 'interactive' as const, label: 'Interactive', icon: '⚡' }
  ];

  if (isCollapsed) {
    return (
      <div className="w-16 bg-gray-900 border-r border-gray-800 flex flex-col items-center py-4">
        <button
          onClick={() => setIsCollapsed(false)}
          className="p-3 hover:bg-gray-800 rounded transition-colors"
          title="Expand Library"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    );
  }

  return (
    <div className="w-80 bg-gray-900 border-r border-gray-800 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-800 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-100">Components</h3>
          <p className="text-xs text-gray-500">Drag & drop to canvas</p>
        </div>
        <button
          onClick={() => setIsCollapsed(true)}
          className="p-2 hover:bg-gray-800 rounded transition-colors"
          title="Collapse Library"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
          </svg>
        </button>
      </div>

      {/* Search */}
      <div className="p-4 border-b border-gray-800">
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search components..."
            className="w-full px-4 py-2 pl-10 bg-gray-800 text-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <svg className="absolute left-3 top-2.5 w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex overflow-x-auto border-b border-gray-800 bg-gray-850">
        {categories.map(cat => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`flex-shrink-0 px-4 py-3 text-xs font-medium transition-colors ${
              activeCategory === cat.id
                ? 'text-blue-400 border-b-2 border-blue-400 bg-gray-800'
                : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800'
            }`}
          >
            <span className="mr-2">{cat.icon}</span>
            {cat.label}
          </button>
        ))}
      </div>

      {/* Component Grid */}
      <div className="flex-1 overflow-y-auto p-4">
        {filteredComponents.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            <p>No components found</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredComponents.map(component => (
              <ComponentCard
                key={component.id}
                component={component}
                onDragStart={onDragStart}
                onAddComponent={onAddComponent}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer Stats */}
      <div className="p-4 border-t border-gray-800 bg-gray-850 text-xs text-gray-500">
        <div className="flex justify-between">
          <span>{components.length} total components</span>
          <span>{filteredComponents.length} showing</span>
        </div>
      </div>
    </div>
  );
}

function ComponentCard({ component, onDragStart, onAddComponent }: { 
  component: ComponentAtom; 
  onDragStart: (component: ComponentAtom) => void;
  onAddComponent: (component: ComponentAtom) => void;
}) {
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('component', JSON.stringify(component));
    onDragStart(component);
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onClick={() => onAddComponent(component)}
      className="group relative bg-gray-850 hover:bg-gray-800 rounded-lg p-3 cursor-move transition-all hover:scale-105 hover:shadow-lg"
    >
      {/* Thumbnail */}
      <div className="aspect-square bg-gray-800 rounded-lg mb-2 flex items-center justify-center text-4xl">
        {component.icon}
      </div>

      {/* Name */}
      <p className="text-sm font-medium text-gray-300 text-center truncate">
        {component.name}
      </p>

      {/* Hover Overlay */}
      <div className="absolute inset-0 bg-blue-600 bg-opacity-0 group-hover:bg-opacity-10 rounded-lg transition-all pointer-events-none" />

      {/* Drag Indicator */}
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      </div>
    </div>
  );
}

// Default component library
function getDefaultComponents(): ComponentAtom[] {
  return [
    // Basic
    { id: 'button', name: 'Button', category: 'basic', icon: '🔘', thumbnail: '', defaultProps: { label: 'Click Me', variant: 'primary' } },
    { id: 'text', name: 'Text', category: 'basic', icon: 'T', thumbnail: '', defaultProps: { content: 'Lorem ipsum dolor sit amet' } },
    { id: 'heading', name: 'Heading', category: 'basic', icon: 'H', thumbnail: '', defaultProps: { level: 1, content: 'Heading Text' } },
    { id: 'divider', name: 'Divider', category: 'basic', icon: '—', thumbnail: '', defaultProps: {} },

    // Forms
    { id: 'input', name: 'Input', category: 'form', icon: '📝', thumbnail: '', defaultProps: { type: 'text', placeholder: 'Enter text...' } },
    { id: 'textarea', name: 'Textarea', category: 'form', icon: '📄', thumbnail: '', defaultProps: { placeholder: 'Enter text...' } },
    { id: 'select', name: 'Select', category: 'form', icon: '▼', thumbnail: '', defaultProps: { options: ['Option 1', 'Option 2'] } },
    { id: 'checkbox', name: 'Checkbox', category: 'form', icon: '☑', thumbnail: '', defaultProps: { label: 'Check me' } },
    { id: 'radio', name: 'Radio', category: 'form', icon: '⚪', thumbnail: '', defaultProps: { label: 'Select me' } },

    // Layout
    { id: 'container', name: 'Container', category: 'layout', icon: '⊞', thumbnail: '', defaultProps: { maxWidth: 'lg' } },
    { id: 'flex', name: 'Flex Box', category: 'layout', icon: '↔', thumbnail: '', defaultProps: { direction: 'row', gap: 4 } },
    { id: 'grid', name: 'Grid', category: 'layout', icon: '#', thumbnail: '', defaultProps: { cols: 3, gap: 4 } },
    { id: 'stack', name: 'Stack', category: 'layout', icon: '≡', thumbnail: '', defaultProps: { direction: 'vertical', spacing: 4 } },

    // Media
    { id: 'image', name: 'Image', category: 'media', icon: '🖼️', thumbnail: '', defaultProps: { src: 'https://via.placeholder.com/400', alt: 'Placeholder' } },
    { id: 'video', name: 'Video', category: 'media', icon: '🎬', thumbnail: '', defaultProps: { src: '' } },
    { id: 'icon', name: 'Icon', category: 'media', icon: '★', thumbnail: '', defaultProps: { name: 'star' } },
    { id: 'avatar', name: 'Avatar', category: 'media', icon: '👤', thumbnail: '', defaultProps: { src: '', name: 'User' } },

    // Interactive
    { id: 'modal', name: 'Modal', category: 'interactive', icon: '⬜', thumbnail: '', defaultProps: { title: 'Modal Title' } },
    { id: 'dropdown', name: 'Dropdown', category: 'interactive', icon: '▾', thumbnail: '', defaultProps: { items: [] } },
    { id: 'tabs', name: 'Tabs', category: 'interactive', icon: '⊟', thumbnail: '', defaultProps: { tabs: ['Tab 1', 'Tab 2'] } },
    { id: 'accordion', name: 'Accordion', category: 'interactive', icon: '⊟', thumbnail: '', defaultProps: { items: [] } },
    { id: 'carousel', name: 'Carousel', category: 'interactive', icon: '🎠', thumbnail: '', defaultProps: { slides: [] } },
  ];
}
