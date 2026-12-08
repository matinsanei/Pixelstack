import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';

const PropertyPanel = ({
  selectedElement = null,
  onPropertyChange,
  onClose,
  className = ""
}) => {
  const [activeTab, setActiveTab] = useState('layout');
  const [expandedNodes, setExpandedNodes] = useState(['root', 'body', 'main']);
  const [structureView, setStructureView] = useState('tree'); // 'tree', 'visual', or 'preview'

  // Mock HTML Structure
  const mockHTMLStructure = {
    id: 'root',
    tag: 'html',
    children: [
      {
        id: 'head',
        tag: 'head',
        children: [
          { id: 'meta', tag: 'meta', attrs: { charset: 'UTF-8' } },
          { id: 'title', tag: 'title', content: 'Page Title' }
        ]
      },
      {
        id: 'body',
        tag: 'body',
        display: 'flex',
        flexDirection: 'column',
        children: [
          {
            id: 'header',
            tag: 'header',
            display: 'flex',
            justifyContent: 'space-between',
            position: 'sticky',
            children: [
              { id: 'logo', tag: 'div', content: 'Logo' },
              { id: 'nav', tag: 'nav', display: 'flex', gap: '1rem', children: [
                { id: 'nav-item-1', tag: 'a', content: 'Home' },
                { id: 'nav-item-2', tag: 'a', content: 'About' },
                { id: 'nav-item-3', tag: 'a', content: 'Contact' }
              ]}
            ]
          },
          {
            id: 'hero',
            tag: 'section',
            display: 'grid',
            gridTemplateColumns: '2fr 1fr',
            gap: '2rem',
            children: [
              { id: 'hero-content', tag: 'div', display: 'flex', flexDirection: 'column', gap: '1rem' },
              { id: 'hero-image', tag: 'div', content: 'Image' }
            ]
          },
          {
            id: 'main',
            tag: 'main',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '1.5rem',
            overflowY: 'auto',
            children: [
              { id: 'card1', tag: 'div', display: 'flex', flexDirection: 'column', gap: '0.5rem', children: [
                { id: 'card1-image', tag: 'div', content: 'Image' },
                { id: 'card1-content', tag: 'div', content: 'Content' }
              ]},
              { id: 'card2', tag: 'div', display: 'flex', flexDirection: 'column', gap: '0.5rem', children: [
                { id: 'card2-image', tag: 'div', content: 'Image' },
                { id: 'card2-content', tag: 'div', content: 'Content' }
              ]},
              { id: 'card3', tag: 'div', display: 'flex', flexDirection: 'column', gap: '0.5rem', children: [
                { id: 'card3-image', tag: 'div', content: 'Image' },
                { id: 'card3-content', tag: 'div', content: 'Content' }
              ]}
            ]
          },
          {
            id: 'features',
            tag: 'section',
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '1rem',
            children: [
              { id: 'feature1', tag: 'div', display: 'flex', flexDirection: 'column' },
              { id: 'feature2', tag: 'div', display: 'flex', flexDirection: 'column' },
              { id: 'feature3', tag: 'div', display: 'flex', flexDirection: 'column' },
              { id: 'feature4', tag: 'div', display: 'flex', flexDirection: 'column' }
            ]
          },
          {
            id: 'footer',
            tag: 'footer',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '2rem',
            position: 'relative',
            zIndex: 10,
            children: [
              { id: 'footer-col1', tag: 'div', display: 'flex', flexDirection: 'column' },
              { id: 'footer-col2', tag: 'div', display: 'flex', flexDirection: 'column' },
              { id: 'footer-col3', tag: 'div', display: 'flex', flexDirection: 'column' }
            ]
          }
        ]
      }
    ]
  };

  const toggleNode = (nodeId) => {
    setExpandedNodes(prev => 
      prev.includes(nodeId) 
        ? prev.filter(id => id !== nodeId)
        : [...prev, nodeId]
    );
  };

  const renderTreeNode = (node, depth = 0) => {
    const hasChildren = node.children && node.children.length > 0;
    const isExpanded = expandedNodes.includes(node.id);
    
    return (
      <div key={node.id} style={{ marginLeft: `${depth * 16}px` }} className="select-none">
        <div className="flex items-center gap-1 py-1 px-2 hover:bg-accent/50 rounded text-xs group cursor-pointer">
          {hasChildren && (
            <button
              onClick={() => toggleNode(node.id)}
              className="w-4 h-4 flex items-center justify-center hover:bg-accent rounded"
            >
              {isExpanded ? '▼' : '▶'}
            </button>
          )}
          {!hasChildren && <div className="w-4" />}
          
          <Icon name="Code" size={12} className="text-primary" />
          <span className="font-mono text-foreground">&lt;{node.tag}&gt;</span>
          
          {node.display && (
            <span className="text-[10px] px-1 py-0.5 bg-blue-500/10 text-blue-600 rounded border border-blue-500/20">
              {node.display}
            </span>
          )}
          {node.position && node.position !== 'static' && (
            <span className="text-[10px] px-1 py-0.5 bg-purple-500/10 text-purple-600 rounded border border-purple-500/20">
              {node.position}
            </span>
          )}
          {node.overflowY && node.overflowY !== 'visible' && (
            <span className="text-[10px] px-1 py-0.5 bg-orange-500/10 text-orange-600 rounded border border-orange-500/20">
              overflow: {node.overflowY}
            </span>
          )}
          {node.zIndex && (
            <span className="text-[10px] px-1 py-0.5 bg-green-500/10 text-green-600 rounded border border-green-500/20">
              z: {node.zIndex}
            </span>
          )}
        </div>
        
        {/* Flexbox/Grid Details */}
        {isExpanded && (node.flexDirection || node.gridTemplateColumns || node.justifyContent || node.gap) && (
          <div className="ml-8 mt-1 mb-2 p-2 bg-accent/30 rounded border border-border text-[10px] space-y-0.5">
            {node.flexDirection && (
              <div className="flex items-center gap-1">
                <Icon name="ArrowRight" size={10} className="text-muted-foreground" />
                <span className="text-muted-foreground">flex-direction:</span>
                <span className="text-foreground font-medium">{node.flexDirection}</span>
              </div>
            )}
            {node.justifyContent && (
              <div className="flex items-center gap-1">
                <Icon name="AlignCenter" size={10} className="text-muted-foreground" />
                <span className="text-muted-foreground">justify-content:</span>
                <span className="text-foreground font-medium">{node.justifyContent}</span>
              </div>
            )}
            {node.gridTemplateColumns && (
              <div className="flex items-center gap-1">
                <Icon name="Grid3x3" size={10} className="text-muted-foreground" />
                <span className="text-muted-foreground">grid-template-columns:</span>
                <span className="text-foreground font-medium">{node.gridTemplateColumns}</span>
              </div>
            )}
            {node.gap && (
              <div className="flex items-center gap-1">
                <Icon name="Maximize2" size={10} className="text-muted-foreground" />
                <span className="text-muted-foreground">gap:</span>
                <span className="text-foreground font-medium">{node.gap}</span>
              </div>
            )}
          </div>
        )}
        
        {isExpanded && hasChildren && (
          <div>
            {node.children.map(child => renderTreeNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const renderVisualTreeContent = () => {
    const renderVisualNode = (node, depth = 0, isLast = false, parentLine = '') => {
      const hasChildren = node.children && node.children.length > 0;
      
      // Visual tree connectors
      const connector = depth === 0 ? '' : isLast ? '└─ ' : '├─ ';
      const childPrefix = depth === 0 ? '' : isLast ? '   ' : '│  ';
      
      return (
        <div key={node.id}>
          {/* Node representation */}
          <div className="flex items-start gap-2 py-1.5 group">
            <div className="flex-shrink-0 font-mono text-xs text-muted-foreground select-none" style={{ width: `${depth * 24 + 24}px` }}>
              {parentLine + connector}
            </div>
            
            <div className="flex-1 min-w-0">
              {/* Node Box */}
              <div className={`
                p-2 rounded-lg border-2 transition-all
                ${node.display === 'flex' ? 'border-blue-500/50 bg-blue-500/5' : 
                  node.display === 'grid' ? 'border-purple-500/50 bg-purple-500/5' : 
                  'border-border bg-card'}
                hover:shadow-md group-hover:border-primary/50
              `}>
                {/* Tag name */}
                <div className="flex items-center gap-2 mb-1">
                  <div className="px-2 py-0.5 bg-primary/10 rounded text-xs font-mono font-semibold text-primary">
                    {node.tag}
                  </div>
                  {node.id !== 'root' && (
                    <div className="text-[10px] text-muted-foreground font-mono">
                      #{node.id}
                    </div>
                  )}
                </div>
                
                {/* Layout info */}
                <div className="flex flex-wrap gap-1 mt-1">
                  {node.display && (
                    <div className="flex items-center gap-1 px-1.5 py-0.5 bg-blue-500/10 rounded text-[10px]">
                      <Icon name="Box" size={10} className="text-blue-600" />
                      <span className="text-blue-600 font-medium">{node.display}</span>
                    </div>
                  )}
                  {node.position && node.position !== 'static' && (
                    <div className="flex items-center gap-1 px-1.5 py-0.5 bg-purple-500/10 rounded text-[10px]">
                      <Icon name="Move" size={10} className="text-purple-600" />
                      <span className="text-purple-600 font-medium">{node.position}</span>
                    </div>
                  )}
                  {node.overflowY && node.overflowY !== 'visible' && (
                    <div className="flex items-center gap-1 px-1.5 py-0.5 bg-orange-500/10 rounded text-[10px]">
                      <Icon name="ArrowDownUp" size={10} className="text-orange-600" />
                      <span className="text-orange-600 font-medium">{node.overflowY}</span>
                    </div>
                  )}
                  {node.zIndex && (
                    <div className="flex items-center gap-1 px-1.5 py-0.5 bg-green-500/10 rounded text-[10px]">
                      <Icon name="Layers" size={10} className="text-green-600" />
                      <span className="text-green-600 font-medium">z:{node.zIndex}</span>
                    </div>
                  )}
                </div>
                
                {/* Flexbox/Grid visual indicators */}
                {node.display === 'flex' && (
                  <div className="mt-2 p-1.5 bg-blue-500/5 rounded border border-blue-500/20">
                    <div className="flex items-center gap-2 text-[10px]">
                      <Icon name="ArrowRight" size={10} className="text-blue-600" />
                      <span className="text-blue-600">
                        {node.flexDirection || 'row'} • {node.justifyContent || 'start'}
                      </span>
                    </div>
                  </div>
                )}
                
                {node.display === 'grid' && (
                  <div className="mt-2 p-1.5 bg-purple-500/5 rounded border border-purple-500/20">
                    <div className="flex items-center gap-2 text-[10px]">
                      <Icon name="Grid3x3" size={10} className="text-purple-600" />
                      <span className="text-purple-600">
                        {node.gridTemplateColumns || 'auto'}
                      </span>
                    </div>
                  </div>
                )}
                
                {/* Content preview */}
                {node.content && (
                  <div className="mt-1.5 text-[10px] text-muted-foreground italic truncate">
                    "{node.content}"
                  </div>
                )}
                
                {/* Children count */}
                {hasChildren && (
                  <div className="mt-1.5 flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Icon name="Folders" size={10} />
                    <span>{node.children.length} child{node.children.length > 1 ? 'ren' : ''}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
          
          {/* Render children */}
          {hasChildren && (
            <div>
              {node.children.map((child, index) => 
                renderVisualNode(
                  child, 
                  depth + 1, 
                  index === node.children.length - 1,
                  parentLine + childPrefix
                )
              )}
            </div>
          )}
        </div>
      );
    };

    return (
      <div className="space-y-3">
        {/* Legend */}
        <div className="p-3 bg-accent/20 rounded-lg border border-border">
          <p className="text-xs font-semibold text-foreground mb-2">Color Coding:</p>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded border-2 border-blue-500/50 bg-blue-500/10"></div>
              <span className="text-muted-foreground">Flexbox Container</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded border-2 border-purple-500/50 bg-purple-500/10"></div>
              <span className="text-muted-foreground">Grid Container</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded border-2 border-border bg-card"></div>
              <span className="text-muted-foreground">Standard Element</span>
            </div>
          </div>
        </div>

        {/* Visual Tree */}
        <div className="space-y-1">
          {renderVisualNode(mockHTMLStructure)}
        </div>

        {/* Info */}
        <div className="p-3 bg-accent/10 rounded-lg border border-border">
          <div className="flex items-start gap-2">
            <Icon name="Lightbulb" size={14} className="text-primary mt-0.5" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              Each box shows the element with its layout properties. 
              <span className="font-semibold text-foreground"> Colored borders</span> indicate 
              the display type for quick identification.
            </p>
          </div>
        </div>
      </div>
    );
  };

  // Render Layout Preview (Real graphical representation)
  const renderLayoutPreview = () => {
    const renderRealNode = (node, depth = 0) => {
      if (!node) return null;

      // Map layout properties to actual CSS
      const getLayoutStyles = (node) => {
        const styles = {
          border: '2px solid rgb(59, 130, 246)',
          backgroundColor: 'rgba(59, 130, 246, 0.08)',
          padding: '8px',
          margin: '4px',
          borderRadius: '6px',
          minHeight: '40px',
          position: 'relative'
        };

        // Get layout from either node.layout or directly from node
        const layout = node.layout || node;

        // Apply display
        if (layout.display === 'flex') {
          styles.display = 'flex';
          styles.flexDirection = layout.flexDirection || 'row';
          styles.justifyContent = layout.justifyContent || 'flex-start';
          styles.alignItems = layout.alignItems || 'stretch';
          styles.gap = layout.gap || '0px';
          styles.backgroundColor = 'rgba(59, 130, 246, 0.12)';
          styles.borderColor = 'rgb(59, 130, 246)';
        } else if (layout.display === 'grid') {
          styles.display = 'grid';
          styles.gridTemplateColumns = layout.gridTemplateColumns || 'repeat(3, 1fr)';
          styles.gap = layout.gap || '0px';
          styles.backgroundColor = 'rgba(168, 85, 247, 0.12)';
          styles.borderColor = 'rgb(168, 85, 247)';
        } else if (layout.display === 'block') {
          styles.display = 'block';
        } else if (layout.display === 'inline-block') {
          styles.display = 'inline-block';
        }

        // Apply position
        if (layout.position === 'absolute') {
          styles.position = 'absolute';
          styles.backgroundColor = 'rgba(245, 158, 11, 0.12)';
          styles.borderColor = 'rgb(245, 158, 11)';
        } else if (layout.position === 'relative') {
          styles.position = 'relative';
        } else if (layout.position === 'fixed') {
          styles.position = 'fixed';
          styles.backgroundColor = 'rgba(239, 68, 68, 0.12)';
          styles.borderColor = 'rgb(239, 68, 68)';
        } else if (layout.position === 'sticky') {
          styles.position = 'sticky';
          styles.top = '0';
          styles.backgroundColor = 'rgba(245, 158, 11, 0.12)';
          styles.borderColor = 'rgb(245, 158, 11)';
        }

        // Apply overflow
        if (layout.overflow) {
          styles.overflow = layout.overflow;
          if (layout.overflow === 'auto' || layout.overflow === 'scroll') {
            styles.maxHeight = '150px';
          }
        }
        if (layout.overflowY) {
          styles.overflowY = layout.overflowY;
          if (layout.overflowY === 'auto' || layout.overflowY === 'scroll') {
            styles.maxHeight = '200px';
          }
        }

        // Apply z-index
        if (layout.zIndex !== undefined) {
          styles.zIndex = layout.zIndex;
        }

        return styles;
      };

      const layoutStyles = getLayoutStyles(node);

      return (
        <div
          key={node.id}
          style={layoutStyles}
          className="relative group"
        >
          {/* Element Label */}
          <div className="absolute -top-2 left-2 px-2 py-0.5 bg-primary text-primary-foreground text-[9px] font-mono rounded-full shadow-sm z-10">
            {node.tag}
          </div>

          {/* Layout Info Badge */}
          {node.layout && (
            <div className="absolute -top-2 right-2 flex gap-1 z-10">
              {node.layout.display && (
                <span className="px-1.5 py-0.5 bg-blue-500 text-white text-[8px] font-bold rounded-full">
                  {node.layout.display}
                </span>
              )}
              {node.layout.position && node.layout.position !== 'static' && (
                <span className="px-1.5 py-0.5 bg-orange-500 text-white text-[8px] font-bold rounded-full">
                  {node.layout.position}
                </span>
              )}
            </div>
          )}

          {/* Children */}
          {node.children && node.children.length > 0 && (
            <div className="mt-6">
              {node.children.map(child => renderRealNode(child, depth + 1))}
            </div>
          )}

          {/* Placeholder content for leaf nodes */}
          {(!node.children || node.children.length === 0) && (
            <div className="h-8 flex items-center justify-center opacity-50">
              <span className="text-[10px] text-muted-foreground font-mono">content</span>
            </div>
          )}
        </div>
      );
    };

    return (
      <div className="p-4 bg-workspace-surface">
        {/* Info Header */}
        <div className="mb-4 p-3 bg-primary/10 rounded-lg border border-primary/20">
          <div className="flex items-start gap-2">
            <Icon name="Monitor" size={14} className="text-primary mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-foreground mb-1">Layout Preview</p>
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                Real graphical representation showing actual positioning and hierarchy.
                Colors indicate layout types: <span className="text-blue-600 font-medium">Flex (Blue)</span>, 
                <span className="text-purple-600 font-medium"> Grid (Purple)</span>, 
                <span className="text-orange-600 font-medium"> Positioned (Orange)</span>
              </p>
            </div>
          </div>
        </div>

        {/* Real Layout Render */}
        <div className="border-2 border-dashed border-border rounded-lg p-2 bg-card overflow-auto max-h-[600px]">
          {renderRealNode(mockHTMLStructure)}
        </div>

        {/* Legend */}
        <div className="mt-4 p-3 bg-accent/20 rounded-lg border border-border">
          <p className="text-xs font-medium text-foreground mb-2">Display Types:</p>
          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded border-2 border-blue-500" style={{backgroundColor: 'rgba(59, 130, 246, 0.12)'}}></div>
              <span>Flex Container</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded border-2 border-purple-500" style={{backgroundColor: 'rgba(168, 85, 247, 0.12)'}}></div>
              <span>Grid Container</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded border-2 border-orange-500" style={{backgroundColor: 'rgba(245, 158, 11, 0.12)'}}></div>
              <span>Positioned (abs/sticky)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded border-2 border-blue-500" style={{backgroundColor: 'rgba(59, 130, 246, 0.08)'}}></div>
              <span>Standard Element</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderHTMLStructureView = () => (
    <div className="flex flex-col h-full">
      {/* Toggle Buttons Header */}
      <div className="p-3 border-b border-workspace-border bg-workspace-surface">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setStructureView('tree')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-all ${
              structureView === 'tree'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'bg-accent/50 text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            <Icon name="List" size={14} />
            <span>Tree</span>
          </button>
          <button
            onClick={() => setStructureView('visual')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-all ${
              structureView === 'visual'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'bg-accent/50 text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            <Icon name="Network" size={14} />
            <span>Visual</span>
          </button>
          <button
            onClick={() => setStructureView('preview')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-all ${
              structureView === 'preview'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'bg-accent/50 text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            <Icon name="Monitor" size={14} />
            <span>Preview</span>
          </button>
        </div>
      </div>

      {/* Content based on selected view */}
      {structureView === 'tree' ? (
        <>
          {/* Legend */}
          <div className="p-3 border-b border-border bg-accent/20">
            <p className="text-xs font-medium text-muted-foreground mb-2">Legend:</p>
            <div className="flex flex-wrap gap-2 text-[10px]">
              <span className="px-1.5 py-0.5 bg-blue-500/10 text-blue-600 rounded border border-blue-500/20">Display</span>
              <span className="px-1.5 py-0.5 bg-purple-500/10 text-purple-600 rounded border border-purple-500/20">Position</span>
              <span className="px-1.5 py-0.5 bg-orange-500/10 text-orange-600 rounded border border-orange-500/20">Overflow</span>
              <span className="px-1.5 py-0.5 bg-green-500/10 text-green-600 rounded border border-green-500/20">Z-Index</span>
            </div>
          </div>

          {/* Tree View */}
          <div className="flex-1 overflow-y-auto p-3">
            {renderTreeNode(mockHTMLStructure)}
          </div>

          {/* Info Footer */}
          <div className="p-3 border-t border-border bg-accent/10">
            <div className="flex items-start gap-2">
              <Icon name="Info" size={14} className="text-primary mt-0.5" />
              <p className="text-xs text-muted-foreground leading-relaxed">
                This shows the <span className="font-semibold text-foreground">structural layout</span> of your page.
                Click any element on canvas to edit its properties.
              </p>
            </div>
          </div>
        </>
      ) : structureView === 'visual' ? (
        <>
          {/* Visual Tree View */}
          <div className="flex-1 overflow-y-auto p-3">
            {renderVisualTreeContent()}
          </div>
        </>
      ) : (
        <>
          {/* Layout Preview */}
          <div className="flex-1 overflow-y-auto">
            {renderLayoutPreview()}
          </div>
        </>
      )}
    </div>
  );

  if (!selectedElement) {
    return (
      <div className={`bg-workspace-panel border-l border-workspace-border flex flex-col transition-transform duration-300 ease-in-out ${className}`}>
        {renderHTMLStructureView()}
      </div>
    );
  }

  const layoutOptions = [
    { value: 'block', label: 'Block' },
    { value: 'inline', label: 'Inline' },
    { value: 'flex', label: 'Flex' },
    { value: 'grid', label: 'Grid' }
  ];

  const alignmentOptions = [
    { value: 'left', label: 'Left' },
    { value: 'center', label: 'Center' },
    { value: 'right', label: 'Right' },
    { value: 'justify', label: 'Justify' }
  ];

  const handlePropertyUpdate = (property, value) => {
    if (onPropertyChange) {
      onPropertyChange(selectedElement?.id, property, value);
    }
  };

  const renderLayoutTab = () => (
    <div className="space-y-4">
      <div className="space-y-3">
        <h4 className="text-sm font-medium text-foreground">Dimensions</h4>
        <div className="grid grid-cols-2 gap-2">
          <Input
            label="Width"
            type="text"
            placeholder="auto"
            value={selectedElement?.width || ''}
            onChange={(e) => handlePropertyUpdate('width', e?.target?.value)}
          />
          <Input
            label="Height"
            type="text"
            placeholder="auto"
            value={selectedElement?.height || ''}
            onChange={(e) => handlePropertyUpdate('height', e?.target?.value)}
          />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-medium text-foreground">Position</h4>
        <div className="grid grid-cols-2 gap-2">
          <Input
            label="X"
            type="number"
            value={selectedElement?.x || 0}
            onChange={(e) => handlePropertyUpdate('x', parseInt(e?.target?.value))}
          />
          <Input
            label="Y"
            type="number"
            value={selectedElement?.y || 0}
            onChange={(e) => handlePropertyUpdate('y', parseInt(e?.target?.value))}
          />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-medium text-foreground">Spacing</h4>
        <Input
          label="Margin"
          type="text"
          placeholder="0px"
          value={selectedElement?.margin || ''}
          onChange={(e) => handlePropertyUpdate('margin', e?.target?.value)}
        />
        <Input
          label="Padding"
          type="text"
          placeholder="0px"
          value={selectedElement?.padding || ''}
          onChange={(e) => handlePropertyUpdate('padding', e?.target?.value)}
        />
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-medium text-foreground">Display</h4>
        <Select
          label="Display Type"
          options={layoutOptions}
          value={selectedElement?.display || 'block'}
          onChange={(value) => handlePropertyUpdate('display', value)}
        />
      </div>
    </div>
  );

  const renderStyleTab = () => (
    <div className="space-y-4">
      <div className="space-y-3">
        <h4 className="text-sm font-medium text-foreground">Background</h4>
        <Input
          label="Background Color"
          type="text"
          placeholder="#ffffff"
          value={selectedElement?.backgroundColor || ''}
          onChange={(e) => handlePropertyUpdate('backgroundColor', e?.target?.value)}
        />
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-medium text-foreground">Border</h4>
        <Input
          label="Border Width"
          type="text"
          placeholder="1px"
          value={selectedElement?.borderWidth || ''}
          onChange={(e) => handlePropertyUpdate('borderWidth', e?.target?.value)}
        />
        <Input
          label="Border Color"
          type="text"
          placeholder="#e2e8f0"
          value={selectedElement?.borderColor || ''}
          onChange={(e) => handlePropertyUpdate('borderColor', e?.target?.value)}
        />
        <Input
          label="Border Radius"
          type="text"
          placeholder="0px"
          value={selectedElement?.borderRadius || ''}
          onChange={(e) => handlePropertyUpdate('borderRadius', e?.target?.value)}
        />
      </div>

      {selectedElement?.type === 'text' && (
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-foreground">Typography</h4>
          <Input
            label="Font Size"
            type="text"
            placeholder="16px"
            value={selectedElement?.fontSize || ''}
            onChange={(e) => handlePropertyUpdate('fontSize', e?.target?.value)}
          />
          <Input
            label="Font Weight"
            type="text"
            placeholder="400"
            value={selectedElement?.fontWeight || ''}
            onChange={(e) => handlePropertyUpdate('fontWeight', e?.target?.value)}
          />
          <Input
            label="Color"
            type="text"
            placeholder="#000000"
            value={selectedElement?.color || ''}
            onChange={(e) => handlePropertyUpdate('color', e?.target?.value)}
          />
          <Select
            label="Text Align"
            options={alignmentOptions}
            value={selectedElement?.textAlign || 'left'}
            onChange={(value) => handlePropertyUpdate('textAlign', value)}
          />
        </div>
      )}
    </div>
  );

  const renderStructureTab = () => (
    <div className="space-y-4">
      {/* Display & Position */}
      <div className="space-y-3">
        <h4 className="text-sm font-medium text-foreground flex items-center gap-2">
          <Icon name="Box" size={14} className="text-primary" />
          Display & Flow
        </h4>
        <Select
          label="Display"
          options={[
            { value: 'block', label: 'Block' },
            { value: 'inline-block', label: 'Inline Block' },
            { value: 'inline', label: 'Inline' },
            { value: 'flex', label: 'Flex' },
            { value: 'inline-flex', label: 'Inline Flex' },
            { value: 'grid', label: 'Grid' },
            { value: 'inline-grid', label: 'Inline Grid' },
            { value: 'none', label: 'None' }
          ]}
          value={selectedElement?.display || 'block'}
          onChange={(value) => handlePropertyUpdate('display', value)}
        />
        <Select
          label="Position"
          options={[
            { value: 'static', label: 'Static' },
            { value: 'relative', label: 'Relative' },
            { value: 'absolute', label: 'Absolute' },
            { value: 'fixed', label: 'Fixed' },
            { value: 'sticky', label: 'Sticky' }
          ]}
          value={selectedElement?.position || 'static'}
          onChange={(value) => handlePropertyUpdate('position', value)}
        />
      </div>

      {/* Flexbox Layout */}
      {(selectedElement?.display === 'flex' || selectedElement?.display === 'inline-flex') && (
        <div className="space-y-3 p-3 bg-accent/30 rounded-lg border border-border">
          <h4 className="text-sm font-medium text-foreground flex items-center gap-2">
            <Icon name="Columns" size={14} className="text-primary" />
            Flexbox Properties
          </h4>
          <Select
            label="Flex Direction"
            options={[
              { value: 'row', label: 'Row →' },
              { value: 'row-reverse', label: 'Row Reverse ←' },
              { value: 'column', label: 'Column ↓' },
              { value: 'column-reverse', label: 'Column Reverse ↑' }
            ]}
            value={selectedElement?.flexDirection || 'row'}
            onChange={(value) => handlePropertyUpdate('flexDirection', value)}
          />
          <Select
            label="Justify Content"
            options={[
              { value: 'flex-start', label: 'Start' },
              { value: 'center', label: 'Center' },
              { value: 'flex-end', label: 'End' },
              { value: 'space-between', label: 'Space Between' },
              { value: 'space-around', label: 'Space Around' },
              { value: 'space-evenly', label: 'Space Evenly' }
            ]}
            value={selectedElement?.justifyContent || 'flex-start'}
            onChange={(value) => handlePropertyUpdate('justifyContent', value)}
          />
          <Select
            label="Align Items"
            options={[
              { value: 'flex-start', label: 'Start' },
              { value: 'center', label: 'Center' },
              { value: 'flex-end', label: 'End' },
              { value: 'stretch', label: 'Stretch' },
              { value: 'baseline', label: 'Baseline' }
            ]}
            value={selectedElement?.alignItems || 'stretch'}
            onChange={(value) => handlePropertyUpdate('alignItems', value)}
          />
          <Select
            label="Flex Wrap"
            options={[
              { value: 'nowrap', label: 'No Wrap' },
              { value: 'wrap', label: 'Wrap' },
              { value: 'wrap-reverse', label: 'Wrap Reverse' }
            ]}
            value={selectedElement?.flexWrap || 'nowrap'}
            onChange={(value) => handlePropertyUpdate('flexWrap', value)}
          />
          <Input
            label="Gap"
            type="text"
            placeholder="0px"
            value={selectedElement?.gap || ''}
            onChange={(e) => handlePropertyUpdate('gap', e?.target?.value)}
          />
        </div>
      )}

      {/* Grid Layout */}
      {(selectedElement?.display === 'grid' || selectedElement?.display === 'inline-grid') && (
        <div className="space-y-3 p-3 bg-accent/30 rounded-lg border border-border">
          <h4 className="text-sm font-medium text-foreground flex items-center gap-2">
            <Icon name="Grid3x3" size={14} className="text-primary" />
            Grid Properties
          </h4>
          <Input
            label="Grid Template Columns"
            type="text"
            placeholder="repeat(3, 1fr)"
            value={selectedElement?.gridTemplateColumns || ''}
            onChange={(e) => handlePropertyUpdate('gridTemplateColumns', e?.target?.value)}
          />
          <Input
            label="Grid Template Rows"
            type="text"
            placeholder="auto"
            value={selectedElement?.gridTemplateRows || ''}
            onChange={(e) => handlePropertyUpdate('gridTemplateRows', e?.target?.value)}
          />
          <Input
            label="Grid Gap"
            type="text"
            placeholder="0px"
            value={selectedElement?.gridGap || ''}
            onChange={(e) => handlePropertyUpdate('gridGap', e?.target?.value)}
          />
          <Select
            label="Justify Items"
            options={[
              { value: 'start', label: 'Start' },
              { value: 'center', label: 'Center' },
              { value: 'end', label: 'End' },
              { value: 'stretch', label: 'Stretch' }
            ]}
            value={selectedElement?.justifyItems || 'stretch'}
            onChange={(value) => handlePropertyUpdate('justifyItems', value)}
          />
          <Select
            label="Align Items"
            options={[
              { value: 'start', label: 'Start' },
              { value: 'center', label: 'Center' },
              { value: 'end', label: 'End' },
              { value: 'stretch', label: 'Stretch' }
            ]}
            value={selectedElement?.alignItems || 'stretch'}
            onChange={(value) => handlePropertyUpdate('alignItems', value)}
          />
        </div>
      )}

      {/* Overflow & Scroll */}
      <div className="space-y-3">
        <h4 className="text-sm font-medium text-foreground flex items-center gap-2">
          <Icon name="ArrowDownUp" size={14} className="text-primary" />
          Overflow & Scroll
        </h4>
        <Select
          label="Overflow X"
          options={[
            { value: 'visible', label: 'Visible' },
            { value: 'hidden', label: 'Hidden' },
            { value: 'scroll', label: 'Scroll' },
            { value: 'auto', label: 'Auto' }
          ]}
          value={selectedElement?.overflowX || 'visible'}
          onChange={(value) => handlePropertyUpdate('overflowX', value)}
        />
        <Select
          label="Overflow Y"
          options={[
            { value: 'visible', label: 'Visible' },
            { value: 'hidden', label: 'Hidden' },
            { value: 'scroll', label: 'Scroll' },
            { value: 'auto', label: 'Auto' }
          ]}
          value={selectedElement?.overflowY || 'visible'}
          onChange={(value) => handlePropertyUpdate('overflowY', value)}
        />
      </div>

      {/* Z-Index & Order */}
      <div className="space-y-3">
        <h4 className="text-sm font-medium text-foreground flex items-center gap-2">
          <Icon name="Layers" size={14} className="text-primary" />
          Stacking & Order
        </h4>
        <Input
          label="Z-Index"
          type="number"
          placeholder="auto"
          value={selectedElement?.zIndex || ''}
          onChange={(e) => handlePropertyUpdate('zIndex', e?.target?.value)}
        />
        {(selectedElement?.display === 'flex' || selectedElement?.display === 'grid') && (
          <Input
            label="Order"
            type="number"
            placeholder="0"
            value={selectedElement?.order || ''}
            onChange={(e) => handlePropertyUpdate('order', e?.target?.value)}
          />
        )}
      </div>

      {/* Float & Clear */}
      <div className="space-y-3">
        <h4 className="text-sm font-medium text-foreground flex items-center gap-2">
          <Icon name="Move" size={14} className="text-primary" />
          Float & Clear
        </h4>
        <Select
          label="Float"
          options={[
            { value: 'none', label: 'None' },
            { value: 'left', label: 'Left' },
            { value: 'right', label: 'Right' }
          ]}
          value={selectedElement?.float || 'none'}
          onChange={(value) => handlePropertyUpdate('float', value)}
        />
        <Select
          label="Clear"
          options={[
            { value: 'none', label: 'None' },
            { value: 'left', label: 'Left' },
            { value: 'right', label: 'Right' },
            { value: 'both', label: 'Both' }
          ]}
          value={selectedElement?.clear || 'none'}
          onChange={(value) => handlePropertyUpdate('clear', value)}
        />
      </div>
    </div>
  );

  const renderContentTab = () => (
    <div className="space-y-4">
      {selectedElement?.type === 'text' && (
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-foreground">Text Content</h4>
          <Input
            label="Text"
            type="text"
            placeholder="Enter text content"
            value={selectedElement?.content || ''}
            onChange={(e) => handlePropertyUpdate('content', e?.target?.value)}
          />
        </div>
      )}

      {selectedElement?.type === 'button' && (
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-foreground">Button Content</h4>
          <Input
            label="Button Text"
            type="text"
            placeholder="Click me"
            value={selectedElement?.content || ''}
            onChange={(e) => handlePropertyUpdate('content', e?.target?.value)}
          />
          <Input
            label="Link URL"
            type="url"
            placeholder="https://example.com"
            value={selectedElement?.href || ''}
            onChange={(e) => handlePropertyUpdate('href', e?.target?.value)}
          />
        </div>
      )}

      {selectedElement?.type === 'image' && (
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-foreground">Image Content</h4>
          <Input
            label="Image URL"
            type="url"
            placeholder="https://example.com/image.jpg"
            value={selectedElement?.src || ''}
            onChange={(e) => handlePropertyUpdate('src', e?.target?.value)}
          />
          <Input
            label="Alt Text"
            type="text"
            placeholder="Image description"
            value={selectedElement?.alt || ''}
            onChange={(e) => handlePropertyUpdate('alt', e?.target?.value)}
          />
        </div>
      )}

      <div className="space-y-3">
        <h4 className="text-sm font-medium text-foreground">Element Info</h4>
        <Input
          label="Element ID"
          type="text"
          placeholder="unique-id"
          value={selectedElement?.id || ''}
          onChange={(e) => handlePropertyUpdate('id', e?.target?.value)}
        />
        <Input
          label="CSS Classes"
          type="text"
          placeholder="class1 class2"
          value={selectedElement?.className || ''}
          onChange={(e) => handlePropertyUpdate('className', e?.target?.value)}
        />
      </div>
    </div>
  );

  const tabs = [
    { id: 'layout', label: 'Layout', icon: 'Layout' },
    { id: 'structure', label: 'Structure', icon: 'List' },
    { id: 'style', label: 'Style', icon: 'Palette' },
    { id: 'content', label: 'Content', icon: 'Type' }
  ];

  return (
    <div className={`w-80 bg-workspace-panel border-l border-workspace-border flex flex-col transition-transform duration-300 ease-in-out ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-workspace-border">
        <div className="flex items-center space-x-2">
          <Icon name={selectedElement?.icon || 'Square'} size={16} className="text-primary" />
          <h3 className="text-sm font-medium text-foreground">Properties</h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          iconName="X"
          iconSize={16}
          className="h-6 w-6 p-0"
        />
      </div>
      {/* Element Info */}
      <div className="p-4 border-b border-workspace-border bg-workspace-surface">
        <div className="flex items-center space-x-2">
          <Icon name={selectedElement?.icon || 'Square'} size={20} className="text-muted-foreground" />
          <div>
            <p className="text-sm font-medium text-foreground">{selectedElement?.name || selectedElement?.type}</p>
            <p className="text-xs text-muted-foreground">ID: {selectedElement?.id}</p>
          </div>
        </div>
      </div>
      {/* Tabs */}
      <div className="flex border-b border-workspace-border">
        {tabs?.map((tab) => (
          <button
            key={tab?.id}
            onClick={() => setActiveTab(tab?.id)}
            className={`
              flex-1 flex items-center justify-center space-x-1 px-3 py-2 text-xs font-medium transition-colors
              ${activeTab === tab?.id
                ? 'text-primary border-b-2 border-primary bg-workspace-hover' :'text-muted-foreground hover:text-foreground hover:bg-workspace-hover'
              }
            `}
          >
            <Icon name={tab?.icon} size={14} />
            <span>{tab?.label}</span>
          </button>
        ))}
      </div>
      {/* Content */}
      <div className="flex-1 p-4 overflow-y-auto">
        {activeTab === 'layout' && renderLayoutTab()}
        {activeTab === 'structure' && renderStructureTab()}
        {activeTab === 'style' && renderStyleTab()}
        {activeTab === 'content' && renderContentTab()}
      </div>
      {/* Actions */}
      <div className="p-4 border-t border-workspace-border bg-workspace-surface">
        <div className="flex space-x-2">
          <Button
            variant="outline"
            size="sm"
            iconName="Copy"
            iconPosition="left"
            iconSize={14}
            fullWidth
          >
            Duplicate
          </Button>
          <Button
            variant="destructive"
            size="sm"
            iconName="Trash2"
            iconPosition="left"
            iconSize={14}
            fullWidth
          >
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
};

export default PropertyPanel;