/**
 * Node Library - Draggable Node Palette
 * Categorized list of available shader nodes
 */

import React from 'react';
import {
  Circle,
  Square,
  Triangle,
  Palette,
  Image,
  Clock,
  Mouse,
  Plus,
  Minus,
  X,
  Divide,
  Waves,
  Combine,
  Split,
  Droplet,
} from 'lucide-react';

const nodeCategories = [
  {
    name: 'Input',
    color: 'blue',
    nodes: [
      { type: 'uv', label: 'UV Coordinates', icon: Square, description: 'Texture coordinates' },
      { type: 'time', label: 'Time', icon: Clock, description: 'Animated time value' },
      { type: 'mouse', label: 'Mouse', icon: Mouse, description: 'Mouse position' },
      { type: 'color', label: 'Color', icon: Palette, description: 'RGB color input' },
      { type: 'texture', label: 'Texture', icon: Image, description: 'Image sampler' },
    ],
  },
  {
    name: 'Math',
    color: 'green',
    nodes: [
      { type: 'add', label: 'Add', icon: Plus, description: 'A + B' },
      { type: 'subtract', label: 'Subtract', icon: Minus, description: 'A - B' },
      { type: 'multiply', label: 'Multiply', icon: X, description: 'A × B' },
      { type: 'divide', label: 'Divide', icon: Divide, description: 'A ÷ B' },
      { type: 'sin', label: 'Sine', icon: Waves, description: 'sin(x)' },
      { type: 'cos', label: 'Cosine', icon: Waves, description: 'cos(x)' },
    ],
  },
  {
    name: 'Vector',
    color: 'purple',
    nodes: [
      { type: 'combine-xyz', label: 'Combine XYZ', icon: Combine, description: 'Combine to vec3' },
      { type: 'separate-xyz', label: 'Separate XYZ', icon: Split, description: 'Split vec3' },
      { type: 'normalize', label: 'Normalize', icon: Droplet, description: 'Normalize vector' },
    ],
  },
  {
    name: 'Color',
    color: 'pink',
    nodes: [
      { type: 'rgb', label: 'RGB', icon: Palette, description: 'RGB color' },
      { type: 'mix-rgb', label: 'Mix RGB', icon: Droplet, description: 'Mix two colors' },
    ],
  },
  {
    name: 'Output',
    color: 'red',
    nodes: [
      { type: 'output', label: 'Fragment Color', icon: Circle, description: 'Final output' },
    ],
  },
];

const colorClasses = {
  blue: 'bg-blue-500/20 border-blue-500 text-blue-300',
  green: 'bg-green-500/20 border-green-500 text-green-300',
  purple: 'bg-purple-500/20 border-purple-500 text-purple-300',
  pink: 'bg-pink-500/20 border-pink-500 text-pink-300',
  red: 'bg-red-500/20 border-red-500 text-red-300',
};

function NodeItem({ node, color }) {
  const Icon = node.icon;

  const onDragStart = (event) => {
    event.dataTransfer.setData('application/reactflow', node.type);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div
      draggable
      onDragStart={onDragStart}
      className={`
        p-2 rounded-lg border cursor-grab active:cursor-grabbing
        ${colorClasses[color]}
        hover:scale-105 transition-transform
        group
      `}
    >
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="text-xs font-medium truncate">{node.label}</div>
          <div className="text-[10px] text-slate-400 truncate">{node.description}</div>
        </div>
      </div>
    </div>
  );
}

export default function NodeLibrary() {
  return (
    <div className="p-3 space-y-4">
      {nodeCategories.map((category) => (
        <div key={category.name}>
          <h3 className="text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wide">
            {category.name}
          </h3>
          <div className="space-y-1.5">
            {category.nodes.map((node) => (
              <NodeItem key={node.type} node={node} color={category.color} />
            ))}
          </div>
        </div>
      ))}

      <div className="pt-4 border-t border-slate-700">
        <p className="text-xs text-slate-500 italic">
          💡 Drag nodes to canvas to start building your shader
        </p>
      </div>
    </div>
  );
}
