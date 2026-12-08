import React from 'react';

const WorkspaceHeader = ({ children, onDragStart }) => {
  return (
    <header 
      className="workspace-header" 
      style={{ WebkitAppRegion: 'drag' }}
      onMouseDown={onDragStart}
    >
      {children}
    </header>
  );
};

export default WorkspaceHeader;