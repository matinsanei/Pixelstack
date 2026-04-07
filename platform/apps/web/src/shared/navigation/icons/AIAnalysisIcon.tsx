// ./icons/AIAnalysisIcon.tsx
import React from 'react';

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function AIAnalysisIcon({ className, onClick }: IconProps) {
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
        d="M9.75 3.75c0 1.25-.75 2.25-1.875 3.25a7.5 7.5 0 0 1 1.875-3.25Zm0 3.25a7.5 7.5 0 0 1-1.875 3.25"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10.5 18.75a7.5 7.5 0 0 1 1.875-3.25c-.29.38-.59.75-.875 1.125-.3.38-.6.75-.875 1.125H9.75a7.5 7.5 0 0 1 0-7.5"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10.5 3.75c0 1.25.75 2.25 1.875 3.25a7.5 7.5 0 0 0-1.875-3.25Zm0 3.25a7.5 7.5 0 0 0 1.875 3.25"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M13.5 18.75a7.5 7.5 0 0 0-1.875-3.25c.29.38.59.75.875 1.125.3.38.6.75.875 1.125h-.625a7.5 7.5 0 0 0 0 7.5"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 2.25a7.5 7.5 0 0 1 0 15M12 2.25a7.5 7.5 0 0 0 0 15"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 17.25a5.25 5.25 0 1 0 0 10.5 5.25 5.25 0 0 0 0-10.5ZM12 22.5a5.25 5.25 0 1 0 0-10.5 5.25 5.25 0 0 0 0 10.5Z"
      />
    </svg>
  );
}
