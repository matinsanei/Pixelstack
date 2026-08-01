import React from "react";

interface TooltipProps {
  children: React.ReactNode;
  content?: string;
  placement?: "top" | "bottom";
}

export const Tooltip: React.FC<TooltipProps> = ({
  children,
  content,
  placement = "top",
}) => (
  <span className="relative inline-flex group">
    {children}
    {content && (
      <span
        className={`absolute z-10 left-1/2 -translate-x-1/2 px-3 py-2 bg-gray-900/95 text-white text-xs rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-pre-line text-center min-w-max max-w-[240px] border border-white/10 ${placement === "bottom" ? "top-full mt-2" : "bottom-full mb-2"}`}
      >
        {content}
      </span>
    )}
  </span>
);

export default Tooltip;
