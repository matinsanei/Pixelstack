import React, { useState, useCallback } from 'react';
import { ChevronDown, ChevronRight, Info } from 'lucide-react';

/**
 * PropsPanel - Interactive props editor with type-safe inputs
 */
export default function PropsPanel({ component, props, onChange }) {
  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    styling: false,
    advanced: false,
  });

  if (!component) return null;

  const toggleSection = (section) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  // Detect prop types from component metadata
  const propDefinitions = component.metadata?.props || inferPropsFromComponent(component);

  const renderPropInput = (propName, propDef) => {
    const currentValue = props[propName] ?? propDef.default;

    switch (propDef.type) {
      case 'string':
        return (
          <input
            type="text"
            value={currentValue}
            onChange={(e) => onChange(propName, e.target.value)}
            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder={propDef.placeholder}
          />
        );

      case 'number':
        return (
          <input
            type="number"
            value={currentValue}
            onChange={(e) => onChange(propName, parseFloat(e.target.value))}
            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            min={propDef.min}
            max={propDef.max}
            step={propDef.step}
          />
        );

      case 'boolean':
        return (
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={currentValue}
              onChange={(e) => onChange(propName, e.target.checked)}
              className="w-4 h-4 text-blue-500 border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              {propDef.label || 'Enabled'}
            </span>
          </label>
        );

      case 'select':
        return (
          <select
            value={currentValue}
            onChange={(e) => onChange(propName, e.target.value)}
            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            {propDef.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        );

      case 'color':
        return (
          <div className="flex gap-2">
            <input
              type="color"
              value={currentValue}
              onChange={(e) => onChange(propName, e.target.value)}
              className="w-12 h-8 border border-gray-300 dark:border-gray-600 rounded cursor-pointer"
            />
            <input
              type="text"
              value={currentValue}
              onChange={(e) => onChange(propName, e.target.value)}
              className="flex-1 px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white font-mono"
              placeholder="#000000"
            />
          </div>
        );

      case 'textarea':
        return (
          <textarea
            value={currentValue}
            onChange={(e) => onChange(propName, e.target.value)}
            rows={propDef.rows || 3}
            className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            placeholder={propDef.placeholder}
          />
        );

      default:
        return (
          <input
            type="text"
            value={JSON.stringify(currentValue)}
            onChange={(e) => {
              try {
                onChange(propName, JSON.parse(e.target.value));
              } catch {
                onChange(propName, e.target.value);
              }
            }}
            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white font-mono"
          />
        );
    }
  };

  // Group props by category
  const groupedProps = {
    basic: {},
    styling: {},
    advanced: {},
  };

  Object.entries(propDefinitions).forEach(([name, def]) => {
    const category = def.category || 'basic';
    groupedProps[category][name] = def;
  });

  const renderPropSection = (title, category, propsObj) => {
    const isExpanded = expandedSections[category];
    const propCount = Object.keys(propsObj).length;

    if (propCount === 0) return null;

    return (
      <div className="border-b border-gray-200 dark:border-gray-700">
        <button
          onClick={() => toggleSection(category)}
          className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
        >
          <span className="text-sm font-medium text-gray-900 dark:text-white flex items-center gap-2">
            {isExpanded ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
            {title}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {propCount} {propCount === 1 ? 'prop' : 'props'}
          </span>
        </button>

        {isExpanded && (
          <div className="px-4 pb-4 space-y-3">
            {Object.entries(propsObj).map(([name, def]) => (
              <div key={name}>
                <label className="block mb-1.5">
                  <span className="text-xs font-medium text-gray-700 dark:text-gray-300 flex items-center gap-1">
                    {def.label || name}
                    {def.required && (
                      <span className="text-red-500">*</span>
                    )}
                    {def.description && (
                      <span className="group relative">
                        <Info className="w-3 h-3 text-gray-400 cursor-help" />
                        <span className="absolute left-0 bottom-full mb-1 hidden group-hover:block bg-gray-900 text-white text-xs rounded px-2 py-1 whitespace-nowrap z-10">
                          {def.description}
                        </span>
                      </span>
                    )}
                  </span>
                </label>
                {renderPropInput(name, def)}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-full overflow-y-auto">
      {/* Component Info */}
      <div className="px-4 py-3 bg-blue-50 dark:bg-blue-900/20 border-b border-blue-100 dark:border-blue-900">
        <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-100">
          {component.type || 'Component'}
        </h3>
        {component.metadata?.description && (
          <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
            {component.metadata.description}
          </p>
        )}
      </div>

      {/* Props Sections */}
      {renderPropSection('Basic Props', 'basic', groupedProps.basic)}
      {renderPropSection('Styling', 'styling', groupedProps.styling)}
      {renderPropSection('Advanced', 'advanced', groupedProps.advanced)}

      {/* No Props Message */}
      {Object.keys(propDefinitions).length === 0 && (
        <div className="p-8 text-center text-gray-500 dark:text-gray-400">
          <Info className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p className="text-sm">No editable props available</p>
        </div>
      )}
    </div>
  );
}

/**
 * Infer prop definitions from component structure
 * Fallback when metadata is not available
 */
function inferPropsFromComponent(component) {
  const props = {};

  // Infer from component.props if available
  if (component.props) {
    Object.entries(component.props).forEach(([name, value]) => {
      props[name] = {
        type: typeof value === 'boolean' ? 'boolean' :
              typeof value === 'number' ? 'number' :
              'string',
        default: value,
        label: name.charAt(0).toUpperCase() + name.slice(1).replace(/([A-Z])/g, ' $1'),
      };
    });
  }

  // Common props for all components
  if (component.type === 'button') {
    props.label = { type: 'string', default: 'Button', category: 'basic' };
    props.variant = {
      type: 'select',
      options: [
        { value: 'primary', label: 'Primary' },
        { value: 'secondary', label: 'Secondary' },
        { value: 'outline', label: 'Outline' },
      ],
      default: 'primary',
      category: 'basic',
    };
    props.disabled = { type: 'boolean', default: false, category: 'basic' };
  }

  if (component.type === 'text') {
    props.content = { type: 'textarea', default: 'Text content', rows: 2, category: 'basic' };
    props.fontSize = { type: 'number', default: 16, min: 8, max: 72, category: 'styling' };
    props.fontWeight = {
      type: 'select',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'bold', label: 'Bold' },
        { value: '600', label: 'Semibold' },
      ],
      default: 'normal',
      category: 'styling',
    };
    props.color = { type: 'color', default: '#000000', category: 'styling' };
  }

  return props;
}
