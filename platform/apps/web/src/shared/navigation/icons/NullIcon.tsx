// ./icons/NullIcon.tsx (اختیاری)
import React from 'react';

interface IconProps {
  className?: string;
  onClick?: () => void;
}

// این آیکون هیچ چیزی نمایش نمی‌دهد، فقط برای پر کردن جایگاه است.
export default function NullIcon({ className, onClick }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className={`h-5 w-5 ${className ?? ""}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="none" // بدون خط
      onClick={onClick}
    >
      {/* هیچ path یا عنصری ندارد */}
    </svg>
  );
}
