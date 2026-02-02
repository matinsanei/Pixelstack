/**
 * @fileoverview Design Token Orchestrator - Strapi Integration
 * @module components/DesignTokenPanel
 * 
 * Global palette selector linked to Strapi Design Tokens
 * Injects CSS variables and generates Tailwind classes
 */

import React, { useState, useEffect } from 'react';

interface DesignToken {
  id: string;
  name: string;
  category: 'color' | 'spacing' | 'typography' | 'shadow';
  value: string;
  cssVariable: string;
  tailwindClass: string;
}

interface DesignTokenPanelProps {
  onApplyToken: (token: DesignToken, property: string) => void;
}

export function DesignTokenPanel({ onApplyToken }: DesignTokenPanelProps) {
  const [tokens, setTokens] = useState<DesignToken[]>([]);
  const [activeCategory, setActiveCategory] = useState<'color' | 'spacing' | 'typography' | 'shadow'>('color');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDesignTokens();
  }, []);

  const fetchDesignTokens = async () => {
    try {
      setLoading(true);
      // Fetch from Strapi CMS
      const response = await fetch('http://cms.pixelstack.cloud/api/design-tokens?populate=*');
      const data = await response.json();
      
      const formattedTokens: DesignToken[] = data.data.map((item: any) => ({
        id: item.id,
        name: item.attributes.name,
        category: item.attributes.category,
        value: item.attributes.value,
        cssVariable: item.attributes.cssVariable || `--${item.attributes.name}`,
        tailwindClass: item.attributes.tailwindClass || item.attributes.name
      }));

      setTokens(formattedTokens);
    } catch (error) {
      console.error('Failed to fetch design tokens:', error);
      // Fallback to default tokens
      setTokens(getDefaultTokens());
    } finally {
      setLoading(false);
    }
  };

  const filteredTokens = tokens.filter(t => t.category === activeCategory);

  const categories = [
    { id: 'color' as const, label: 'Colors', icon: '🎨' },
    { id: 'spacing' as const, label: 'Spacing', icon: '↔️' },
    { id: 'typography' as const, label: 'Typography', icon: 'T' },
    { id: 'shadow' as const, label: 'Shadows', icon: '✦' }
  ];

  return (
    <div className="w-80 bg-gray-900 border-l border-gray-800 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-800">
        <h3 className="text-lg font-semibold text-gray-100 mb-1">Design Tokens</h3>
        <p className="text-xs text-gray-500">From Strapi Global Palette</p>
      </div>

      {/* Category Tabs */}
      <div className="flex border-b border-gray-800 bg-gray-850">
        {categories.map(cat => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`flex-1 px-3 py-3 text-xs font-medium transition-colors ${
              activeCategory === cat.id
                ? 'text-blue-400 border-b-2 border-blue-400 bg-gray-800'
                : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800'
            }`}
          >
            <div className="flex flex-col items-center gap-1">
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
            </div>
          </button>
        ))}
      </div>

      {/* Token List */}
      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
          </div>
        ) : filteredTokens.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            <p>No {activeCategory} tokens found</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredTokens.map(token => (
              <TokenCard key={token.id} token={token} onApply={onApplyToken} />
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-gray-800 bg-gray-850">
        <button
          onClick={fetchDesignTokens}
          className="w-full px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded text-sm font-medium transition-colors"
        >
          🔄 Refresh from Strapi
        </button>
      </div>
    </div>
  );
}

function TokenCard({ token, onApply }: { token: DesignToken; onApply: (token: DesignToken, property: string) => void }) {
  const [showActions, setShowActions] = useState(false);

  return (
    <div
      className="group relative p-3 bg-gray-850 hover:bg-gray-800 rounded-lg cursor-pointer transition-all"
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-gray-300">{token.name}</span>
        {token.category === 'color' && (
          <div
            className="w-6 h-6 rounded border-2 border-gray-700"
            style={{ backgroundColor: token.value }}
          />
        )}
      </div>

      <div className="space-y-1 text-xs">
        <div className="flex items-center gap-2 text-gray-500">
          <span className="font-mono">{token.cssVariable}</span>
          <button
            onClick={() => navigator.clipboard.writeText(`var(${token.cssVariable})`)}
            className="opacity-0 group-hover:opacity-100 hover:text-gray-300 transition-opacity"
            title="Copy CSS Variable"
          >
            📋
          </button>
        </div>
        <div className="flex items-center gap-2 text-gray-500">
          <span className="font-mono">{token.tailwindClass}</span>
          <button
            onClick={() => navigator.clipboard.writeText(token.tailwindClass)}
            className="opacity-0 group-hover:opacity-100 hover:text-gray-300 transition-opacity"
            title="Copy Tailwind Class"
          >
            📋
          </button>
        </div>
      </div>

      {/* Quick Apply Actions */}
      {showActions && (
        <div className="absolute right-2 top-2 flex gap-1">
          {token.category === 'color' && (
            <>
              <button
                onClick={() => onApply(token, 'backgroundColor')}
                className="px-2 py-1 bg-blue-600 hover:bg-blue-500 text-white text-xs rounded"
                title="Apply as Background"
              >
                BG
              </button>
              <button
                onClick={() => onApply(token, 'color')}
                className="px-2 py-1 bg-green-600 hover:bg-green-500 text-white text-xs rounded"
                title="Apply as Text Color"
              >
                TXT
              </button>
            </>
          )}
          {token.category === 'spacing' && (
            <button
              onClick={() => onApply(token, 'padding')}
              className="px-2 py-1 bg-purple-600 hover:bg-purple-500 text-white text-xs rounded"
              title="Apply as Padding"
            >
              PAD
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Default tokens (fallback)
function getDefaultTokens(): DesignToken[] {
  return [
    // Colors
    { id: '1', name: 'primary', category: 'color', value: '#3b82f6', cssVariable: '--primary', tailwindClass: 'bg-primary' },
    { id: '2', name: 'secondary', category: 'color', value: '#8b5cf6', cssVariable: '--secondary', tailwindClass: 'bg-secondary' },
    { id: '3', name: 'accent', category: 'color', value: '#06b6d4', cssVariable: '--accent', tailwindClass: 'bg-accent' },
    { id: '4', name: 'danger', category: 'color', value: '#ef4444', cssVariable: '--danger', tailwindClass: 'bg-danger' },
    { id: '5', name: 'success', category: 'color', value: '#10b981', cssVariable: '--success', tailwindClass: 'bg-success' },
    { id: '6', name: 'warning', category: 'color', value: '#f59e0b', cssVariable: '--warning', tailwindClass: 'bg-warning' },
    
    // Spacing
    { id: '7', name: 'xs', category: 'spacing', value: '0.5rem', cssVariable: '--spacing-xs', tailwindClass: 'p-2' },
    { id: '8', name: 'sm', category: 'spacing', value: '0.75rem', cssVariable: '--spacing-sm', tailwindClass: 'p-3' },
    { id: '9', name: 'md', category: 'spacing', value: '1rem', cssVariable: '--spacing-md', tailwindClass: 'p-4' },
    { id: '10', name: 'lg', category: 'spacing', value: '1.5rem', cssVariable: '--spacing-lg', tailwindClass: 'p-6' },
    { id: '11', name: 'xl', category: 'spacing', value: '2rem', cssVariable: '--spacing-xl', tailwindClass: 'p-8' },
    
    // Typography
    { id: '12', name: 'heading', category: 'typography', value: 'Inter, sans-serif', cssVariable: '--font-heading', tailwindClass: 'font-heading' },
    { id: '13', name: 'body', category: 'typography', value: 'Inter, sans-serif', cssVariable: '--font-body', tailwindClass: 'font-body' },
    { id: '14', name: 'mono', category: 'typography', value: 'JetBrains Mono, monospace', cssVariable: '--font-mono', tailwindClass: 'font-mono' },
    
    // Shadows
    { id: '15', name: 'sm', category: 'shadow', value: '0 1px 2px rgba(0,0,0,0.05)', cssVariable: '--shadow-sm', tailwindClass: 'shadow-sm' },
    { id: '16', name: 'md', category: 'shadow', value: '0 4px 6px rgba(0,0,0,0.1)', cssVariable: '--shadow-md', tailwindClass: 'shadow-md' },
    { id: '17', name: 'lg', category: 'shadow', value: '0 10px 15px rgba(0,0,0,0.1)', cssVariable: '--shadow-lg', tailwindClass: 'shadow-lg' },
    { id: '18', name: 'xl', category: 'shadow', value: '0 20px 25px rgba(0,0,0,0.15)', cssVariable: '--shadow-xl', tailwindClass: 'shadow-xl' },
  ];
}
