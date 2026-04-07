// ./icons/ResearchIcon.tsx
import React from 'react';

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function ResearchIcon({ className, onClick }: IconProps) {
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
        d="m21 21-5.18-5.18m0 0a10.5 10.5 0 1 0-5.35-5.35m5.35 5.35a10.5 10.5 0 1 1 5.35-5.35"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M13.5 10.5a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z"
      />
    </svg>
  );
}
