import React from 'react';
import { GraphNode, NodeType } from '../../types/graph.types';

const nodeConfig: Record<NodeType, { color: string; label: string; icon: string }> = {
  idea:      { color: '#8b5cf6', label: 'Idea',      icon: '💡' },
  process:   { color: '#3b82f6', label: 'Process',   icon: '⚙️' },
  decision:  { color: '#f59e0b', label: 'Decision',  icon: '◆' },
  ai:        { color: '#06b6d4', label: 'AI Model',  icon: '🤖' },
  milestone: { color: '#10b981', label: 'Milestone', icon: '🎯' },
  risk:      { color: '#ef4444', label: 'Risk',      icon: '⚠️' },
};

const statusConfig: Record<string, { color: string; bg: string; label: string }> = {
  completed: { color: '#10b981', bg: 'rgba(16,185,129,0.12)', label: 'Completed' },
  active:    { color: '#3b82f6', bg: 'rgba(59,130,246,0.12)', label: 'Active'    },
  pending:   { color: '#94a3b8', bg: 'rgba(148,163,184,0.1)', label: 'Pending'   },
  failed:    { color: '#ef4444', bg: 'rgba(239,68,68,0.12)',  label: 'Failed'    },
};

interface PropertiesPanelProps {
  nodes: GraphNode[];
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({ nodes }) => {
  const stats = {
    total: nodes.length,
    completed: nodes.filter(n => n.status === 'completed').length,
    active: nodes.filter(n => n.status === 'active').length,
    pending: nodes.filter(n => n.status === 'pending').length,
    failed: nodes.filter(n => n.status === 'failed').length,
  };

  const progressPct = Math.round((stats.completed / stats.total) * 100);

  return (
    <div style={{
      width: 'var(--panel-width)',
      height: '100%',
      background: 'var(--bg-base)',
      borderLeft: '1px solid var(--border-subtle)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
    }}>
      {/* Panel Header */}
      <div style={{
        padding: '14px 16px',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
          Properties
        </span>
        <button style={{
          background: 'none', border: 'none', cursor: 'pointer',
          color: 'var(--text-muted)', fontSize: '16px',
        }}>×</button>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px' }}>
        {/* Progress Section */}
        <div style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--border-radius-lg)',
          padding: '14px',
          marginBottom: '10px',
        }}>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '10px',
          }}>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500 }}>
              Progress
            </span>
            <span style={{ 
              fontSize: '18px', 
              fontWeight: 700, 
              color: 'var(--accent-green)',
              fontFamily: 'JetBrains Mono, monospace',
            }}>{progressPct}%</span>
          </div>
          <div style={{
            height: '4px',
            background: 'var(--bg-elevated)',
            borderRadius: '2px',
            overflow: 'hidden',
          }}>
            <div style={{
              height: '100%',
              width: `${progressPct}%`,
              background: 'linear-gradient(90deg, var(--accent-blue), var(--accent-green))',
              borderRadius: '2px',
              transition: 'width 0.6s ease',
            }}/>
          </div>
          <div style={{ 
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '8px',
            marginTop: '12px',
          }}>
            {Object.entries(statusConfig).map(([key, cfg]) => (
              <div key={key} style={{
                background: cfg.bg,
                borderRadius: '6px',
                padding: '6px 8px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}>
                <div style={{ 
                  width: '6px', height: '6px',
                  borderRadius: '50%',
                  background: cfg.color,
                  flexShrink: 0,
                }}/>
                <div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: cfg.color, lineHeight: 1 }}>
                    {stats[key as keyof typeof stats]}
                  </div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '1px' }}>
                    {cfg.label}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Nodes List */}
        <div style={{ marginBottom: '8px' }}>
          <div style={{ 
            fontSize: '10px', 
            fontWeight: 600,
            color: 'var(--text-muted)',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            padding: '4px 2px 8px',
          }}>Nodes ({stats.total})</div>
          
          {nodes.map(node => {
            const cfg = nodeConfig[node.type];
            const statusCfg = node.status ? statusConfig[node.status] : null;
            
            return (
              <div key={node.id} style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '8px 10px',
                borderRadius: 'var(--border-radius)',
                marginBottom: '3px',
                cursor: 'pointer',
                transition: 'background 0.15s ease',
                background: 'transparent',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-surface)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                <div style={{
                  width: '28px', height: '28px',
                  borderRadius: '6px',
                  background: `${cfg.color}18`,
                  border: `1px solid ${cfg.color}40`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '13px',
                  flexShrink: 0,
                }}>{cfg.icon}</div>
                <div style={{ flex: 1, overflow: 'hidden' }}>
                  <div style={{ 
                    fontSize: '12px',
                    fontWeight: 500,
                    color: 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}>{node.label}</div>
                  <div style={{ fontSize: '10px', color: cfg.color, marginTop: '1px' }}>
                    {cfg.label}
                  </div>
                </div>
                {statusCfg && (
                  <div style={{
                    width: '7px', height: '7px',
                    borderRadius: '50%',
                    background: statusCfg.color,
                    flexShrink: 0,
                    boxShadow: `0 0 6px ${statusCfg.color}60`,
                  }}/>
                )}
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--border-radius-lg)',
          padding: '12px',
        }}>
          <div style={{ 
            fontSize: '10px', 
            fontWeight: 600,
            color: 'var(--text-muted)',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            marginBottom: '10px',
          }}>Legend</div>
          {Object.entries(nodeConfig).map(([type, cfg]) => (
            <div key={type} style={{
              display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px',
            }}>
              <div style={{
                width: '12px', height: '12px',
                borderRadius: '3px',
                background: `${cfg.color}30`,
                border: `1.5px solid ${cfg.color}`,
                flexShrink: 0,
              }}/>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{cfg.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
