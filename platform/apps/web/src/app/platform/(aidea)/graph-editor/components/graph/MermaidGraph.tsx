import React from 'react';
import { useMermaid } from '../../hooks/useMermaid';
import { GraphData } from '../../types/graph.types';

interface MermaidGraphProps {
  data: GraphData;
}
// --- helper to convert GraphData to mermaid string ---
function convertGraphDataToMermaid(data: GraphData): string {
  if (!data.nodes || !data.edges) return '';

  // basic directional flowchart
  let mermaid = 'graph TD;\n';

  for (const node of data.nodes) {
    mermaid += `  ${node.id}["${node.label}"];\n`;
  }

  for (const edge of data.edges) {
    mermaid += `  ${edge.from} --> ${edge.to};\n`;
  }

  return mermaid;
}

export const MermaidGraph: React.FC<MermaidGraphProps> = ({ data }) => {
  const diagram = convertGraphDataToMermaid(data);

const { svgContent, isRendering, error, rerender } = useMermaid({
  diagram,
  containerId: `graph-${data.id}`,
});


  return (
    <div style={{ 
      flex: 1, 
      position: 'relative',
      overflow: 'hidden',
      background: 'var(--bg-deep)',
    }}>
      {/* Grid Background */}
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: `
          linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)
        `,
        backgroundSize: '40px 40px',
        pointerEvents: 'none',
      }}/>

      {/* Corner dots */}
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.04) 1px, transparent 1px)',
        backgroundSize: '40px 40px',
        backgroundPosition: '20px 20px',
        pointerEvents: 'none',
      }}/>

      {/* Graph Container */}
      {isRendering ? (
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: '12px',
        }}>
          <div style={{
            width: '32px', height: '32px',
            border: '2px solid var(--border-default)',
            borderTopColor: 'var(--accent-blue)',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
          }}/>
          <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>Rendering graph...</span>
        </div>
      ) : error ? (
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: '8px',
        }}>
          <span style={{ fontSize: '24px' }}>⚠</span>
          <span style={{ color: 'var(--accent-red)', fontSize: '13px' }}>Render Error</span>
          <code style={{ 
            color: 'var(--text-muted)', 
            fontSize: '11px',
            fontFamily: 'JetBrains Mono, monospace',
            maxWidth: '400px',
            textAlign: 'center',
          }}>{error}</code>
        </div>
      ) : null}

      <div
        className="mermaid-container"
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '40px',
          opacity: isRendering ? 0 : 1,
          transition: 'opacity 0.3s ease',
        }}
        dangerouslySetInnerHTML={{ __html: svgContent }}
      />

      {/* Vignette overlay */}
      <div style={{
        position: 'absolute', inset: 0,
        background: 'radial-gradient(ellipse at center, transparent 60%, var(--bg-deep) 100%)',
        pointerEvents: 'none',
      }}/>
    </div>
  );
};
