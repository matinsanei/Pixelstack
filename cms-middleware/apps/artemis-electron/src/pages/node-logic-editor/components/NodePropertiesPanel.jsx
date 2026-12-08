import React, { useState, useEffect } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';

const NodePropertiesPanel = ({ selectedNode, onNodeUpdate, onClose, className = "" }) => {
  const [properties, setProperties] = useState({});
  const [activeTab, setActiveTab] = useState('config');

  useEffect(() => {
    if (selectedNode) {
      setProperties({
        label: selectedNode?.data?.label || '',
        ...(selectedNode?.data?.config || {})
      });
    }
  }, [selectedNode]);

  const handlePropertyChange = (key, value) => {
    const updatedProperties = { ...properties, [key]: value };
    setProperties(updatedProperties);
    
    if (onNodeUpdate) {
      const updatedNode = {
        ...selectedNode,
        data: {
          ...selectedNode?.data,
          label: key === 'label' ? value : selectedNode?.data?.label,
          config: key === 'label' ? selectedNode?.data?.config : { ...selectedNode?.data?.config, [key]: value }
        }
      };
      onNodeUpdate(updatedNode);
    }
  };

  const getNodeTypeConfig = (nodeType) => {
    const configMap = {
      'api-get': [
        { key: 'url', label: 'API URL', type: 'text', placeholder: 'https://api.example.com/endpoint' },
        { key: 'headers', label: 'Headers', type: 'textarea', placeholder: '{"Authorization": "Bearer token"}' },
        { key: 'timeout', label: 'Timeout (ms)', type: 'number', placeholder: '5000' }
      ],
      'api-post': [
        { key: 'url', label: 'API URL', type: 'text', placeholder: 'https://api.example.com/endpoint' },
        { key: 'method', label: 'HTTP Method', type: 'select', options: [
          { value: 'POST', label: 'POST' },
          { value: 'PUT', label: 'PUT' },
          { value: 'PATCH', label: 'PATCH' }
        ]},
        { key: 'headers', label: 'Headers', type: 'textarea', placeholder: '{"Content-Type": "application/json"}' }
      ],
      'condition': [
        { key: 'condition', label: 'Condition', type: 'text', placeholder: 'value > 10' },
        { key: 'operator', label: 'Operator', type: 'select', options: [
          { value: '>', label: 'Greater than' },
          { value: '<', label: 'Less than' },
          { value: '===', label: 'Equal to' },
          { value: '!==', label: 'Not equal to' }
        ]}
      ],
      'filter': [
        { key: 'condition', label: 'Filter Function', type: 'textarea', placeholder: 'item => item.active === true' },
        { key: 'property', label: 'Property to Filter', type: 'text', placeholder: 'status' }
      ],
      'javascript': [
        { key: 'code', label: 'JavaScript Code', type: 'textarea', placeholder: 'return input * 2;' },
        { key: 'async', label: 'Async Function', type: 'select', options: [
          { value: 'false', label: 'No' },
          { value: 'true', label: 'Yes' }
        ]}
      ]
    };
    return configMap?.[nodeType] || [];
  };

  const renderConfigTab = () => {
    if (!selectedNode) return null;

    const configFields = getNodeTypeConfig(selectedNode?.data?.type);

    return (
      <div className="space-y-4">
        {/* Node Label */}
        <Input
          label="Node Label"
          type="text"
          value={properties?.label || ''}
          onChange={(e) => handlePropertyChange('label', e?.target?.value)}
          placeholder="Enter node name"
        />
        {/* Type-specific Configuration */}
        {configFields?.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-foreground">Configuration</h4>
            {configFields?.map((field) => {
              if (field?.type === 'select') {
                return (
                  <Select
                    key={field?.key}
                    label={field?.label}
                    options={field?.options}
                    value={properties?.[field?.key] || field?.options?.[0]?.value || ''}
                    onChange={(value) => handlePropertyChange(field?.key, value)}
                  />
                );
              } else if (field?.type === 'textarea') {
                return (
                  <div key={field?.key} className="space-y-1">
                    <label className="text-sm font-medium text-foreground">{field?.label}</label>
                    <textarea
                      value={properties?.[field?.key] || ''}
                      onChange={(e) => handlePropertyChange(field?.key, e?.target?.value)}
                      placeholder={field?.placeholder}
                      rows={3}
                      className="w-full px-3 py-2 text-sm bg-workspace-panel border border-workspace-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                    />
                  </div>
                );
              } else {
                return (
                  <Input
                    key={field?.key}
                    label={field?.label}
                    type={field?.type}
                    value={properties?.[field?.key] || ''}
                    onChange={(e) => handlePropertyChange(field?.key, e?.target?.value)}
                    placeholder={field?.placeholder}
                  />
                );
              }
            })}
          </div>
        )}
      </div>
    );
  };

  const renderConnectionsTab = () => {
    if (!selectedNode) return null;

    const { inputs = [], outputs = [] } = selectedNode?.data;

    return (
      <div className="space-y-4">
        {/* Input Connections */}
        {inputs?.length > 0 && (
          <div>
            <h4 className="text-sm font-medium text-foreground mb-3">Input Connections</h4>
            <div className="space-y-2">
              {inputs?.map((input) => (
                <div key={input?.id} className="flex items-center justify-between p-2 bg-workspace-panel rounded border">
                  <div className="flex items-center space-x-2">
                    <div 
                      className="w-3 h-3 rounded-full border-2 border-white"
                      style={{ backgroundColor: getTypeColor(input?.type) }}
                    ></div>
                    <div>
                      <div className="text-sm text-foreground">{input?.label}</div>
                      <div className="text-xs text-muted-foreground">{input?.type}</div>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Not connected
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {/* Output Connections */}
        {outputs?.length > 0 && (
          <div>
            <h4 className="text-sm font-medium text-foreground mb-3">Output Connections</h4>
            <div className="space-y-2">
              {outputs?.map((output) => (
                <div key={output?.id} className="flex items-center justify-between p-2 bg-workspace-panel rounded border">
                  <div className="flex items-center space-x-2">
                    <div 
                      className="w-3 h-3 rounded-full border-2 border-white"
                      style={{ backgroundColor: getTypeColor(output?.type) }}
                    ></div>
                    <div>
                      <div className="text-sm text-foreground">{output?.label}</div>
                      <div className="text-xs text-muted-foreground">{output?.type}</div>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Not connected
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const getTypeColor = (type) => {
    const colorMap = {
      'string': '#3b82f6',
      'number': '#10b981',
      'boolean': '#f59e0b',
      'object': '#8b5cf6',
      'array': '#ef4444',
      'function': '#06b6d4',
      'any': '#6b7280'
    };
    return colorMap?.[type] || colorMap?.any;
  };

  if (!selectedNode) {
    return (
      <div className={`bg-workspace-surface border-l border-workspace-border h-full flex items-center justify-center ${className}`}>
        <div className="text-center p-8">
          <Icon name="MousePointer" size={48} className="mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold text-foreground mb-2">No Node Selected</h3>
          <p className="text-sm text-muted-foreground">
            Click on a node to view and edit its properties
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-workspace-surface border-l border-workspace-border h-full flex flex-col ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-workspace-border">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-foreground">Node Properties</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            iconName="X"
            iconSize={16}
            className="h-6 w-6 p-0"
          />
        </div>

        {/* Node Info */}
        <div className="flex items-center space-x-2 p-2 bg-workspace-panel rounded">
          <div className={`w-8 h-8 ${selectedNode?.data?.color} rounded flex items-center justify-center`}>
            <Icon name={selectedNode?.data?.icon} size={16} color="white" />
          </div>
          <div>
            <div className="text-sm font-medium text-foreground">{selectedNode?.data?.label}</div>
            <div className="text-xs text-muted-foreground">ID: {selectedNode?.id}</div>
          </div>
        </div>
      </div>
      {/* Tabs */}
      <div className="flex border-b border-workspace-border">
        <button
          onClick={() => setActiveTab('config')}
          className={`
            flex-1 px-4 py-2 text-sm font-medium transition-colors
            ${activeTab === 'config' ?'text-primary border-b-2 border-primary bg-workspace-hover' :'text-muted-foreground hover:text-foreground hover:bg-workspace-hover'
            }
          `}
        >
          Configuration
        </button>
        <button
          onClick={() => setActiveTab('connections')}
          className={`
            flex-1 px-4 py-2 text-sm font-medium transition-colors
            ${activeTab === 'connections' ?'text-primary border-b-2 border-primary bg-workspace-hover' :'text-muted-foreground hover:text-foreground hover:bg-workspace-hover'
            }
          `}
        >
          Connections
        </button>
      </div>
      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === 'config' && renderConfigTab()}
        {activeTab === 'connections' && renderConnectionsTab()}
      </div>
      {/* Footer Actions */}
      <div className="p-4 border-t border-workspace-border">
        <div className="flex space-x-2">
          <Button
            variant="outline"
            size="sm"
            fullWidth
            iconName="Copy"
            iconPosition="left"
            iconSize={14}
          >
            Duplicate
          </Button>
          <Button
            variant="destructive"
            size="sm"
            fullWidth
            iconName="Trash2"
            iconPosition="left"
            iconSize={14}
          >
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NodePropertiesPanel;