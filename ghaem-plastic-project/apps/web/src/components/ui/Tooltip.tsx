import React from 'react';

interface TooltipProps {
  children: React.ReactNode;
  content?: string;
}

export const Tooltip: React.FC<TooltipProps> = ({ children, content }) => (
  <span className="relative group">
    {children}
    {content && (
      <span className="absolute z-10 left-1/2 -translate-x-1/2 bottom-full mb-2 px-2 py-1 bg-gray-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
        {content}
      </span>
    )}
  </span>
);

export default Tooltip;
