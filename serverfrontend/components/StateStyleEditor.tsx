/**
 * @fileoverview State-Based Styling Editor (Hover/Focus/Active)
 * @module components/StateStyleEditor
 * 
 * Allows designers to define pseudo-state styles with Tailwind prefixes
 */

import React, { useState } from 'react';
import type { Element } from '../types/canvas';

type PseudoState = 'default' | 'hover' | 'focus' | 'active' | 'disabled';

interface StateStyleEditorProps {
  selectedElement: Element | null;
  onUpdate: (elementId: string, updates: Partial<Element>) => void;
}

export function StateStyleEditor({ selectedElement, onUpdate }: StateStyleEditorProps) {
  const [activeState, setActiveState] = useState<PseudoState>('default');

  if (!selectedElement) {
    return null;
  }

  const stateStyles = selectedElement.stateStyles || {
    default: {},
    hover: {},
    focus: {},
    active: {},
    disabled: {}
  };

  const updateStateStyle = (state: PseudoState, key: string, value: any) => {
    const newStateStyles = {
      ...stateStyles,
      [state]: {
        ...stateStyles[state],
        [key]: value
      }
    };
    onUpdate(selectedElement.id, { stateStyles: newStateStyles });
  };

  const states: Array<{ id: PseudoState; label: string; icon: string; color: string }> = [
    { id: 'default', label: 'Default', icon: '◯', color: 'blue' },
    { id: 'hover', label: 'Hover', icon: '◐', color: 'purple' },
    { id: 'focus', label: 'Focus', icon: '◎', color: 'green' },
    { id: 'active', label: 'Active', icon: '◉', color: 'orange' },
    { id: 'disabled', label: 'Disabled', icon: '⊘', color: 'gray' }
  ];

  const currentStateStyles = stateStyles[activeState] || {};

  return (
    <div className="border-t border-gray-800 bg-gray-900">
      {/* State Tabs */}
      <div className="flex overflow-x-auto border-b border-gray-800 bg-gray-850">
        {states.map(state => (
          <button
            key={state.id}
            onClick={() => setActiveState(state.id)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
              activeState === state.id
                ? `text-${state.color}-400 border-b-2 border-${state.color}-400 bg-gray-800`
                : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800'
            }`}
          >
            <span className="text-lg">{state.icon}</span>
            {state.label}
          </button>
        ))}
      </div>

      {/* State-Specific Controls */}
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between mb-4">
          <h4 className="text-sm font-semibold text-gray-300">
            {activeState === 'default' ? 'Default Styles' : `${activeState.charAt(0).toUpperCase() + activeState.slice(1)} State`}
          </h4>
          {activeState !== 'default' && (
            <button
              onClick={() => {
                const newStateStyles = { ...stateStyles };
                delete newStateStyles[activeState];
                onUpdate(selectedElement.id, { stateStyles: newStateStyles });
              }}
              className="text-xs text-red-400 hover:text-red-300"
            >
              Reset State
            </button>
          )}
        </div>

        {/* Background Color */}
        <PropertyControl label="Background">
          <div className="flex gap-2">
            <input
              type="color"
              value={currentStateStyles.backgroundColor || '#000000'}
              onChange={(e) => updateStateStyle(activeState, 'backgroundColor', e.target.value)}
              className="w-12 h-10 rounded cursor-pointer"
            />
            <input
              type="text"
              value={currentStateStyles.backgroundColor || ''}
              onChange={(e) => updateStateStyle(activeState, 'backgroundColor', e.target.value)}
              placeholder="transparent"
              className="flex-1 px-3 py-2 bg-gray-800 text-gray-300 text-sm rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </PropertyControl>

        {/* Text Color */}
        <PropertyControl label="Text Color">
          <div className="flex gap-2">
            <input
              type="color"
              value={currentStateStyles.color || '#ffffff'}
              onChange={(e) => updateStateStyle(activeState, 'color', e.target.value)}
              className="w-12 h-10 rounded cursor-pointer"
            />
            <input
              type="text"
              value={currentStateStyles.color || ''}
              onChange={(e) => updateStateStyle(activeState, 'color', e.target.value)}
              placeholder="currentColor"
              className="flex-1 px-3 py-2 bg-gray-800 text-gray-300 text-sm rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </PropertyControl>

        {/* Border Color */}
        <PropertyControl label="Border Color">
          <div className="flex gap-2">
            <input
              type="color"
              value={currentStateStyles.borderColor || '#ffffff'}
              onChange={(e) => updateStateStyle(activeState, 'borderColor', e.target.value)}
              className="w-12 h-10 rounded cursor-pointer"
            />
            <input
              type="text"
              value={currentStateStyles.borderColor || ''}
              onChange={(e) => updateStateStyle(activeState, 'borderColor', e.target.value)}
              placeholder="transparent"
              className="flex-1 px-3 py-2 bg-gray-800 text-gray-300 text-sm rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </PropertyControl>

        {/* Shadow */}
        <PropertyControl label="Shadow">
          <div className="grid grid-cols-3 gap-2">
            {['none', 'sm', '', 'md', 'lg', 'xl', '2xl'].map(shadow => (
              <button
                key={shadow}
                onClick={() => updateStateStyle(activeState, 'boxShadow', shadow)}
                className={`px-3 py-2 text-xs font-medium rounded transition-colors ${
                  currentStateStyles.boxShadow === shadow
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                }`}
              >
                {shadow || 'default'}
              </button>
            ))}
          </div>
        </PropertyControl>

        {/* Opacity */}
        <PropertyControl label="Opacity">
          <input
            type="range"
            min="0"
            max="100"
            value={(currentStateStyles.opacity || 1) * 100}
            onChange={(e) => updateStateStyle(activeState, 'opacity', parseInt(e.target.value) / 100)}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>0%</span>
            <span className="text-gray-300">{Math.round((currentStateStyles.opacity || 1) * 100)}%</span>
            <span>100%</span>
          </div>
        </PropertyControl>

        {/* Scale (for hover effects) */}
        {activeState === 'hover' && (
          <PropertyControl label="Scale">
            <input
              type="range"
              min="90"
              max="110"
              value={(currentStateStyles.scale || 1) * 100}
              onChange={(e) => updateStateStyle(activeState, 'scale', parseInt(e.target.value) / 100)}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>90%</span>
              <span className="text-gray-300">{Math.round((currentStateStyles.scale || 1) * 100)}%</span>
              <span>110%</span>
            </div>
          </PropertyControl>
        )}

        {/* Transition Duration */}
        <PropertyControl label="Transition">
          <div className="grid grid-cols-4 gap-2">
            {[75, 100, 150, 200, 300, 500, 700, 1000].map(duration => (
              <button
                key={duration}
                onClick={() => updateStateStyle(activeState, 'transitionDuration', duration)}
                className={`px-2 py-2 text-xs font-medium rounded transition-colors ${
                  currentStateStyles.transitionDuration === duration
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                }`}
              >
                {duration}ms
              </button>
            ))}
          </div>
        </PropertyControl>

        {/* Focus Ring (for focus state) */}
        {activeState === 'focus' && (
          <>
            <PropertyControl label="Ring Width">
              <div className="grid grid-cols-4 gap-2">
                {[0, 1, 2, 4, 8].map(width => (
                  <button
                    key={width}
                    onClick={() => updateStateStyle(activeState, 'ringWidth', width)}
                    className={`px-3 py-2 text-xs font-medium rounded transition-colors ${
                      currentStateStyles.ringWidth === width
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                    }`}
                  >
                    {width}
                  </button>
                ))}
              </div>
            </PropertyControl>

            <PropertyControl label="Ring Color">
              <div className="flex gap-2">
                <input
                  type="color"
                  value={currentStateStyles.ringColor || '#3b82f6'}
                  onChange={(e) => updateStateStyle(activeState, 'ringColor', e.target.value)}
                  className="w-12 h-10 rounded cursor-pointer"
                />
                <input
                  type="text"
                  value={currentStateStyles.ringColor || ''}
                  onChange={(e) => updateStateStyle(activeState, 'ringColor', e.target.value)}
                  placeholder="blue-500"
                  className="flex-1 px-3 py-2 bg-gray-800 text-gray-300 text-sm rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </PropertyControl>
          </>
        )}

        {/* Preview */}
        <div className="mt-6 p-4 bg-gray-800 rounded-lg">
          <p className="text-xs text-gray-400 mb-2">Preview</p>
          <div
            className="px-4 py-2 bg-gray-700 text-gray-200 rounded transition-all duration-200"
            style={{
              ...currentStateStyles,
              cursor: 'pointer'
            }}
          >
            Sample Element
          </div>
          <p className="text-xs text-gray-500 mt-2">
            {activeState === 'hover' && 'Hover over to see effect'}
            {activeState === 'focus' && 'Click to focus'}
            {activeState === 'active' && 'Hold click to see active state'}
          </p>
        </div>

        {/* Generated Tailwind Classes */}
        <div className="mt-4 p-3 bg-gray-850 rounded border border-gray-700">
          <p className="text-xs text-gray-400 mb-2">Generated Classes:</p>
          <code className="text-xs text-green-400 font-mono break-all">
            {generateTailwindClasses(activeState, currentStateStyles)}
          </code>
        </div>
      </div>
    </div>
  );
}

// Helper Components
function PropertyControl({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-400 mb-2">{label}</label>
      {children}
    </div>
  );
}

// Generate Tailwind classes from state styles
function generateTailwindClasses(state: PseudoState, styles: Record<string, any>): string {
  const classes: string[] = [];
  const prefix = state === 'default' ? '' : `${state}:`;

  // Background
  if (styles.backgroundColor) {
    classes.push(`${prefix}bg-[${styles.backgroundColor}]`);
  }

  // Text Color
  if (styles.color) {
    classes.push(`${prefix}text-[${styles.color}]`);
  }

  // Border
  if (styles.borderColor) {
    classes.push(`${prefix}border-[${styles.borderColor}]`);
  }

  // Shadow
  if (styles.boxShadow) {
    const shadowClass = styles.boxShadow === '' ? 'shadow' : `shadow-${styles.boxShadow}`;
    classes.push(`${prefix}${shadowClass}`);
  }

  // Opacity
  if (styles.opacity !== undefined && styles.opacity !== 1) {
    classes.push(`${prefix}opacity-${Math.round(styles.opacity * 100)}`);
  }

  // Scale
  if (styles.scale && styles.scale !== 1) {
    classes.push(`${prefix}scale-${Math.round(styles.scale * 100)}`);
  }

  // Transition
  if (styles.transitionDuration) {
    classes.push(`transition duration-${styles.transitionDuration}`);
  }

  // Focus Ring
  if (state === 'focus') {
    if (styles.ringWidth) {
      classes.push(`${prefix}ring-${styles.ringWidth}`);
    }
    if (styles.ringColor) {
      classes.push(`${prefix}ring-[${styles.ringColor}]`);
    }
  }

  return classes.join(' ') || 'No styles defined';
}
