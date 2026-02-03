/**
 * @file PropInspector.jsx
 * @description Visual Prop Inspector UI
 * Dynamically generates input fields based on component schema
 * Part of Parametric UI Orchestrator system
 */

import React, { useState, useEffect } from 'react';
import { 
  Type, Hash, ToggleLeft, Droplet, Sliders, 
  Image as ImageIcon, Package, Save, RotateCcw 
} from 'lucide-react';

/**
 * PropInspector Component
 * @param {Object} props
 * @param {PropSchema} props.schema - Component schema definition
 * @param {Object} props.values - Current prop values
 * @param {Function} props.onChange - Callback when values change
 * @param {Function} props.onSave - Callback when save is clicked
 */
export function PropInspector({ schema, values = {}, onChange, onSave }) {
  const [localValues, setLocalValues] = useState(values);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    setLocalValues(values);
    setIsDirty(false);
  }, [values]);

  const handleFieldChange = (fieldName, value) => {
    const newValues = { ...localValues, [fieldName]: value };
    setLocalValues(newValues);
    setIsDirty(true);
    onChange?.(newValues);
  };

  const handleReset = () => {
    // Reset to schema defaults
    const defaults = {};
    schema.fields.forEach(field => {
      if (field.defaultValue !== undefined) {
        defaults[field.name] = field.defaultValue;
      }
    });
    setLocalValues(defaults);
    setIsDirty(true);
    onChange?.(defaults);
  };

  const handleSave = () => {
    onSave?.(localValues);
    setIsDirty(false);
  };

  const handlePresetApply = (presetName) => {
    const preset = schema.presets?.[presetName];
    if (preset) {
      setLocalValues(preset);
      setIsDirty(true);
      onChange?.(preset);
    }
  };

  const renderField = (field) => {
    const value = localValues[field.name] ?? field.defaultValue;

    switch (field.type) {
      case 'text':
        return (
          <input
            type="text"
            value={value || ''}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder={field.description}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        );

      case 'number':
        return (
          <input
            type="number"
            value={value || 0}
            onChange={(e) => handleFieldChange(field.name, parseFloat(e.target.value))}
            min={field.validation?.min}
            max={field.validation?.max}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        );

      case 'select':
        return (
          <select
            value={value || ''}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            {field.options?.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        );

      case 'toggle':
        return (
          <label className="flex items-center gap-2 cursor-pointer">
            <div className="relative">
              <input
                type="checkbox"
                checked={value || false}
                onChange={(e) => handleFieldChange(field.name, e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:bg-blue-600 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
            </div>
            <span className="text-sm text-gray-600">{value ? 'Enabled' : 'Disabled'}</span>
          </label>
        );

      case 'slider':
        const sliderConfig = field.sliderConfig || { min: 0, max: 100, step: 1 };
        return (
          <div className="space-y-2">
            <div className="flex justify-between text-sm text-gray-600">
              <span>{sliderConfig.min}</span>
              <span className="font-semibold text-blue-600">{value}</span>
              <span>{sliderConfig.max}</span>
            </div>
            <input
              type="range"
              min={sliderConfig.min}
              max={sliderConfig.max}
              step={sliderConfig.step}
              value={value || sliderConfig.defaultValue}
              onChange={(e) => handleFieldChange(field.name, parseFloat(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider-thumb"
            />
            {field.tailwindMapping && (
              <div className="text-xs text-gray-500 mt-1">
                → <code className="bg-gray-100 px-1 rounded">
                  {field.tailwindMapping.valueToClass[value] || value}
                </code>
              </div>
            )}
          </div>
        );

      case 'color':
        return (
          <div className="flex gap-2">
            <input
              type="color"
              value={value || '#000000'}
              onChange={(e) => handleFieldChange(field.name, e.target.value)}
              className="w-12 h-10 border border-gray-300 rounded cursor-pointer"
            />
            <input
              type="text"
              value={value || '#000000'}
              onChange={(e) => handleFieldChange(field.name, e.target.value)}
              placeholder="#000000"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        );

      case 'icon':
        return (
          <input
            type="text"
            value={value || ''}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder="e.g., ShoppingCart, User, Star"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        );

      case 'image':
        return (
          <div className="space-y-2">
            <input
              type="text"
              value={value || ''}
              onChange={(e) => handleFieldChange(field.name, e.target.value)}
              placeholder="Image URL"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {value && (
              <img 
                src={value} 
                alt="Preview" 
                className="w-full h-32 object-cover rounded-md border border-gray-200"
              />
            )}
          </div>
        );

      default:
        return (
          <input
            type="text"
            value={value || ''}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        );
    }
  };

  const getFieldIcon = (type) => {
    switch (type) {
      case 'text': return <Type className="w-4 h-4" />;
      case 'number': return <Hash className="w-4 h-4" />;
      case 'toggle': return <ToggleLeft className="w-4 h-4" />;
      case 'color': return <Droplet className="w-4 h-4" />;
      case 'slider': return <Sliders className="w-4 h-4" />;
      case 'image': return <ImageIcon className="w-4 h-4" />;
      default: return <Package className="w-4 h-4" />;
    }
  };

  if (!schema) {
    return (
      <div className="p-8 text-center text-gray-500">
        <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
        <p>No component selected</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-lg font-semibold text-gray-900">{schema.componentName}</h2>
          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
            v{schema.version}
          </span>
        </div>
        <div className="text-xs text-gray-500 capitalize">{schema.category}</div>
      </div>

      {/* Presets */}
      {schema.presets && Object.keys(schema.presets).length > 0 && (
        <div className="px-6 py-3 bg-blue-50 border-b border-blue-100">
          <div className="text-xs font-medium text-blue-900 mb-2">Quick Presets</div>
          <div className="flex flex-wrap gap-2">
            {Object.keys(schema.presets).map(presetName => (
              <button
                key={presetName}
                onClick={() => handlePresetApply(presetName)}
                className="px-3 py-1 text-xs font-medium text-blue-700 bg-white border border-blue-200 rounded-md hover:bg-blue-100 transition"
              >
                {presetName}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Fields */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
        {schema.fields.map(field => (
          <div key={field.name} className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="text-gray-400">
                {getFieldIcon(field.type)}
              </div>
              <label className="text-sm font-medium text-gray-700">
                {field.label}
                {field.required && <span className="text-red-500 ml-1">*</span>}
              </label>
            </div>
            
            {field.description && (
              <p className="text-xs text-gray-500">{field.description}</p>
            )}
            
            {renderField(field)}
          </div>
        ))}
      </div>

      {/* Footer Actions */}
      <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
        <div className="flex gap-3">
          <button
            onClick={handleReset}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <button
            onClick={handleSave}
            disabled={!isDirty}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition ${
              isDirty
                ? 'text-white bg-blue-600 hover:bg-blue-700'
                : 'text-gray-400 bg-gray-200 cursor-not-allowed'
            }`}
          >
            <Save className="w-4 h-4" />
            Apply Changes
          </button>
        </div>
      </div>
    </div>
  );
}

export default PropInspector;
