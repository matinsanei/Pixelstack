import React, { useState, useRef, useEffect } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const ConnectionVisualization = ({ className = "" }) => {
  const canvasRef = useRef(null);
  const [selectedConnection, setSelectedConnection] = useState(null);
  const [viewMode, setViewMode] = useState('components'); // 'components', 'logic', 'data'

  const connections = {
    components: [
      {
        id: 'header-nav',
        from: { id: 'header', name: 'Header', x: 50, y: 50 },
        to: { id: 'navigation', name: 'Navigation', x: 200, y: 50 },
        type: 'component',
        status: 'active'
      },
      {
        id: 'nav-pages',
        from: { id: 'navigation', name: 'Navigation', x: 200, y: 50 },
        to: { id: 'pages', name: 'Pages', x: 350, y: 50 },
        type: 'component',
        status: 'active'
      },
      {
        id: 'footer-global',
        from: { id: 'footer', name: 'Footer', x: 50, y: 150 },
        to: { id: 'global', name: 'Global Layout', x: 200, y: 150 },
        type: 'component',
        status: 'active'
      }
    ],
    logic: [
      {
        id: 'form-api',
        from: { id: 'contact-form', name: 'Contact Form', x: 50, y: 80 },
        to: { id: 'email-api', name: 'Email API', x: 250, y: 80 },
        type: 'logic',
        status: 'active'
      },
      {
        id: 'product-db',
        from: { id: 'product-list', name: 'Product List', x: 50, y: 130 },
        to: { id: 'database', name: 'Database', x: 250, y: 130 },
        type: 'logic',
        status: 'warning'
      }
    ],
    data: [
      {
        id: 'api-cache',
        from: { id: 'api-endpoint', name: 'API Endpoint', x: 50, y: 60 },
        to: { id: 'cache-layer', name: 'Cache Layer', x: 200, y: 60 },
        type: 'data',
        status: 'active'
      },
      {
        id: 'cache-ui',
        from: { id: 'cache-layer', name: 'Cache Layer', x: 200, y: 60 },
        to: { id: 'ui-components', name: 'UI Components', x: 350, y: 60 },
        type: 'data',
        status: 'active'
      }
    ]
  };

  useEffect(() => {
    drawConnections();
  }, [viewMode, selectedConnection]);

  const drawConnections = () => {
    const canvas = canvasRef?.current;
    if (!canvas) return;

    const ctx = canvas?.getContext('2d');
    const rect = canvas?.getBoundingClientRect();
    
    // Set canvas size
    canvas.width = rect?.width * window.devicePixelRatio;
    canvas.height = rect?.height * window.devicePixelRatio;
    ctx?.scale(window.devicePixelRatio, window.devicePixelRatio);

    // Clear canvas
    ctx?.clearRect(0, 0, rect?.width, rect?.height);

    const currentConnections = connections?.[viewMode] || [];

    // Draw connections
    currentConnections?.forEach(connection => {
      const isSelected = selectedConnection === connection?.id;
      
      // Set line style based on status and selection
      ctx.strokeStyle = isSelected ? '#2563EB' : 
                       connection?.status === 'warning' ? '#D97706' :
                       connection?.status === 'error' ? '#DC2626' : '#64748B';
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx?.setLineDash(connection?.status === 'warning' ? [5, 5] : []);

      // Draw line
      ctx?.beginPath();
      ctx?.moveTo(connection?.from?.x, connection?.from?.y);
      ctx?.lineTo(connection?.to?.x, connection?.to?.y);
      ctx?.stroke();

      // Draw arrow
      const angle = Math.atan2(connection?.to?.y - connection?.from?.y, connection?.to?.x - connection?.from?.x);
      const arrowLength = 10;
      const arrowAngle = Math.PI / 6;

      ctx?.beginPath();
      ctx?.moveTo(connection?.to?.x, connection?.to?.y);
      ctx?.lineTo(
        connection?.to?.x - arrowLength * Math.cos(angle - arrowAngle),
        connection?.to?.y - arrowLength * Math.sin(angle - arrowAngle)
      );
      ctx?.moveTo(connection?.to?.x, connection?.to?.y);
      ctx?.lineTo(
        connection?.to?.x - arrowLength * Math.cos(angle + arrowAngle),
        connection?.to?.y - arrowLength * Math.sin(angle + arrowAngle)
      );
      ctx?.stroke();
    });

    // Draw nodes
    currentConnections?.forEach(connection => {
      [connection?.from, connection?.to]?.forEach(node => {
        const isSelected = selectedConnection === connection?.id;
        
        // Node circle
        ctx.fillStyle = isSelected ? '#2563EB' : '#FFFFFF';
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 2;
        ctx?.setLineDash([]);
        
        ctx?.beginPath();
        ctx?.arc(node?.x, node?.y, 8, 0, 2 * Math.PI);
        ctx?.fill();
        ctx?.stroke();
      });
    });
  };

  const handleCanvasClick = (event) => {
    const canvas = canvasRef?.current;
    const rect = canvas?.getBoundingClientRect();
    const x = event?.clientX - rect?.left;
    const y = event?.clientY - rect?.top;

    const currentConnections = connections?.[viewMode] || [];
    
    // Check if click is near any connection line
    for (const connection of currentConnections) {
      const distance = distanceToLine(
        x, y,
        connection?.from?.x, connection?.from?.y,
        connection?.to?.x, connection?.to?.y
      );
      
      if (distance < 10) {
        setSelectedConnection(connection?.id);
        return;
      }
    }
    
    setSelectedConnection(null);
  };

  const distanceToLine = (px, py, x1, y1, x2, y2) => {
    const A = px - x1;
    const B = py - y1;
    const C = x2 - x1;
    const D = y2 - y1;

    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    let param = -1;
    if (lenSq !== 0) param = dot / lenSq;

    let xx, yy;
    if (param < 0) {
      xx = x1;
      yy = y1;
    } else if (param > 1) {
      xx = x2;
      yy = y2;
    } else {
      xx = x1 + param * C;
      yy = y1 + param * D;
    }

    const dx = px - xx;
    const dy = py - yy;
    return Math.sqrt(dx * dx + dy * dy);
  };

  const getViewModeIcon = (mode) => {
    switch (mode) {
      case 'components': return 'Box';
      case 'logic': return 'GitBranch';
      case 'data': return 'Database';
      default: return 'Box';
    }
  };

  const currentConnections = connections?.[viewMode] || [];
  const selectedConnectionData = currentConnections?.find(c => c?.id === selectedConnection);

  return (
    <div className={`bg-workspace-surface border border-workspace-border rounded-lg ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-workspace-border">
        <div className="flex items-center space-x-2">
          <Icon name="Share2" size={16} className="text-primary" />
          <h3 className="text-sm font-medium text-foreground">Connections</h3>
        </div>
        
        {/* View Mode Selector */}
        <div className="flex items-center space-x-1 bg-workspace-panel rounded-md p-1">
          {['components', 'logic', 'data']?.map((mode) => (
            <Button
              key={mode}
              variant={viewMode === mode ? "default" : "ghost"}
              size="sm"
              onClick={() => setViewMode(mode)}
              iconName={getViewModeIcon(mode)}
              iconSize={12}
              className="h-6 px-2 text-xs"
            >
              {mode?.charAt(0)?.toUpperCase() + mode?.slice(1)}
            </Button>
          ))}
        </div>
      </div>
      {/* Canvas Area */}
      <div className="relative h-48 p-4">
        <canvas
          ref={canvasRef}
          className="w-full h-full border border-workspace-border rounded-md bg-workspace-panel cursor-pointer"
          onClick={handleCanvasClick}
        />
        
        {/* Connection Labels */}
        <div className="absolute inset-4 pointer-events-none">
          {currentConnections?.map(connection => (
            <div key={connection?.id}>
              {/* From Node Label */}
              <div
                className="absolute text-xs bg-workspace-surface border border-workspace-border rounded px-2 py-1 shadow-sm"
                style={{
                  left: `${connection?.from?.x - 30}px`,
                  top: `${connection?.from?.y + 15}px`,
                  fontSize: '10px'
                }}
              >
                {connection?.from?.name}
              </div>
              
              {/* To Node Label */}
              <div
                className="absolute text-xs bg-workspace-surface border border-workspace-border rounded px-2 py-1 shadow-sm"
                style={{
                  left: `${connection?.to?.x - 30}px`,
                  top: `${connection?.to?.y + 15}px`,
                  fontSize: '10px'
                }}
              >
                {connection?.to?.name}
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* Connection Details */}
      {selectedConnectionData && (
        <div className="p-4 border-t border-workspace-border bg-workspace-panel">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-medium text-foreground">Connection Details</h4>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedConnection(null)}
              iconName="X"
              iconSize={12}
              className="h-6 w-6 p-0"
            />
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">From:</span>
              <span className="text-foreground">{selectedConnectionData?.from?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">To:</span>
              <span className="text-foreground">{selectedConnectionData?.to?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Type:</span>
              <span className="text-foreground capitalize">{selectedConnectionData?.type}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Status:</span>
              <span className={`capitalize ${
                selectedConnectionData?.status === 'active' ? 'text-success' :
                selectedConnectionData?.status === 'warning'? 'text-warning' : 'text-error'
              }`}>
                {selectedConnectionData?.status}
              </span>
            </div>
          </div>
        </div>
      )}
      {/* Legend */}
      <div className="p-4 border-t border-workspace-border">
        <h4 className="text-xs font-medium text-foreground mb-2">Legend</h4>
        <div className="flex items-center space-x-4 text-xs">
          <div className="flex items-center space-x-1">
            <div className="w-3 h-0.5 bg-muted-foreground"></div>
            <span className="text-muted-foreground">Active</span>
          </div>
          <div className="flex items-center space-x-1">
            <div className="w-3 h-0.5 bg-warning border-dashed border-t"></div>
            <span className="text-muted-foreground">Warning</span>
          </div>
          <div className="flex items-center space-x-1">
            <div className="w-3 h-0.5 bg-error"></div>
            <span className="text-muted-foreground">Error</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConnectionVisualization;