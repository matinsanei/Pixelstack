/**
 * DynamicPropertyInspector Component
 * Context-aware property panel with Tailwind class controls
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Settings2, Palette, Layout, Type, Zap, X, ChevronDown,
  Maximize2, Move, Box
} from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';

interface PropertyInspectorProps {
  isOpen: boolean;
  element: any;
  onClose: () => void;
}

interface PropertyGroup {
  id: string;
  label: string;
  icon: any;
  properties: Array<{
    name: string;
    label: string;
    type: 'text' | 'number' | 'select' | 'slider' | 'color' | 'toggle';
    options?: string[];
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
  }>;
}

const tailwindSpacingOptions = [
  '0', '0.5', '1', '1.5', '2', '2.5', '3', '3.5', '4', '5', 
  '6', '7', '8', '9', '10', '11', '12', '14', '16', '20', '24'
];

const tailwindShadowOptions = [
  'shadow-sm', 'shadow', 'shadow-md', 'shadow-lg', 'shadow-xl', 
  'shadow-2xl', 'shadow-inner', 'shadow-none', 'shadow-pixel'
];

const tailwindColorOptions = [
  'slate', 'gray', 'zinc', 'neutral', 'stone',
  'red', 'orange', 'amber', 'yellow', 'lime', 'green',
  'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo',
  'violet', 'purple', 'fuchsia', 'pink', 'rose'
];

export const DynamicPropertyInspector: React.FC<PropertyInspectorProps> = ({
  isOpen,
  element,
  onClose,
}) => {
  const { updateProperty, openLogicPanel } = useEditorStore();
  const [activeTab, setActiveTab] = useState<string>('layout');
  const [expandedGroups, setExpandedGroups] = useState<string[]>(['spacing', 'size']);

  const propertyGroups: PropertyGroup[] = [
    {
      id: 'layout',
      label: 'Layout',
      icon: Layout,
      properties: [
        { name: 'display', label: 'Display', type: 'select', options: ['block', 'flex', 'grid', 'inline-block'] },
        { name: 'position', label: 'Position', type: 'select', options: ['static', 'relative', 'absolute', 'fixed', 'sticky'] },
        { name: 'flexDirection', label: 'Flex Direction', type: 'select', options: ['row', 'column', 'row-reverse', 'column-reverse'] },
        { name: 'justifyContent', label: 'Justify', type: 'select', options: ['start', 'center', 'end', 'between', 'around', 'evenly'] },
        { name: 'alignItems', label: 'Align', type: 'select', options: ['start', 'center', 'end', 'stretch', 'baseline'] },
      ],
    },
    {
      id: 'spacing',
      label: 'Spacing',
      icon: Move,
      properties: [
        { name: 'class.p', label: 'Padding', type: 'select', options: tailwindSpacingOptions.map(v => `p-${v}`) },
        { name: 'class.m', label: 'Margin', type: 'select', options: tailwindSpacingOptions.map(v => `m-${v}`) },
        { name: 'class.gap', label: 'Gap', type: 'select', options: tailwindSpacingOptions.map(v => `gap-${v}`) },
      ],
    },
    {
      id: 'size',
      label: 'Size',
      icon: Maximize2,
      properties: [
        { name: 'width', label: 'Width', type: 'number', min: 0, max: 2000, unit: 'px' },
        { name: 'height', label: 'Height', type: 'number', min: 0, max: 2000, unit: 'px' },
        { name: 'class.w', label: 'Width (TW)', type: 'select', options: ['w-auto', 'w-full', 'w-screen', 'w-min', 'w-max', 'w-fit'] },
        { name: 'class.h', label: 'Height (TW)', type: 'select', options: ['h-auto', 'h-full', 'h-screen', 'h-min', 'h-max', 'h-fit'] },
      ],
    },
    {
      id: 'typography',
      label: 'Typography',
      icon: Type,
      properties: [
        { name: 'class.text-size', label: 'Font Size', type: 'select', options: ['text-xs', 'text-sm', 'text-base', 'text-lg', 'text-xl', 'text-2xl', 'text-3xl'] },
        { name: 'class.font-weight', label: 'Font Weight', type: 'select', options: ['font-thin', 'font-normal', 'font-medium', 'font-semibold', 'font-bold'] },
        { name: 'class.text-align', label: 'Text Align', type: 'select', options: ['text-left', 'text-center', 'text-right', 'text-justify'] },
      ],
    },
    {
      id: 'colors',
      label: 'Colors',
      icon: Palette,
      properties: [
        { name: 'class.bg', label: 'Background', type: 'select', options: tailwindColorOptions.map(c => `bg-${c}-500`) },
        { name: 'class.text', label: 'Text Color', type: 'select', options: tailwindColorOptions.map(c => `text-${c}-500`) },
        { name: 'class.border', label: 'Border Color', type: 'select', options: tailwindColorOptions.map(c => `border-${c}-500`) },
      ],
    },
    {
      id: 'effects',
      label: 'Effects',
      icon: Box,
      properties: [
        { name: 'class.shadow', label: 'Shadow', type: 'select', options: tailwindShadowOptions },
        { name: 'class.rounded', label: 'Border Radius', type: 'select', options: ['rounded-none', 'rounded-sm', 'rounded', 'rounded-md', 'rounded-lg', 'rounded-xl', 'rounded-2xl', 'rounded-full'] },
        { name: 'class.opacity', label: 'Opacity', type: 'slider', min: 0, max: 100, step: 5 },
      ],
    },
  ];

  const tabs = [
    { id: 'layout', label: 'Layout', icon: Layout },
    { id: 'style', label: 'Style', icon: Palette },
    { id: 'actions', label: 'Actions', icon: Zap },
  ];

  const toggleGroup = (groupId: string) => {
    setExpandedGroups(prev =>
      prev.includes(groupId)
        ? prev.filter(id => id !== groupId)
        : [...prev, groupId]
    );
  };

  const handlePropertyChange = (property: string, value: any) => {
    updateProperty(property, value);
  };

  const getPropertyValue = (property: string) => {
    if (property.startsWith('class.')) {
      const classKey = property.replace('class.', '');
      const classes = element?.classes || [];
      const matchingClass = classes.find((c: string) => c.startsWith(classKey));
      return matchingClass || '';
    }
    return element?.props?.[property] || element?.[property] || '';
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ x: 300, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 300, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        >
          <div className="fixed right-0 top-0 bottom-0 w-80 bg-gray-900 border-l border-gray-700 shadow-2xl z-40 flex flex-col">
          {/* Header */}
          <div className="px-4 py-3 border-b border-gray-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-blue-500" />
              <h3 className="text-sm font-semibold text-white">Properties</h3>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-gray-800 rounded transition-colors"
            >
              <X className="w-4 h-4 text-gray-400" />
            </button>
          </div>

          {/* Element Info */}
          {element && (
            <div className="px-4 py-3 bg-gray-800 border-b border-gray-700">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded bg-blue-600 flex items-center justify-center">
                  <Box className="w-4 h-4 text-white" />
                </div>
                <div>
                  <div className="text-sm font-medium text-white">{element.type}</div>
                  <div className="text-xs text-gray-400">ID: {element.id}</div>
                </div>
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="flex border-b border-gray-700">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`
                    flex-1 px-3 py-2 text-sm font-medium transition-colors flex items-center justify-center gap-2
                    ${activeTab === tab.id
                      ? 'text-blue-500 border-b-2 border-blue-500'
                      : 'text-gray-400 hover:text-white'
                    }
                  `}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto">
            {activeTab === 'actions' ? (
              <div className="p-4">
                <button
                  onClick={() => openLogicPanel(element)}
                  className="w-full px-4 py-3 bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-700 hover:to-orange-700 text-white rounded-lg transition-all font-medium flex items-center justify-center gap-2"
                >
                  <Zap className="w-5 h-5" />
                  Bind Logic Actions
                </button>
                
                <div className="mt-4 text-sm text-gray-400">
                  Connect this element to logic plugins like:
                  <ul className="mt-2 space-y-1 text-gray-500">
                    <li>• Saleor.AddToCart</li>
                    <li>• Stripe.Pay</li>
                    <li>• Firebase.Auth</li>
                    <li>• Custom Actions</li>
                  </ul>
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-4">
                {propertyGroups
                  .filter(group => 
                    (activeTab === 'layout' && ['layout', 'spacing', 'size'].includes(group.id)) ||
                    (activeTab === 'style' && ['typography', 'colors', 'effects'].includes(group.id))
                  )
                  .map((group) => {
                    const Icon = group.icon;
                    const isExpanded = expandedGroups.includes(group.id);

                    return (
                      <div key={group.id} className="border border-gray-700 rounded-lg overflow-hidden">
                        <button
                          onClick={() => toggleGroup(group.id)}
                          className="w-full px-3 py-2 bg-gray-800 hover:bg-gray-750 flex items-center justify-between transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <Icon className="w-4 h-4 text-gray-400" />
                            <span className="text-sm font-medium text-white">{group.label}</span>
                          </div>
                          <ChevronDown 
                            className={`w-4 h-4 text-gray-400 transition-transform ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        <AnimatePresence>
                          {isExpanded && (
                            <motion.div
                              initial={{ height: 0 }}
                              animate={{ height: 'auto' }}
                              exit={{ height: 0 }}
                            >
                              <div className="overflow-hidden">
                                <div className="p-3 space-y-3 bg-gray-850">
                                {group.properties.map((prop) => (
                                  <div key={prop.name}>
                                    <label className="block text-xs font-medium text-gray-400 mb-1">
                                      {prop.label}
                                    </label>
                                    
                                    {prop.type === 'select' && (
                                      <select
                                        value={getPropertyValue(prop.name)}
                                        onChange={(e) => handlePropertyChange(prop.name, e.target.value)}
                                        className="w-full px-2 py-1.5 bg-gray-900 border border-gray-700 rounded text-sm text-white focus:outline-none focus:border-blue-500"
                                      >
                                        <option value="">None</option>
                                        {prop.options?.map((opt) => (
                                          <option key={opt} value={opt}>
                                            {opt}
                                          </option>
                                        ))}
                                      </select>
                                    )}

                                    {prop.type === 'slider' && (
                                      <div className="space-y-1">
                                        <input
                                          type="range"
                                          min={prop.min}
                                          max={prop.max}
                                          step={prop.step}
                                          value={getPropertyValue(prop.name)}
                                          onChange={(e) => handlePropertyChange(prop.name, e.target.value)}
                                          className="w-full"
                                        />
                                        <div className="flex justify-between text-xs text-gray-500">
                                          <span>{prop.min}</span>
                                          <span>{getPropertyValue(prop.name)}</span>
                                          <span>{prop.max}</span>
                                        </div>
                                      </div>
                                    )}

                                    {prop.type === 'number' && (
                                      <div className="flex items-center gap-1">
                                        <input
                                          type="number"
                                          min={prop.min}
                                          max={prop.max}
                                          value={getPropertyValue(prop.name)}
                                          onChange={(e) => handlePropertyChange(prop.name, e.target.value)}
                                          className="flex-1 px-2 py-1.5 bg-gray-900 border border-gray-700 rounded text-sm text-white focus:outline-none focus:border-blue-500"
                                        />
                                        {prop.unit && (
                                          <span className="text-xs text-gray-500">{prop.unit}</span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default DynamicPropertyInspector;
