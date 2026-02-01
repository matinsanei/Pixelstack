import React from 'react';

/**
 * ArtemisCanvas Component Props
 */
export interface ArtemisCanvasProps {
  /** Optional source URL for the canvas iframe */
  src?: string;
  /** Canvas background color */
  backgroundColor?: string;
  /** Custom class name */
  className?: string;
  /** Iframe title for accessibility */
  title?: string;
}

/**
 * ArtemisCanvas Component
 * 
 * This is the core canvas component that renders an isolated iframe
 * for the visual editor. The iframe provides a sandboxed environment
 * for rendering and manipulating user-created components.
 */
const ArtemisCanvas: React.FC<ArtemisCanvasProps> = ({
  src = '/canvas.html',
  backgroundColor = '#ffffff',
  className,
  title = 'Artemis Design Canvas'
}) => {
  return (
    <iframe
      id="artemis-canvas"
      src={src}
      title={title}
      className={className}
      style={{
        width: '100%',
        height: '100%',
        border: 'none',
        backgroundColor
      }}
    />
  );
};

export default ArtemisCanvas;
