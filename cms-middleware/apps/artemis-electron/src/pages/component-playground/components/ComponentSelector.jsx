import React, { useState, useMemo } from 'react';
import { Search, Package, Box, Type, Image as ImageIcon, Grid3x3 } from 'lucide-react';

/**
 * ComponentSelector - Browse and select components
 */

// Sample component library - exported for use in parent
export const sampleComponents = [
  {
    id: 'button-1',
    type: 'button',
    name: 'Primary Button',
    category: 'Basic',
    icon: Box,
    props: {
      label: 'Click me',
      variant: 'primary',
      size: 'medium',
    },
    styles: {
      layout: {
        width: 'auto',
        height: 'auto',
      },
      spacing: {
        padding: { top: '12px', right: '24px', bottom: '12px', left: '24px' },
      },
      typography: {
        fontSize: '16px',
        fontWeight: '600',
      },
      background: {
        color: '#3b82f6',
      },
      border: {
        radius: '8px',
      },
    },
    metadata: {
      description: 'A versatile button component with multiple variants',
      props: {
        label: { type: 'string', default: 'Button', category: 'basic', required: true },
        variant: {
          type: 'select',
          options: [
            { value: 'primary', label: 'Primary' },
            { value: 'secondary', label: 'Secondary' },
            { value: 'outline', label: 'Outline' },
          ],
          default: 'primary',
          category: 'styling',
        },
        size: {
          type: 'select',
          options: [
            { value: 'small', label: 'Small' },
            { value: 'medium', label: 'Medium' },
            { value: 'large', label: 'Large' },
          ],
          default: 'medium',
          category: 'styling',
        },
        disabled: { type: 'boolean', default: false, category: 'basic' },
      },
    },
  },
  {
    id: 'text-1',
    type: 'text',
    name: 'Heading',
    category: 'Typography',
    icon: Type,
    props: {
      content: 'Hello World',
      fontSize: 32,
      fontWeight: 'bold',
      color: '#000000',
    },
    styles: {
      typography: {
        fontSize: '32px',
        fontWeight: 'bold',
        color: '#000000',
      },
    },
    metadata: {
      description: 'Customizable text heading',
      props: {
        content: { type: 'textarea', default: 'Heading', rows: 2, category: 'basic', required: true },
        fontSize: { type: 'number', default: 32, min: 12, max: 72, category: 'styling' },
        fontWeight: {
          type: 'select',
          options: [
            { value: 'normal', label: 'Normal' },
            { value: 'bold', label: 'Bold' },
            { value: '600', label: 'Semibold' },
          ],
          default: 'bold',
          category: 'styling',
        },
        color: { type: 'color', default: '#000000', category: 'styling' },
      },
    },
  },
  {
    id: 'container-1',
    type: 'container',
    name: 'Flex Container',
    category: 'Layout',
    icon: Grid3x3,
    props: {
      direction: 'row',
      justify: 'center',
      align: 'center',
      gap: 16,
    },
    styles: {
      layout: {
        width: '100%',
        height: 'auto',
      },
      spacing: {
        padding: { top: '24px', right: '24px', bottom: '24px', left: '24px' },
      },
      background: {
        color: '#f3f4f6',
      },
    },
    metadata: {
      description: 'Flexible layout container with Flexbox',
      props: {
        direction: {
          type: 'select',
          options: [
            { value: 'row', label: 'Row' },
            { value: 'column', label: 'Column' },
          ],
          default: 'row',
          category: 'basic',
        },
        justify: {
          type: 'select',
          options: [
            { value: 'start', label: 'Start' },
            { value: 'center', label: 'Center' },
            { value: 'end', label: 'End' },
            { value: 'space-between', label: 'Space Between' },
          ],
          default: 'center',
          category: 'basic',
        },
        align: {
          type: 'select',
          options: [
            { value: 'start', label: 'Start' },
            { value: 'center', label: 'Center' },
            { value: 'end', label: 'End' },
          ],
          default: 'center',
          category: 'basic',
        },
        gap: { type: 'number', default: 16, min: 0, max: 64, step: 4, category: 'styling' },
      },
    },
  },
  {
    id: 'image-1',
    type: 'image',
    name: 'Image',
    category: 'Media',
    icon: ImageIcon,
    props: {
      src: 'https://via.placeholder.com/400x300',
      alt: 'Placeholder image',
      width: 400,
      height: 300,
    },
    metadata: {
      description: 'Responsive image component',
      props: {
        src: { type: 'string', default: '', category: 'basic', required: true, placeholder: 'Image URL' },
        alt: { type: 'string', default: '', category: 'basic', placeholder: 'Alt text' },
        width: { type: 'number', default: 400, min: 50, max: 2000, category: 'styling' },
        height: { type: 'number', default: 300, min: 50, max: 2000, category: 'styling' },
      },
    },
  },
];

export default function ComponentSelector({ selectedComponent, onSelect }) {
  const [searchQuery, setSearchQuery] = useState('');

  // Use sample components
  const components = useMemo(() => sampleComponents, []);

  // Filter components by search query
  const filteredComponents = useMemo(() => {
    if (!searchQuery.trim()) return components;
    
    const query = searchQuery.toLowerCase();
    return components.filter(
      (comp) =>
        comp.name.toLowerCase().includes(query) ||
        comp.type.toLowerCase().includes(query) ||
        comp.category.toLowerCase().includes(query)
    );
  }, [components, searchQuery]);

  // Group by category
  const groupedComponents = useMemo(() => {
    const groups = {};
    filteredComponents.forEach((comp) => {
      if (!groups[comp.category]) {
        groups[comp.category] = [];
      }
      groups[comp.category].push(comp);
    });
    return groups;
  }, [filteredComponents]);

  return (
    <div className="flex flex-col h-full">
      {/* Search */}
      <div className="relative mb-2">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search..."
          className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-gray-200 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-shadow"
        />
      </div>

      {/* Stats */}
      <div className="mb-2 flex items-center justify-between text-xs px-0.5">
        <span className="text-gray-500 dark:text-gray-400 text-[10px]">
          {filteredComponents.length} of {components.length}
        </span>
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="text-blue-500 hover:text-blue-600 font-medium text-[10px]"
          >
            Clear
          </button>
        )}
      </div>

      {/* Component List - Scrollable */}
      <div className="flex-1 overflow-y-auto -mx-4 px-4 space-y-3 custom-scrollbar">
        {Object.entries(groupedComponents).map(([category, comps]) => (
          <div key={category}>
            {/* Category Header */}
            <div className="sticky top-0 bg-white dark:bg-gray-800 pb-1 mb-1.5 z-10">
              <div className="flex items-center gap-1.5">
                <h4 className="text-[10px] font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                  {category}
                </h4>
                <div className="h-px flex-1 bg-gray-200 dark:bg-gray-700"></div>
                <span className="text-[10px] text-gray-400">{comps.length}</span>
              </div>
            </div>
            
            {/* Component Grid */}
            <div className="grid grid-cols-1 gap-1">
              {comps.map((comp) => {
                const Icon = comp.icon;
                const isSelected = selectedComponent?.id === comp.id;
                
                return (
                  <button
                    key={comp.id}
                    onClick={() => onSelect(comp)}
                    className={`p-2 rounded-lg flex items-center gap-2.5 transition-all duration-200 text-left group ${
                      isSelected
                        ? 'bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg shadow-blue-500/30'
                        : 'bg-gray-50 dark:bg-gray-750 hover:bg-gray-100 dark:hover:bg-gray-700 hover:shadow-sm border border-gray-200 dark:border-gray-600'
                    }`}
                  >
                    {/* Icon */}
                    <div className={`flex-shrink-0 w-8 h-8 rounded-md flex items-center justify-center transition-all ${
                      isSelected 
                        ? 'bg-white/20 text-white' 
                        : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 group-hover:scale-105'
                    }`}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    
                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className={`text-xs font-semibold truncate ${
                        isSelected 
                          ? 'text-white' 
                          : 'text-gray-900 dark:text-white'
                      }`}>
                        {comp.name}
                      </div>
                      <div className={`text-[10px] truncate ${
                        isSelected 
                          ? 'text-blue-100' 
                          : 'text-gray-500 dark:text-gray-400'
                      }`}>
                        {comp.type}
                      </div>
                    </div>

                    {/* Arrow Indicator */}
                    {isSelected && (
                      <svg className="w-4 h-4 text-white flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* No Results */}
      {filteredComponents.length === 0 && (
        <div className="flex-1 flex items-center justify-center text-center py-12">
          <div>
            <Package className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
            <p className="text-sm font-medium text-gray-900 dark:text-white mb-1">No components found</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Try a different search term</p>
          </div>
        </div>
      )}
    </div>
  );
}
