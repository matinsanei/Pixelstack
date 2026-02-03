/**
 * LogicBindingPanel Component
 * UI for binding logic plugins (actions/state) to element events
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Zap, Trash2, ChevronDown, ChevronRight,
  ShoppingCart, CreditCard, Database, Mail, Code2, X
} from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';

interface LogicPlugin {
  id: string;
  name: string;
  description: string;
  category: 'ecommerce' | 'payment' | 'data' | 'communication' | 'custom';
  inputs: Array<{
    name: string;
    type: string;
    required: boolean;
    default?: any;
  }>;
  outputs: Array<{
    name: string;
    type: string;
  }>;
}

interface LogicBindingPanelProps {
  isOpen: boolean;
  element: any;
  onClose: () => void;
}

const categoryIcons = {
  ecommerce: ShoppingCart,
  payment: CreditCard,
  data: Database,
  communication: Mail,
  custom: Code2,
};

export const LogicBindingPanel: React.FC<LogicBindingPanelProps> = ({
  isOpen,
  element,
  onClose,
}) => {
  const { availablePlugins, bindAction } = useEditorStore();
  const [selectedEvent, setSelectedEvent] = useState<string>('onClick');
  const [selectedPlugin, setSelectedPlugin] = useState<LogicPlugin | null>(null);
  const [pluginConfig, setPluginConfig] = useState<Record<string, any>>({});
  const [expandedCategories, setExpandedCategories] = useState<string[]>(['ecommerce']);

  // Group plugins by category
  const pluginsByCategory = availablePlugins.reduce((acc: Record<string, LogicPlugin[]>, plugin: LogicPlugin) => {
    if (!acc[plugin.category]) acc[plugin.category] = [];
    acc[plugin.category].push(plugin);
    return acc;
  }, {} as Record<string, LogicPlugin[]>);

  const toggleCategory = (category: string) => {
    setExpandedCategories(prev =>
      prev.includes(category)
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  const handlePluginSelect = (plugin: LogicPlugin) => {
    setSelectedPlugin(plugin);
    // Initialize config with defaults
    const defaultConfig = plugin.inputs.reduce((acc, input) => {
      acc[input.name] = input.default || '';
      return acc;
    }, {} as Record<string, any>);
    setPluginConfig(defaultConfig);
  };

  const handleBind = async () => {
    if (!selectedPlugin) return;

    await bindAction(selectedEvent, selectedPlugin.id, pluginConfig);
    onClose();
  };

  const existingBindings = element?.eventLogic || {};

  return (
    <AnimatePresence>
      {isOpen && (
        <div onClick={onClose}>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()}>
          <motion.div
            initial={{ scale: 0.95, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          >
            <div className="bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-700 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-yellow-500 to-orange-500 flex items-center justify-center">
                  <Zap className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">
                    Logic Binding
                  </h3>
                  <p className="text-sm text-gray-400">
                    Connect actions to {element?.type || 'element'}
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            <div className="flex-1 overflow-hidden flex">
              {/* Left: Plugin Library */}
              <div className="w-1/2 border-r border-gray-700 overflow-y-auto">
                <div className="p-4">
                  <h4 className="text-sm font-semibold text-gray-300 mb-3">
                    Available Logic Plugins
                  </h4>

                  <div className="space-y-2">
                    {Object.entries(pluginsByCategory).map(([category, plugins]) => {
                      const Icon = categoryIcons[category as keyof typeof categoryIcons];
                      const isExpanded = expandedCategories.includes(category);

                      return (
                        <div key={category} className="space-y-1">
                          <button
                            onClick={() => toggleCategory(category)}
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-gray-800 rounded-lg transition-colors text-left"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-gray-400" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-gray-400" />
                            )}
                            <Icon className="w-4 h-4 text-gray-400" />
                            <span className="text-sm font-medium text-gray-300 capitalize">
                              {category}
                            </span>
                            <span className="ml-auto text-xs text-gray-500">
                              {Array.isArray(plugins) ? plugins.length : 0}
                            </span>
                          </button>

                          <AnimatePresence>
                            {isExpanded && Array.isArray(plugins) && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                              >
                                <div className="ml-6 space-y-1 overflow-hidden">
                                {plugins.map((plugin: LogicPlugin) => (
                                  <button
                                    key={plugin.id}
                                    onClick={() => handlePluginSelect(plugin)}
                                    className={`
                                      w-full text-left px-3 py-2 rounded-lg transition-all
                                      ${selectedPlugin?.id === plugin.id
                                        ? 'bg-blue-950 border border-blue-800 text-white'
                                        : 'hover:bg-gray-800 text-gray-400'
                                      }
                                    `}
                                  >
                                    <div className="text-sm font-medium">
                                      {plugin.name}
                                    </div>
                                    <div className="text-xs text-gray-500 mt-1">
                                      {plugin.description}
                                    </div>
                                  </button>
                                ))}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Configuration */}
              <div className="w-1/2 overflow-y-auto">
                <div className="p-4 space-y-4">
                  {/* Event Selector */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Trigger Event
                    </label>
                    <select
                      value={selectedEvent}
                      onChange={(e) => setSelectedEvent(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:border-blue-500"
                    >
                      <option value="onClick">Click</option>
                      <option value="onDoubleClick">Double Click</option>
                      <option value="onHover">Hover</option>
                      <option value="onFocus">Focus</option>
                      <option value="onBlur">Blur</option>
                      <option value="onSubmit">Submit</option>
                    </select>
                  </div>

                  {/* Plugin Configuration */}
                  {selectedPlugin && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      <div className="space-y-3">
                      <h4 className="text-sm font-semibold text-gray-300">
                        Configure {selectedPlugin.name}
                      </h4>

                      {selectedPlugin.inputs.map((input) => (
                        <div key={input.name}>
                          <label className="block text-sm font-medium text-gray-400 mb-1">
                            {input.name}
                            {input.required && <span className="text-red-500 ml-1">*</span>}
                          </label>
                          <input
                            type={input.type === 'number' ? 'number' : 'text'}
                            value={pluginConfig[input.name] || ''}
                            onChange={(e) => setPluginConfig({
                              ...pluginConfig,
                              [input.name]: e.target.value,
                            })}
                            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:border-blue-500"
                            placeholder={input.default?.toString() || ''}
                          />
                        </div>
                      ))}

                      <button
                        onClick={handleBind}
                        className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium"
                      >
                        <Zap className="w-4 h-4 inline mr-2" />
                        Bind Action
                      </button>
                      </div>
                    </motion.div>
                  )}

                  {/* Existing Bindings */}
                  {Object.keys(existingBindings).length > 0 && (
                    <div className="mt-6 pt-4 border-t border-gray-700">
                      <h4 className="text-sm font-semibold text-gray-300 mb-3">
                        Existing Bindings
                      </h4>
                      <div className="space-y-2">
                        {Object.entries(existingBindings).map(([event, binding]: [string, any]) => (
                          <div
                            key={event}
                            className="flex items-center gap-2 px-3 py-2 bg-gray-800 rounded-lg"
                          >
                            <Zap className="w-4 h-4 text-yellow-500" />
                            <div className="flex-1">
                              <div className="text-sm text-white">{event}</div>
                              <div className="text-xs text-gray-400">{binding.pluginId}</div>
                            </div>
                            <button className="p-1 hover:bg-gray-700 rounded">
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
            </div>
          </motion.div>
          </div>
          </div>
        </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default LogicBindingPanel;
