// ./icons/MentorshipIcon.tsx
import React from 'react';

interface IconProps {
  className?: string;
  onClick?: () => void;
}

export default function MentorshipIcon({ className, onClick }: IconProps) {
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
        d="m11.25 14.25a6.75 6.75 0 0 0-2.875.75a1.5 1.5 0 0 1-1.5-1.5v-2.25a1.5 1.5 0 0 1 1.5-1.5h1.5a1.5 1.5 0 0 0 1.5-1.5v-2.25a1.5 1.5 0 0 0-1.5-1.5Z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12.75 17.25a7.5 7.5 0 0 0 4.025-1.425A5.25 5.25 0 0 0 12.75 13.5h-1.5a1.5 1.5 0 0 1-1.5-1.5v-2.25a1.5 1.5 0 0 1 1.5-1.5h1.5a5.25 5.25 0 0 0 5.25-5.25v-.75"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15 3.75v4.5a1.5 1.5 0 0 0 1.5 1.5h4.5m-6 3.75-3.75 3.75m0 0-3.75-3.75M6 15l3.75 3.75M6 15 3.75 11.25"
      />
    </svg>
  );
}
