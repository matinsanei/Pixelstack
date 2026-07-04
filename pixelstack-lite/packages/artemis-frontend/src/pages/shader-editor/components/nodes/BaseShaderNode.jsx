/**
 * Base Shader Node Component
 * Reusable base component for all shader nodes
 */

import React from 'react';
import { Handle, Position } from '@xyflow/react';

const nodeColors = {
  input: 'from-blue-500 to-blue-600',
  math: 'from-green-500 to-green-600',
  vector: 'from-purple-500 to-purple-600',
  color: 'from-pink-500 to-pink-600',
  output: 'from-red-500 to-red-600',
};

export default function BaseShaderNode({ data, type = 'input' }) {
  const { label, inputs = [], outputs = [], category = 'input' } = data;

  return (
    <div className="bg-slate-800 rounded-lg border-2 border-slate-600 shadow-xl min-w-[160px]">
      {/* Header */}
      <div className={`px-3 py-2 bg-gradient-to-r ${nodeColors[category]} rounded-t-md`}>
        <div className="text-white text-sm font-semibold">{label}</div>
        <div className="text-white/70 text-xs">{type}</div>
      </div>

      {/* Body */}
      <div className="px-3 py-2">
        {/* Input Handles */}
        {inputs.map((input, index) => (
          <div key={`input-${index}`} className="flex items-center gap-2 mb-1.5 relative">
            <Handle
              type="target"
              position={Position.Left}
              id={input.name}
              className="w-3 h-3 !bg-blue-400 !border-2 !border-slate-900"
              style={{ left: -6 }}
            />
            <span className="text-xs text-slate-300">{input.name}</span>
            <span className="text-[10px] text-slate-500 ml-auto">{input.type}</span>
          </div>
        ))}

        {/* Output Handles */}
        {outputs.map((output, index) => (
          <div key={`output-${index}`} className="flex items-center gap-2 mb-1.5 relative justify-end">
            <span className="text-[10px] text-slate-500 mr-auto">{output.type}</span>
            <span className="text-xs text-slate-300">{output.name}</span>
            <Handle
              type="source"
              position={Position.Right}
              id={output.name}
              className="w-3 h-3 !bg-purple-400 !border-2 !border-slate-900"
              style={{ right: -6 }}
            />
          </div>
        ))}

        {/* No inputs/outputs message */}
        {inputs.length === 0 && outputs.length === 0 && (
          <div className="text-xs text-slate-500 italic">No connections</div>
        )}
      </div>
    </div>
  );
}
