/**
 * @fileoverview Artemis Visual Editor - Context-Aware Property Inspector
 * @module components/PropertyInspector
 * 
 * Dynamic Property Sidebar that detects selected element type and shows 
 * context-specific Tailwind controls with constrained inputs
 */

import React, { useState, useEffect } from 'react';
import type { Element } from '../types/canvas';

interface PropertyInspectorProps {
  selectedElement: Element | null;
  onUpdate: (elementId: string, updates: Partial<Element>) => void;
}

// Tailwind spacing units (4px system)
const SPACING_UNITS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 72, 80, 96];

// Tailwind font sizes
const FONT_SIZES = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', '8xl', '9xl'];

// Tailwind font weights
const FONT_WEIGHTS = ['thin', 'extralight', 'light', 'normal', 'medium', 'semibold', 'bold', 'extrabold', 'black'];

// Tailwind border radius
const BORDER_RADIUS = ['none', 'sm', '', 'md', 'lg', 'xl', '2xl', '3xl', 'full'];

// Tailwind shadows
const SHADOWS = ['none', 'sm', '', 'md', 'lg', 'xl', '2xl', 'inner'];

export function PropertyInspector({ selectedElement, onUpdate }: PropertyInspectorProps) {
  const [activeTab, setActiveTab] = useState<'typography' | 'layout' | 'decoration' | 'effects'>('typography');
  const [localStyles, setLocalStyles] = useState<Record<string, any>>({});

  useEffect(() => {
    if (selectedElement) {
      setLocalStyles(selectedElement.styles || {});
    }
  }, [selectedElement]);

  if (!selectedElement) {
    return (
      <div className="w-80 bg-gray-900 border-l border-gray-800 p-6 flex items-center justify-center">
        <div className="text-center text-gray-500">
          <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
          </svg>
          <p className="text-lg font-medium">No Element Selected</p>
          <p className="text-sm mt-2">Click an element on the canvas to edit its properties</p>
        </div>
      </div>
    );
  }

  const updateStyle = (key: string, value: any) => {
    const newStyles = { ...localStyles, [key]: value };
    setLocalStyles(newStyles);
    onUpdate(selectedElement.id, { styles: newStyles });
  };

  const tabs = [
    { id: 'typography' as const, label: 'Typography', icon: 'T' },
    { id: 'layout' as const, label: 'Layout', icon: '⊞' },
    { id: 'decoration' as const, label: 'Decoration', icon: '◆' },
    { id: 'effects' as const, label: 'Effects', icon: '✦' }
  ];

  return (
    <div className="w-80 bg-gray-900 border-l border-gray-800 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-semibold text-gray-100">Properties</h3>
          <span className="text-xs text-gray-500 bg-gray-800 px-2 py-1 rounded">
            {selectedElement.type}
          </span>
        </div>
        <p className="text-sm text-gray-400 truncate">{selectedElement.id}</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-800 bg-gray-850">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'text-blue-400 border-b-2 border-blue-400 bg-gray-800'
                : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800'
            }`}
          >
            <span className="mr-2">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {activeTab === 'typography' && <TypographyControls localStyles={localStyles} updateStyle={updateStyle} />}
        {activeTab === 'layout' && <LayoutControls localStyles={localStyles} updateStyle={updateStyle} />}
        {activeTab === 'decoration' && <DecorationControls localStyles={localStyles} updateStyle={updateStyle} />}
        {activeTab === 'effects' && <EffectsControls localStyles={localStyles} updateStyle={updateStyle} />}
      </div>
    </div>
  );
}

// Typography Controls Component
function TypographyControls({ localStyles, updateStyle }: { localStyles: Record<string, any>; updateStyle: (key: string, value: any) => void }) {
  return (
    <>
      {/* Font Size */}
      <PropertySection title="Font Size">
        <div className="grid grid-cols-3 gap-2">
          {FONT_SIZES.map(size => (
            <button
              key={size}
              onClick={() => updateStyle('fontSize', size)}
              className={`px-3 py-2 text-xs font-medium rounded transition-colors ${
                localStyles.fontSize === size
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
            >
              {size}
            </button>
          ))}
        </div>
      </PropertySection>

      {/* Font Weight */}
      <PropertySection title="Font Weight">
        <div className="grid grid-cols-3 gap-2">
          {FONT_WEIGHTS.slice(0, 9).map(weight => (
            <button
              key={weight}
              onClick={() => updateStyle('fontWeight', weight)}
              className={`px-3 py-2 text-xs font-medium rounded transition-colors ${
                localStyles.fontWeight === weight
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
            >
              {weight}
            </button>
          ))}
        </div>
      </PropertySection>

      {/* Line Height */}
      <PropertySection title="Line Height">
        <input
          type="range"
          min="1"
          max="2"
          step="0.1"
          value={localStyles.lineHeight || 1.5}
          onChange={(e) => updateStyle('lineHeight', parseFloat(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>Tight</span>
          <span className="text-gray-300">{localStyles.lineHeight || 1.5}</span>
          <span>Loose</span>
        </div>
      </PropertySection>

      {/* Text Align */}
      <PropertySection title="Text Align">
        <div className="grid grid-cols-4 gap-2">
          {['left', 'center', 'right', 'justify'].map(align => (
            <button
              key={align}
              onClick={() => updateStyle('textAlign', align)}
              className={`px-3 py-2 text-xs font-medium rounded transition-colors ${
                localStyles.textAlign === align
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
            >
              {align[0].toUpperCase()}
            </button>
          ))}
        </div>
      </PropertySection>

      {/* Text Color */}
      <PropertySection title="Text Color">
        <input
          type="color"
          value={localStyles.color || '#ffffff'}
          onChange={(e) => updateStyle('color', e.target.value)}
          className="w-full h-10 rounded cursor-pointer"
        />
      </PropertySection>
    </>
  );
}

// Layout Controls Component
function LayoutControls({ localStyles, updateStyle }: { localStyles: Record<string, any>; updateStyle: (key: string, value: any) => void }) {
  return (
    <>
      {/* Display */}
      <PropertySection title="Display">
        <div className="grid grid-cols-3 gap-2">
          {['block', 'flex', 'grid', 'inline', 'inline-block', 'none'].map(display => (
            <button
              key={display}
              onClick={() => updateStyle('display', display)}
              className={`px-3 py-2 text-xs font-medium rounded transition-colors ${
                localStyles.display === display
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
            >
              {display}
            </button>
          ))}
        </div>
      </PropertySection>

      {/* Flex Direction (if display is flex) */}
      {localStyles.display === 'flex' && (
        <PropertySection title="Flex Direction">
          <div className="grid grid-cols-2 gap-2">
            {['row', 'column', 'row-reverse', 'column-reverse'].map(dir => (
              <button
                key={dir}
                onClick={() => updateStyle('flexDirection', dir)}
                className={`px-3 py-2 text-xs font-medium rounded transition-colors ${
                  localStyles.flexDirection === dir
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                }`}
              >
                {dir}
              </button>
            ))}
          </div>
        </PropertySection>
      )}

      {/* Gap (Tailwind units) */}
      <PropertySection title="Gap">
        <SpacingSlider
          value={localStyles.gap || 0}
          onChange={(value) => updateStyle('gap', value)}
          label="gap"
        />
      </PropertySection>

      {/* Padding */}
      <PropertySection title="Padding">
        <div className="space-y-3">
          <SpacingSlider
            value={localStyles.paddingTop || 0}
            onChange={(value) => updateStyle('paddingTop', value)}
            label="Top"
          />
          <SpacingSlider
            value={localStyles.paddingRight || 0}
            onChange={(value) => updateStyle('paddingRight', value)}
            label="Right"
          />
          <SpacingSlider
            value={localStyles.paddingBottom || 0}
            onChange={(value) => updateStyle('paddingBottom', value)}
            label="Bottom"
          />
          <SpacingSlider
            value={localStyles.paddingLeft || 0}
            onChange={(value) => updateStyle('paddingLeft', value)}
            label="Left"
          />
        </div>
      </PropertySection>

      {/* Margin */}
      <PropertySection title="Margin">
        <div className="space-y-3">
          <SpacingSlider
            value={localStyles.marginTop || 0}
            onChange={(value) => updateStyle('marginTop', value)}
            label="Top"
          />
          <SpacingSlider
            value={localStyles.marginRight || 0}
            onChange={(value) => updateStyle('marginRight', value)}
            label="Right"
          />
          <SpacingSlider
            value={localStyles.marginBottom || 0}
            onChange={(value) => updateStyle('marginBottom', value)}
            label="Bottom"
          />
          <SpacingSlider
            value={localStyles.marginLeft || 0}
            onChange={(value) => updateStyle('marginLeft', value)}
            label="Left"
          />
        </div>
      </PropertySection>
    </>
  );
}

// Decoration Controls Component
function DecorationControls({ localStyles, updateStyle }: { localStyles: Record<string, any>; updateStyle: (key: string, value: any) => void }) {
  return (
    <>
      {/* Background Color */}
      <PropertySection title="Background">
        <input
          type="color"
          value={localStyles.backgroundColor || '#000000'}
          onChange={(e) => updateStyle('backgroundColor', e.target.value)}
          className="w-full h-10 rounded cursor-pointer"
        />
      </PropertySection>

      {/* Border */}
      <PropertySection title="Border Width">
        <div className="grid grid-cols-4 gap-2">
          {[0, 1, 2, 4, 8].map(width => (
            <button
              key={width}
              onClick={() => updateStyle('borderWidth', width)}
              className={`px-3 py-2 text-xs font-medium rounded transition-colors ${
                localStyles.borderWidth === width
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
            >
              {width}
            </button>
          ))}
        </div>
      </PropertySection>

      {/* Border Color */}
      <PropertySection title="Border Color">
        <input
          type="color"
          value={localStyles.borderColor || '#ffffff'}
          onChange={(e) => updateStyle('borderColor', e.target.value)}
          className="w-full h-10 rounded cursor-pointer"
        />
      </PropertySection>

      {/* Border Radius */}
      <PropertySection title="Border Radius">
        <div className="grid grid-cols-3 gap-2">
          {BORDER_RADIUS.map(radius => (
            <button
              key={radius}
              onClick={() => updateStyle('borderRadius', radius)}
              className={`px-3 py-2 text-xs font-medium rounded transition-colors ${
                localStyles.borderRadius === radius
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
            >
              {radius || 'default'}
            </button>
          ))}
        </div>
      </PropertySection>

      {/* Shadow */}
      <PropertySection title="Shadow">
        <div className="grid grid-cols-3 gap-2">
          {SHADOWS.map(shadow => (
            <button
              key={shadow}
              onClick={() => updateStyle('boxShadow', shadow)}
              className={`px-3 py-2 text-xs font-medium rounded transition-colors ${
                localStyles.boxShadow === shadow
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
            >
              {shadow || 'default'}
            </button>
          ))}
        </div>
      </PropertySection>
    </>
  );
}

// Effects Controls Component
function EffectsControls({ localStyles, updateStyle }: { localStyles: Record<string, any>; updateStyle: (key: string, value: any) => void }) {
  return (
    <>
      {/* Opacity */}
      <PropertySection title="Opacity">
        <input
          type="range"
          min="0"
          max="100"
          value={(localStyles.opacity || 1) * 100}
          onChange={(e) => updateStyle('opacity', parseInt(e.target.value) / 100)}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>0%</span>
          <span className="text-gray-300">{Math.round((localStyles.opacity || 1) * 100)}%</span>
          <span>100%</span>
        </div>
      </PropertySection>

      {/* Blur */}
      <PropertySection title="Blur">
        <input
          type="range"
          min="0"
          max="24"
          value={localStyles.blur || 0}
          onChange={(e) => updateStyle('blur', parseInt(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>None</span>
          <span className="text-gray-300">{localStyles.blur || 0}px</span>
          <span>24px</span>
        </div>
      </PropertySection>

      {/* Transform Scale */}
      <PropertySection title="Scale">
        <input
          type="range"
          min="50"
          max="150"
          value={(localStyles.scale || 1) * 100}
          onChange={(e) => updateStyle('scale', parseInt(e.target.value) / 100)}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>50%</span>
          <span className="text-gray-300">{Math.round((localStyles.scale || 1) * 100)}%</span>
          <span>150%</span>
        </div>
      </PropertySection>

      {/* Rotate */}
      <PropertySection title="Rotate">
        <input
          type="range"
          min="0"
          max="360"
          value={localStyles.rotate || 0}
          onChange={(e) => updateStyle('rotate', parseInt(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>0°</span>
          <span className="text-gray-300">{localStyles.rotate || 0}°</span>
          <span>360°</span>
        </div>
      </PropertySection>
    </>
  );
}

// Helper Components
function PropertySection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="text-sm font-medium text-gray-300 mb-3">{title}</h4>
      {children}
    </div>
  );
}

function SpacingSlider({ value, onChange, label }: { value: number; onChange: (value: number) => void; label: string }) {
  const closestUnit = SPACING_UNITS.reduce((prev, curr) =>
    Math.abs(curr - value) < Math.abs(prev - value) ? curr : prev
  );

  return (
    <div>
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs text-gray-400">{label}</span>
        <span className="text-xs text-blue-400 font-mono">{closestUnit}</span>
      </div>
      <input
        type="range"
        min="0"
        max={SPACING_UNITS.length - 1}
        value={SPACING_UNITS.indexOf(closestUnit)}
        onChange={(e) => onChange(SPACING_UNITS[parseInt(e.target.value)])}
        className="w-full"
      />
    </div>
  );
}
