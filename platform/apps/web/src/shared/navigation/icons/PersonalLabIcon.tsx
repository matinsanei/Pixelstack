// ./icons/PersonalLabIcon.tsx
import React from 'react';

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function PersonalLabIcon({ className, onClick }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className={`h-5 w-5 ${className ?? ""}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      onClick={onClick}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10.5 6a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm0 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm0 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm0 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm0 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM13.5 6a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm0 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm0 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm0 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm0 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M21 13.5V15a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3h1.5"
      />
    </svg>
  );
}
