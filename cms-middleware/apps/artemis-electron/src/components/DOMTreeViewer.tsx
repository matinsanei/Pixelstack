/**
 * DOM Tree Viewer
 * Phase 12: Universal Canvas & DOM Interceptor
 * 
 * Displays the live DOM structure in a collapsible tree view
 */

import { useState } from 'react';
import { ChevronRight, ChevronDown, Code, Eye, EyeOff } from 'lucide-react';

interface DOMNode {
  id: string;
  tag: string;
  classes: string[];
  attributes: Record<string, string>;
  text: string;
  bounds: DOMRect;
  visible: boolean;
  children: DOMNode[];
}

interface DOMTreeViewerProps {
  tree: DOMNode | null;
  selectedId?: string;
  onSelectNode?: (node: DOMNode) => void;
  onHoverNode?: (node: DOMNode | null) => void;
}

const DOMTreeNode = ({ 
  node, 
  selectedId, 
  onSelectNode, 
  onHoverNode,
  depth = 0 
}: { 
  node: DOMNode; 
  selectedId?: string; 
  onSelectNode?: (node: DOMNode) => void;
  onHoverNode?: (node: DOMNode | null) => void;
  depth?: number;
}) => {
  const [expanded, setExpanded] = useState(depth < 2); // Auto-expand first 2 levels

  const hasChildren = node.children && node.children.length > 0;
  const isSelected = node.id === selectedId;

  return (
    <div>
      {/* Node Row */}
      <div
        className={`
          flex items-center gap-2 px-2 py-1.5 cursor-pointer hover:bg-gray-700/50 transition-colors
          ${isSelected ? 'bg-blue-600/30 border-l-2 border-blue-500' : ''}
        `}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={() => onSelectNode?.(node)}
        onMouseEnter={() => onHoverNode?.(node)}
        onMouseLeave={() => onHoverNode?.(null)}
      >
        {/* Expand/Collapse Icon */}
        {hasChildren ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
            className="p-0.5 hover:bg-gray-600 rounded"
          >
            {expanded ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
          </button>
        ) : (
          <span className="w-4" />
        )}

        {/* Visibility Icon */}
        {node.visible ? (
          <Eye className="w-3 h-3 text-green-500" />
        ) : (
          <EyeOff className="w-3 h-3 text-gray-600" />
        )}

        {/* Tag Name */}
        <Code className="w-3 h-3 text-blue-400" />
        <span className="text-blue-400 font-mono text-xs">
          {node.tag}
        </span>

        {/* ID */}
        {node.attributes.id && (
          <span className="text-yellow-400 font-mono text-xs">
            #{node.attributes.id}
          </span>
        )}

        {/* Classes */}
        {node.classes.length > 0 && (
          <span className="text-green-400 font-mono text-xs truncate">
            .{node.classes.slice(0, 2).join('.')}
            {node.classes.length > 2 && '...'}
          </span>
        )}

        {/* Text Preview */}
        {node.text && (
          <span className="text-gray-500 text-xs truncate flex-1">
            "{node.text}"
          </span>
        )}

        {/* Children Count */}
        {hasChildren && (
          <span className="text-gray-600 text-xs">
            {node.children.length}
          </span>
        )}
      </div>

      {/* Children */}
      {expanded && hasChildren && (
        <div>
          {node.children.map((child, index) => (
            <DOMTreeNode
              key={`${child.id}-${index}`}
              node={child}
              selectedId={selectedId}
              onSelectNode={onSelectNode}
              onHoverNode={onHoverNode}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const DOMTreeViewer = ({ 
  tree, 
  selectedId, 
  onSelectNode, 
  onHoverNode 
}: DOMTreeViewerProps) => {
  if (!tree) {
    return (
      <div className="h-full flex items-center justify-center text-gray-500">
        <div className="text-center p-4">
          <Code className="w-12 h-12 mx-auto mb-2 opacity-20" />
          <p className="text-sm">No page loaded</p>
          <p className="text-xs text-gray-600 mt-1">
            Navigate to a URL to see DOM tree
          </p>
        </div>
      </div>
    );
  }

  // Count total nodes
  const countNodes = (node: DOMNode): number => {
    return 1 + (node.children?.reduce((sum, child) => sum + countNodes(child), 0) || 0);
  };

  const totalNodes = countNodes(tree);

  return (
    <div className="h-full flex flex-col bg-gray-800">
      {/* Header */}
      <div className="p-3 border-b border-gray-700">
        <h3 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
          <Code className="w-4 h-4" />
          DOM Tree
        </h3>
        <p className="text-xs text-gray-500 mt-1">
          {totalNodes} elements
        </p>
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto text-xs text-gray-300">
        <DOMTreeNode
          node={tree}
          selectedId={selectedId}
          onSelectNode={onSelectNode}
          onHoverNode={onHoverNode}
          depth={0}
        />
      </div>
    </div>
  );
};

export default DOMTreeViewer;
