// ./icons/TeamIcon.tsx
import React from 'react';

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function TeamIcon({ className, onClick }: IconProps) {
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
        d="m18 7.5 4.5 4.5-4.5 4.5m-13.5 0-4.5-4.5 4.5-4.5M10.5 19.5h3"
      />
    </svg>
  );
}
