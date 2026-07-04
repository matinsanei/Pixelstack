// src/components/desktop/Window.tsx
import React, { ReactNode } from 'react';
import Draggable from 'react-draggable';
import { Resizable } from 'react-resizable';
import 'react-resizable/css/styles.css'; // Import default styles
import { useDesktopStore, WindowInstance } from './../../styles/desktopStore';

interface WindowProps {
  instance: WindowInstance;
  children: ReactNode;
}

export const Window: React.FC<WindowProps> = React.memo(({ instance, children }) => {
  const { id, position, size, zIndex, isFocused, title } = instance;
  const { focusWindow, closeWindow, updateWindow } = useDesktopStore();

  const handleDrag = (e, data) => {
    updateWindow(id, { position: { x: data.x, y: data.y } });
  };

  const handleResize = (e, { size: newSize }) => {
    updateWindow(id, { size: { width: newSize.width, height: newSize.height } });
  };

  return (
    <Draggable
      handle=".window-header"
      position={position}
      onStart={() => focusWindow(id)}
      onDrag={handleDrag}
      bounds="parent" // Constrain dragging to the parent element
    >
      <Resizable
        width={size.width}
        height={size.height}
        onResize={handleResize}
        minConstraints={[300, 200]}
      >
        <div
          className={`window-container ${isFocused ? 'focused' : ''}`}
          style={{
            width: `${size.width}px`,
            height: `${size.height}px`,
            zIndex,
          }}
          onClick={() => focusWindow(id)}
        >
          <header className="window-header">
            <div className="window-title">{title}</div>
            <div className="window-controls">
              <button className="control-btn minimize">_</button>
              <button className="control-btn maximize">[]</button>
              <button className="control-btn close" onClick={() => closeWindow(id)}>X</button>
            </div>
          </header>
          <main className="window-content">
            {children}
          </main>
        </div>
      </Resizable>
    </Draggable>
  );
});

// You'll need to add some CSS for this component to look good.
// For example, in a new CSS file:
/*
.window-container {
  position: absolute;
  border: 1px solid #333;
  background-color: #1e1e1e;
  box-shadow: 0 5px 15px rgba(0,0,0,0.5);
  display: flex;
  flex-direction: column;
}
.window-container.focused {
  border-color: #007acc;
}
.window-header {
  height: 30px;
  background-color: #3c3c3c;
  color: white;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 10px;
  cursor: move;
  user-select: none;
}
.window-content {
  flex-grow: 1;
  background-color: #252526;
  padding: 10px;
  overflow: auto;
}
*/
