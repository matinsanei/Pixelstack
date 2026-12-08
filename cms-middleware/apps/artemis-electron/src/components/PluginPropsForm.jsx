import React from 'react';
import { Settings, Layout, Type, Palette, MousePointer2 } from 'lucide-react';

/**
 * Phase 28: PluginPropsForm (The Form Engine)
 * Strictly renders UI based on ArtemisPluginConfig
 * Separates Local Component Props from Global Application Styles
 */
export const PluginPropsForm = ({ config, values = {}, globalStyles = {}, onChange, onGlobalChange }) => {
  const handleChange = (key, value) => {
    onChange?.({ ...values, [key]: value });
  };

  const handleGlobalChange = (key, value) => {
    onGlobalChange?.({ ...globalStyles, [key]: value });
  };

  if (!config) return <div className="p-4 text-gray-400">No plugin selected</div>;

  return (
    <div className="flex flex-col h-full bg-gray-50 border-l border-gray-200 w-80 overflow-y-auto">
      
      {/* HEADER */}
      <div className="p-4 border-b border-gray-200 bg-white">
        <div className="flex items-center gap-2 mb-1">
          <Settings className="w-4 h-4 text-indigo-600" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-700">
            {config.componentName}
          </h2>
        </div>
        <p className="text-xs text-gray-500">Component Settings</p>
      </div>

      {/* LOCAL PROPS SECTON (Strict Plugin Schema) */}
      <div className="p-4 space-y-4">
        <h3 className="text-xs font-semibold text-gray-400 uppercase flex items-center gap-2 mb-3">
          <MousePointer2 className="w-3 h-3" /> Plugin Props
        </h3>
        
        {(Array.isArray(config.props) ? config.props : Object.entries(config.props).map(([k, v]) => ({ name: k, ...v }))).map((prop) => {
          const key = prop.name;
          return (
            <div key={key} className="space-y-1">
              <label className="text-xs font-medium text-gray-600 block">
                {prop.label || key}
              </label>

              {/* Text Input */}
              {prop.type === 'text' && (
                <input
                  type="text"
                  value={values[key] ?? prop.defaultValue ?? ''}
                  onChange={(e) => handleChange(key, e.target.value)}
                  className="w-full text-sm px-2 py-1.5 border border-gray-300 rounded focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                />
              )}

              {/* Number Input */}
              {prop.type === 'number' && (
                <input
                  type="number"
                  value={values[key] ?? prop.defaultValue ?? 0}
                  onChange={(e) => handleChange(key, Number(e.target.value))}
                  className="w-full text-sm px-2 py-1.5 border border-gray-300 rounded focus:border-indigo-500 outline-none"
                />
              )}

              {/* Boolean Toggle */}
              {prop.type === 'boolean' && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleChange(key, !(values[key] ?? prop.defaultValue ?? false))}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 ${
                      (values[key] ?? prop.defaultValue) ? 'bg-indigo-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        (values[key] ?? prop.defaultValue) ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                  <span className="text-xs text-gray-500">
                    {(values[key] ?? prop.defaultValue) ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
              )}

              {/* Select Dropdown */}
              {prop.type === 'select' && (
                <select
                  value={values[key] ?? prop.defaultValue ?? ''}
                  onChange={(e) => handleChange(key, e.target.value)}
                  className="w-full text-sm px-2 py-1.5 border border-gray-300 rounded bg-white focus:border-indigo-500 outline-none"
                >
                  {prop.options?.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              )}

              {/* Color Picker */}
              {prop.type === 'color' && (
                <div className="flex gap-2">
                   <input
                     type="color"
                     value={values[key] ?? prop.defaultValue ?? '#000000'}
                     onChange={(e) => handleChange(key, e.target.value)}
                     className="h-8 w-8 cursor-pointer rounded border border-gray-300 p-0.5"
                   />
                   <input
                     type="text"
                     value={values[key] ?? prop.defaultValue ?? '#000000'}
                     onChange={(e) => handleChange(key, e.target.value)}
                     className="flex-1 text-sm px-2 py-1 border border-gray-300 rounded"
                   />
                </div>
              )}
              
              {prop.description && (
                <p className="text-[10px] text-gray-400">{prop.description}</p>
              )}
            </div>
          );
        })}
      </div>

      {/* GLOBAL STYLES SECTION (Layout, Spacing) */}
      <div className="p-4 border-t border-gray-200 bg-gray-100/50 space-y-4 flex-1">
        <h3 className="text-xs font-semibold text-gray-400 uppercase flex items-center gap-2 mb-3">
          <Layout className="w-3 h-3" /> Global Styles (Core)
        </h3>

        {/* Layout Mode */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-600 block">Layout Mode</label>
          <select
            value={globalStyles.layout || 'block'}
            onChange={(e) => handleGlobalChange('layout', e.target.value)}
            className="w-full text-sm px-2 py-1.5 border border-gray-300 rounded bg-white"
          >
            <option value="block">Block</option>
            <option value="flex">Flexbox</option>
            <option value="grid">Grid (CSS)</option>
            <option value="absolute">Absolute</option>
          </select>
        </div>

        {/* Spacing (Padding/Margin) */}
        <div className="grid grid-cols-2 gap-2">
             <div className="space-y-1">
                <label className="text-xs font-medium text-gray-600 block">Padding</label>
                <select
                    value={globalStyles.padding || 'p-0'}
                    onChange={(e) => handleGlobalChange('padding', e.target.value)}
                    className="w-full text-sm px-2 py-1.5 border border-gray-300 rounded bg-white"
                >
                    <option value="p-0">None (0)</option>
                    <option value="p-2">Small (2)</option>
                    <option value="p-4">Medium (4)</option>
                    <option value="p-8">Large (8)</option>
                </select>
             </div>
             <div className="space-y-1">
                <label className="text-xs font-medium text-gray-600 block">Margin</label>
                <select
                    value={globalStyles.margin || 'm-0'}
                    onChange={(e) => handleGlobalChange('margin', e.target.value)}
                    className="w-full text-sm px-2 py-1.5 border border-gray-300 rounded bg-white"
                >
                    <option value="m-0">None (0)</option>
                    <option value="m-2">Small (2)</option>
                    <option value="m-4">Medium (4)</option>
                    <option value="m-auto">Auto</option>
                </select>
             </div>
        </div>

        {/* Width/Height */}
         <div className="grid grid-cols-2 gap-2">
             <div className="space-y-1">
                <label className="text-xs font-medium text-gray-600 block">Width</label>
                <select
                    value={globalStyles.width || 'w-auto'}
                    onChange={(e) => handleGlobalChange('width', e.target.value)}
                    className="w-full text-sm px-2 py-1.5 border border-gray-300 rounded bg-white"
                >
                    <option value="w-auto">Auto</option>
                    <option value="w-full">Full (100%)</option>
                    <option value="w-1/2">Half (50%)</option>
                    <option value="w-screen">Screen</option>
                </select>
             </div>
        </div>

      </div>
    </div>
  );
};
