import React from 'react';

interface GraphControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  onRefresh: () => void;
}

const ControlButton: React.FC<{
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ onClick, title, children }) => (
  <button
    onClick={onClick}
    title={title}
    style={{
      width: '32px', height: '32px',
      background: 'var(--bg-elevated)',
      border: '1px solid var(--border-default)',
      borderRadius: '6px',
      color: 'var(--text-secondary)',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '14px',
      transition: 'all 0.15s ease',
      fontFamily: 'Inter, sans-serif',
    }}
  >{children}</button>
);

export const GraphControls: React.FC<GraphControlsProps> = ({
  onZoomIn, onZoomOut, onFitView, onRefresh,
}) => {
  return (
    <div style={{
      position: 'absolute',
      bottom: '20px',
      right: '20px',
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
      zIndex: 10,
    }}>
      <ControlButton onClick={onZoomIn} title="Zoom In">+</ControlButton>
      <ControlButton onClick={onZoomOut} title="Zoom Out">−</ControlButton>
      <div style={{ height: '1px', background: 'var(--border-default)', margin: '2px 0' }}/>
      <ControlButton onClick={onFitView} title="Fit View">⊡</ControlButton>
      <ControlButton onClick={onRefresh} title="Refresh">↺</ControlButton>
    </div>
  );
};
