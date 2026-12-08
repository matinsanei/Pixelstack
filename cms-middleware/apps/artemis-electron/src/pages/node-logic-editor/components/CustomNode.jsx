import React, { memo } from 'react';
import { Handle, Position } from 'reactflow';
import Icon from '../../../components/AppIcon';

const CustomNode = ({ data, selected }) => {
  const { label, type, icon, color, inputs = [], outputs = [], config = {} } = data;

  return (
    <div className={`
      bg-workspace-surface border-2 rounded-lg shadow-md min-w-48 transition-all duration-200
      ${selected ? 'border-primary shadow-lg' : 'border-workspace-border hover:border-primary/50'}
    `}>
      {/* Node Header */}
      <div className={`${color} px-3 py-2 rounded-t-md`}>
        <div className="flex items-center space-x-2">
          <Icon name={icon} size={16} color="white" />
          <span className="text-white text-sm font-medium truncate">{label}</span>
        </div>
      </div>
      {/* Node Body */}
      <div className="p-3">
        {/* Input Handles */}
        {inputs?.length > 0 && (
          <div className="space-y-2 mb-3">
            <div className="text-xs font-medium text-muted-foreground">Inputs</div>
            {inputs?.map((input, index) => (
              <div key={input?.id} className="relative flex items-center">
                <Handle
                  type="target"
                  position={Position?.Left}
                  id={input?.id}
                  style={{
                    top: `${20 + (index * 24)}px`,
                    left: '-8px',
                    width: '12px',
                    height: '12px',
                    backgroundColor: getTypeColor(input?.type),
                    border: '2px solid white'
                  }}
                />
                <div className="ml-2 flex-1">
                  <div className="text-xs text-foreground">{input?.label}</div>
                  <div className="text-xs text-muted-foreground">{input?.type}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Configuration Preview */}
        {Object.keys(config)?.length > 0 && (
          <div className="mb-3 p-2 bg-workspace-panel rounded border">
            <div className="text-xs font-medium text-muted-foreground mb-1">Config</div>
            {Object.entries(config)?.slice(0, 2)?.map(([key, value]) => (
              <div key={key} className="text-xs text-foreground truncate">
                <span className="text-muted-foreground">{key}:</span> {String(value)}
              </div>
            ))}
            {Object.keys(config)?.length > 2 && (
              <div className="text-xs text-muted-foreground">+{Object.keys(config)?.length - 2} more</div>
            )}
          </div>
        )}

        {/* Output Handles */}
        {outputs?.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-muted-foreground">Outputs</div>
            {outputs?.map((output, index) => (
              <div key={output?.id} className="relative flex items-center justify-end">
                <Handle
                  type="source"
                  position={Position?.Right}
                  id={output?.id}
                  style={{
                    top: `${inputs?.length * 24 + 60 + (index * 24)}px`,
                    right: '-8px',
                    width: '12px',
                    height: '12px',
                    backgroundColor: getTypeColor(output?.type),
                    border: '2px solid white'
                  }}
                />
                <div className="mr-2 flex-1 text-right">
                  <div className="text-xs text-foreground">{output?.label}</div>
                  <div className="text-xs text-muted-foreground">{output?.type}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Node Status Indicator */}
        <div className="flex items-center justify-between mt-3 pt-2 border-t border-workspace-border">
          <div className="flex items-center space-x-1">
            <div className="w-2 h-2 bg-success rounded-full"></div>
            <span className="text-xs text-muted-foreground">Ready</span>
          </div>
          <div className="text-xs text-muted-foreground">
            {type}
          </div>
        </div>
      </div>
      {/* Selection Indicator */}
      {selected && (
        <div className="absolute -inset-1 border-2 border-primary rounded-lg pointer-events-none opacity-50"></div>
      )}
    </div>
  );
};

const getTypeColor = (type) => {
  const colorMap = {
    'string': '#3b82f6',    // blue
    'number': '#10b981',    // green
    'boolean': '#f59e0b',   // amber
    'object': '#8b5cf6',    // purple
    'array': '#ef4444',     // red
    'function': '#06b6d4',  // cyan
    'any': '#6b7280'        // gray
  };
  return colorMap?.[type] || colorMap?.any;
};

export default memo(CustomNode);